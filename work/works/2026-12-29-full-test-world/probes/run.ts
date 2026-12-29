// Проба т60: open-users, open-polis, шина и бот процессами.
//   bun probes/run.ts <копия open-users> <копия open-polis> <временный каталог> [shared|bot] [день]
// `shared` — одни часы на всех (preload), `bot` — сдвинут только бот, у сервисов
// часы настоящие. Копии — исходник версии из каталога Bun: `<тег>^2`.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { TEST_SCHOOL, U7_SCHOOL_STATIC } from '@o-scl/assembly';
import { DerivedPolisIds } from '@o-scl/be-stream';
import { LocalZone } from '@o-scl/kernel';
import { GetParticipantsUcDef } from 'open-polis/polis';
import { ListAppTasksUcDef } from 'open-polis/projects';
import {
  ListPersonReportsUcDef,
  ListReportsUcDef,
  RecordAppReportUcDef,
} from 'open-polis/reports';
import { Child, eventually } from './processes';
import { MENTOR, ProbePolis, ProbeSeed, STREAM, STUDENT } from './seed';
import { ProbeTelegram } from './telegram';

const [usersRepo = '', polisRepo = '', tmp = '', mode = 'shared', start = '0'] =
  process.argv.slice(2);
/** День мира — через столько суток от настоящего. */
const START = Number(start);
const SCHOOL = join(import.meta.dir, '../../../..');
const DAY = 86_400_000;
const zone = LocalZone.of(U7_SCHOOL_STATIC.timeZone);

const root = mkdtempSync(join(tmp, 'world-'));
const dir = (name: string) => {
  mkdirSync(join(root, name), { recursive: true });
  return join(root, name);
};
const children: Child[] = [];
const clockFile = join(root, 'clock');
let offset = 0;
const say = (text: string) =>
  console.log(`[${mode} ${(performance.now() / 1000).toFixed(1)}] ${text}`);

/** Переводит часы мира на `HH:MM` школьного дня `day` суток вперёд. */
const clockTo = (days: number, time: string) => {
  const day = zone.dayOf(Date.now() + (START + days) * DAY);
  const at = zone.parseLocal(`${day}T${time}`);
  if (at === undefined) throw new Error('нет такого времени');
  offset = at - Date.now();
  writeFileSync(clockFile, String(offset));
  say(`часы мира: ${day} ${time}`);
  return day;
};

const PRELOAD = ['--preload', join(import.meta.dir, 'world-clock.preload.ts')];
const spawn = (
  name: string,
  args: string[],
  env: Record<string, string>,
  isShifted: boolean,
) => {
  const child = new Child(name, isShifted ? [...PRELOAD, ...args] : args, {
    cwd: dir(`${name}-cwd`),
    env: {
      HTTPS_PROXY: 'http://127.0.0.1:9',
      HTTP_PROXY: 'http://127.0.0.1:9',
      NO_PROXY: '127.0.0.1',
      WORLD_CLOCK: clockFile,
      ...env,
    },
  });
  children.push(child);
  return child;
};
const shared = mode === 'shared';

