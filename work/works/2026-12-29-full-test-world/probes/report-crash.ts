// Проба т60: бот упал посреди `syncStudentReports` — теряется ли запись о дне.
//   bun probes/report-crash.ts <SIGKILL|SIGTERM> [ЧЧ:ММ после полуночи] [mark]
// Без `mark` polis заморожен (SIGSTOP) ещё до полуночи — бот гаснет до отметки
// «начато»; с `mark` — сразу после неё, до ответа polis. Потом polis оживает,
// бот поднимается. Часы посреди задания не прыгают.
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TEST_SCHOOL, U7_SCHOOL_STATIC } from '@o-scl/assembly';
import { Interruption } from '../../../../scripts/full-world/interruption';
import {
  MAIN_PATH_WORLD,
  STREAM,
  STUDENT_ID,
} from '../../../../scripts/full-world/main-path.world';
import { Stage } from '../../../../scripts/full-world/stage';
import { WorldProcess } from '../../../../scripts/full-world/world-process';

const signal = (process.argv[2] ?? 'SIGKILL') as 'SIGKILL' | 'SIGTERM';
const CACHE = join(import.meta.dir, '../../../../.cache/full-world');
const root = mkdtempSync(join(tmpdir(), 'open-school-world-'));
const say = (text: string) =>
  console.log(`[${(performance.now() / 1000).toFixed(1)}] ${text}`);

const stage = await Stage.open({
  world: MAIN_PATH_WORLD,
  staff: { mentors: U7_SCHOOL_STATIC.mentors, organizers: [] },
  bot: {
    mode: 'production',
    isOnline: false,
    env: {
      BOT_TOKEN: '1:probe',
      COMMUNITY_GROUP_URL: 'https://t.me/test',
      COMMUNITY_GROUP_ID: String(TEST_SCHOOL.communityGroup.id),
      STUDENT_GROUP_ID: String(TEST_SCHOOL.studentGroup.id),
      STUDENT_GROUP_INVITE: 'https://t.me/+test',
    },
  },
  start: { days: 1, time: '20:00' },
  sources: {
    polis: join(CACHE, 'open-polis-v0.21.0'),
    users: join(CACHE, 'open-users-v0.3.2'),
  },
  root,
  say,
  signal: Interruption.listen(),
});
const { world, walk } = stage;
const marks = () => {
  const file = join(root, 'bot/streams/student-reports.json');
  if (!existsSync(file)) return 'файла ещё нет';
  const rows = JSON.parse(readFileSync(file, 'utf8')) as {
    day: string;
    status?: string;
  }[];
  return JSON.stringify(rows);
};
try {
  await walk.step({
    who: 'anna',
    path: ['/start', 'Школа', 'Потоки', STREAM.title, 'Записаться'],
    expect: 'кодовое слово',
  });
  await walk.step({ who: 'anna', say: STREAM.keyword, expect: 'отправлена' });
  await WorldProcess.until(
    () => 'весть ментору',
    () => stage.chats.person('mentor').lines().length > 0,
  );
  await walk.step({ who: 'mentor', press: 'К задаче', expectBtn: 'Принять' });
  await walk.step({ who: 'mentor', press: 'Принять', expectBtn: 'Да' });
  await walk.step({ who: 'mentor', press: 'Да', to: 'anna', until: 'принял' });
  await walk.step({
    who: 'anna',
    path: ['/start', 'Моя учёба', 'Начать занятие'],
    expect: 'Тело 1.1',
  });
  await walk.step({ who: 'anna', press: 'Выполнено', expect: 'Тело 1.2' });
  await walk.step({
    who: 'anna',
    press: 'Завершить занятие',
    expect: 'Моя учёба',
  });
  const day = world.clock.day();
  const polis = world.processes().find((it) => it.name === 'polis');
  if (!polis) throw new Error('polis нет');

  await world.bot.quiet();
  const time = process.argv[3] ?? '00:10';
  const isAfterMark = process.argv[4] === 'mark';
  if (!isAfterMark) process.kill(polis.pid, 'SIGSTOP');
  world.clock.by(world.clock.until(1, time));
  say(`часы: ${world.clock.text()}`);
  if (isAfterMark) {
    // Между отметкой «начато» и ответом polis — десятки мс: ждёт без сна
    // отдельный процесс, иначе встал бы и заменитель Telegram
    const file = join(root, 'bot/streams/student-reports.json');
    const watch = `while (!require('node:fs').existsSync(${JSON.stringify(file)}));
      process.kill(${polis.pid}, 'SIGSTOP');
      process.kill(${world.bot.pid}, '${signal}');`;
    const eye = Bun.spawn([process.execPath, '-e', watch], {
      timeout: 60_000,
      stderr: 'inherit',
    });
    await Bun.sleep(3000);
    world.clock.by(11 * 60_000);
    await eye.exited;
  } else {
    await Bun.sleep(4000);
  }
  say(`polis заморожен; отметки бота: ${marks()}`);
  const old = world.bot;
  if (!isAfterMark) process.kill(old.pid, signal);
  say(`бот: ${signal}, код ${await old.exited}`);
  say(`отметки после падения: ${marks()}`);
  process.kill(polis.pid, 'SIGCONT');
  await Bun.sleep(1500);
  say(
    `polis, записей за ${day}: ${(await world.polis.personDay(STUDENT_ID, day)).length}`,
  );
  await world.startBot();
  say('бот поднят');
  // Догон заданий в production — через 3 минуты после старта
  await world.bot.quiet();
  world.clock.by(4 * 60_000);
  await Bun.sleep(5000);
  say(`часы: ${world.clock.text()}; отметки: ${marks()}`);
  say(
    `polis, записей за ${day}: ${JSON.stringify(await world.polis.personDay(STUDENT_ID, day))}`,
  );
  await world.bot.quiet();
  world.clock.by(20 * 60_000);
  await Bun.sleep(5000);
  const last = await world.polis.personDay(STUDENT_ID, day);
  say(
    `часы: ${world.clock.text()}; записей: ${last.length}; отметки: ${marks()}`,
  );
} catch (error) {
  console.error(error, world.bot.tail());
} finally {
  await stage.close().catch((error) => console.error(String(error)));
  rmSync(root, { recursive: true });
}
process.exit();