async function main() {
  const t0 = performance.now();
  clockTo(0, '10:00');
  const telegram = ProbeTelegram.start(root);
  const db = dir('bot');
  const seed = new ProbeSeed(db);
  await seed.files(Date.now() + offset);
  const people = join(root, 'people.json');
  seed.peopleTo(people);

  // ── Люди ──
  const usersMain = join(usersRepo, 'src/runners/service/main.ts');
  const usersEnv = { APP_DATA_DIR: dir('users'), APP_PORT: '0' };
  const load = spawn(
    'users-import',
    [usersMain, 'import', people, '--write'],
    { ...usersEnv, APP_MODE: 'production' },
    false,
  );
  await load.stopped;
  const users = spawn(
    'users',
    [usersMain, 'start'],
    { ...usersEnv, APP_MODE: 'production' },
    shared,
  );
  say('люди загружены');
  const [, usersUrl = ''] = await users.said(/open-users: (http:\S+?),/);

  say('open-users');
  // ── Шина ──
  // Шина знает адрес polis, а polis — шины: порт polis выбран заранее.
  const free = Bun.listen({
    hostname: '127.0.0.1',
    port: 0,
    socket: { data() {} },
  });
  const polisPort = String(free.port);
  free.stop(true);
  const busDir = dir('bus');
  const startBus = async (port: string) => {
    const child = spawn(
      'bus',
      [
        join(SCHOOL, 'node_modules/dmg-core/src/cli/main.ts'),
        ...['feed', '--data', busDir, '--port', port],
        ...['--apps', `http://127.0.0.1:${polisPort}`],
      ],
      {},
      shared,
    );
    const [, url = ''] = await child.said(/Шина слушает (http:\/\/[\d.:]+)/);
    return { child, url };
  };
  let busNode = await startBus('0');
  const busUrl = busNode.url;
  say('шина');
  // ── polis: школа — его командой, поток — по HTTP ──
  const polisEnv = {
    APP_MODE: 'production',
    APP_DATA_DIR: dir('polis'),
    USERS_URL: usersUrl,
    FEED_URL: busUrl,
  };
  await seed.schoolPolis(async (operation, input, user) => {
    const cli = spawn(
      'polis-cli',
      [
        join(polisRepo, 'runners/cli/src/main.ts'),
        ...['call', operation, '--input', JSON.stringify(input)],
        ...['--user', user],
      ],
      polisEnv,
      shared,
    );
    if ((await cli.stopped) !== 0) throw new Error(cli.tail());
    return cli.lines.join('\n');
  });
  const startPolis = async (port: string) => {
    const child = spawn(
      'polis',
      [join(polisRepo, 'runners/service/src/main.ts')],
      { ...polisEnv, APP_PORT: port },
      shared,
    );
    const [, url = ''] = await child.said(/open-polis: (http:\S+?),/);
    return { child, url };
  };
  say('полис школы');
  let polisNode = await startPolis(polisPort);
  const polis = new ProbePolis(polisNode.url);
  await seed.stream(polis);
  say(`сервисы и посев: ${Math.round(performance.now() - t0)} мс`);

  // ── Бот: production, своя точка входа ──
  const startBot = async () => {
    const child = spawn(
      'bot',
      [join(SCHOOL, 'runners/bot/src/main.ts')],
      {
        NODE_ENV: 'production',
        BOT_TOKEN: '1:probe',
        COMMUNITY_GROUP_URL: 'https://t.me/test',
        COMMUNITY_GROUP_ID: String(TEST_SCHOOL.communityGroup.id),
        STUDENT_GROUP_ID: String(TEST_SCHOOL.studentGroup.id),
        STUDENT_GROUP_INVITE: 'https://t.me/+test',
        DB_DIR: db,
        USERS_URL: usersUrl,
        POLIS_URL: polisNode.url,
        FEED_URL: busUrl,
        ...telegram.env,
      },
      true,
    );
    await child.said(/Бот запущен в режиме polling/);
    return child;
  };
  const bot = await startBot();
  say(`бот поднят: ${Math.round(performance.now() - t0)} мс от начала`);

  const who = { mentor: MENTOR.telegram, student: STUDENT.telegram };
  const sees = async (chat: number, text: string, ms?: number) => {
    await eventually(
      `«${text}» в чате ${chat}; последнее:\n${telegram.last(chat)}`,
      () =>
        telegram.last(chat).includes(text) ||
        telegram.texts(chat).some((it) => it.includes(text)),
      ms,
    );
    say(`чат ${chat}: «${text}»`);
  };
  const walk = async (chat: number, ...labels: string[]) => {
    for (const label of labels) {
      await eventually(
        `кнопка «${label}» в чате ${chat}; последнее:\n${telegram.last(chat)}`,
        () => telegram.last(chat).includes(`${label}`),
      );
      const before = telegram.api.journal.length;
      telegram.press(chat, label);
      await eventually(
        'ответ на нажатие',
        () => telegram.api.journal.length > before + 1,
      );
      await Bun.sleep(150);
    }
  };

  const ids = new DerivedPolisIds(U7_SCHOOL_STATIC.polis.id, STREAM.uuid);
  await path({
    ...{ telegram, who, sees, walk, polis, ids, bot, startPolis },
    get bus() {
      return busNode.child;
    },
    startBus: async () => {
      busNode = await startBus(new URL(busUrl).port);
    },
    get polisNode() {
      return polisNode;
    },
    set polisNode(it) {
      polisNode = it;
    },
  });

  for (const child of [users, busNode.child, polisNode.child, bot]) {
    say(`пик памяти ${child.name}: ${child.peakMb()} МБ`);
  }
  say(
    `чужие адреса: ${JSON.stringify(telegram.strangers)}; методы мимо MemoryBotApi: ${[...telegram.own]}`,
  );
  const codes = [];
  for (const child of [bot, polisNode.child, users, busNode.child]) {
    codes.push(`${child.name}=${await child.stop()}`);
  }
  say(
    `остановка: ${codes.join(' ')}; всего ${Math.round(performance.now() - t0)} мс`,
  );
  const noisy = children.flatMap((it) =>
    it.lines
      .filter((l) => /error|warn/i.test(l))
      .map((l) => `${it.name}: ${l.slice(0, 260)}`),
  );
  say(`warn/error в логах: ${noisy.length}\n${noisy.slice(0, 40).join('\n')}`);
  telegram.stop();
}

type Stage = {
  telegram: ProbeTelegram;
  who: { mentor: number; student: number };
  sees: (chat: number, text: string, ms?: number) => Promise<void>;
  walk: (chat: number, ...labels: string[]) => Promise<void>;
  polis: ProbePolis;
  ids: DerivedPolisIds;
  bot: Child;
  readonly bus: Child;
  startBus: () => Promise<unknown>;
  startPolis: (port: string) => Promise<{ child: Child; url: string }>;
  polisNode: { child: Child; url: string };
};

async function path(stage: Stage) {
  const { telegram, who, sees, walk, polis, ids } = stage;
  const { polisId } = ids;
  const members = async () =>
    JSON.stringify(await polis.must(GetParticipantsUcDef, { polisId }));
  const tasks = async () =>
    (
      (await polis.must(ListAppTasksUcDef, { app: 'open-school' })) as {
        app?: { kind: string };
        title: string;
      }[]
    ).map((it) => `${it.app?.kind}: ${it.title}`);
  const count = (chat: number, text: string) =>
    telegram.texts(chat).filter((it) => it.includes(text)).length;

  telegram.say(who.mentor, '/start');
  await sees(who.mentor, 'Менторинг');
  telegram.say(who.student, '/start');
  await walk(who.student, 'Школа', 'Потоки', STREAM.title, 'Записаться');
  await sees(who.student, 'кодовое слово');
  telegram.say(who.student, STREAM.key);
  await sees(who.student, 'Заявка отправлена');
  await sees(who.mentor, 'просится в поток');
  say(`polis, дела школы: ${JSON.stringify(await tasks())}`);
  await walk(who.mentor, 'К задаче', 'Принять', 'Да');
  await sees(who.student, 'Ментор принял тебя');
  say(`polis, дела школы: ${JSON.stringify(await tasks())}`);
  say(`polis, участники: ${await members()}`);

  telegram.say(who.student, '/start');
  await walk(who.student, 'Моя учёба', 'Начать занятие', 'Выполнено');
  await sees(who.student, 'Тело 1.2');

  const day = clockTo(0, '22:00');
  await sees(who.student, 'твой итог дня', 15_000);
  await sees(who.mentor, 'итог дня', 15_000);

  // Прыжок посреди задания дня: следующий срок посчитается уже после прыжка,
  // и вчерашнего дня оно не увидит. Переводим, когда задания затихли.
  await stage.bot.quiet();
  clockTo(1, '00:25');
  const reports = await eventually(
    'отчёты дня в polis',
    async () => {
      const list = await polis.must(ListReportsUcDef, {
        polisId,
        from: day,
        to: day,
        timeZone: U7_SCHOOL_STATIC.timeZone,
      });
      const text = JSON.stringify(list);
      return text.includes('words') ? text : undefined;
    },
    10_000,
  ).catch((error) => String(error));
  say(`polis, отчёты за ${day}: ${reports.slice(0, 700)}`);

  const own = await eventually(
    'день человека в polis',
    async () => {
      const list = await polis.must(ListPersonReportsUcDef, {
        personId: STUDENT.uuid,
        from: day,
        to: day,
        timeZone: U7_SCHOOL_STATIC.timeZone,
      });
      const text = JSON.stringify(list);
      return text.includes('words') ? text : undefined;
    },
    10_000,
  ).catch((error) => String(error));
  say(`polis, день человека: ${own.slice(0, 700)}`);

  // ── polis лежит: отказ человеку, у школы ничего не изменилось ──
  const port = new URL(stage.polisNode.url).port;
  const card = ['Школа', 'Потоки', STREAM.title];
  telegram.say(who.student, '/start');
  await walk(who.student, ...card, 'Покинуть учёбу');
  await stage.polisNode.child.stop('SIGKILL');
  await walk(who.student, 'Да');
  await Bun.sleep(1000);
  say(`polis лежит, студенту: ${telegram.last(who.student)}`);
  stage.polisNode = await stage.startPolis(port);
  say(`polis поднят, участники: ${await members()}`);
  telegram.say(who.student, '/start');
  await walk(who.student, ...card);
  say(`карточка: ${telegram.last(who.student)}`);
  await walk(who.student, 'Покинуть учёбу', 'Да').catch((e) => say(String(e)));
  await Bun.sleep(1000);
  say(`после ухода студенту: ${telegram.last(who.student)}`);
  say(`polis, участники: ${await members()}`);

  // ── Шина лежит: весть дошла один раз ──
  const before = count(who.mentor, 'просится');
  await stage.bus.stop('SIGKILL');
  telegram.say(who.student, '/start');
  await walk(
    who.student,
    ...card,
    'Попроситься обратно',
    'Попроситься обратно',
  );
  await Bun.sleep(500);
  say(`просьба: ${telegram.last(who.student)}`);
  await Bun.sleep(1500);
  say(`шина лежит, вестей ментору: ${count(who.mentor, 'просится') - before}`);
  await stage.startBus();
  const up = performance.now();
  await eventually(
    'весть после подъёма шины',
    () => count(who.mentor, 'просится') > before,
    40_000,
  ).catch((error) => {
    say(`чат ментора:\n${telegram.texts(who.mentor).join('\n--\n')}`);
    throw error;
  });
  say(`весть дошла через ${Math.round(performance.now() - up)} мс`);
  await Bun.sleep(3000);
  say(`вестей ментору: ${count(who.mentor, 'просится') - before}`);

  // ── За какой день polis возьмёт отчёт, когда часы мира на +1 ──
  for (const days of [1, 2, 3]) {
    const late = zone.dayOf(Date.now() + (START + days) * DAY);
    const res = await polis.call(RecordAppReportUcDef, {
      polisId,
      reportId: crypto.randomUUID(),
      day: late,
      text: 'Проба дня',
    });
    say(
      `отчёт за +${days} (${late}): ${res.ok ? 'принят' : JSON.stringify(res.error).slice(0, 60)}`,
    );
  }
}

try {
  await main();
} catch (error) {
  console.error(error);
  for (const child of children) {
    console.error(`── ${child.name}\n${child.tail()}`);
  }
  process.exitCode = 1;
} finally {
  for (const child of children) await child.stop('SIGKILL');
  if (process.exitCode !== 1) rmSync(root, { recursive: true });
}
process.exit();
