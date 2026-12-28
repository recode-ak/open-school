import { beforeEach, describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { readdir, rename, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  DATA_FILES,
  STREAM_RECORDS_FILE,
  STUDENT_RECORDS_FILE,
} from '@o-scl/assembly';
import type {
  StreamState,
  StudentRecordState,
  StudentState,
} from '@o-scl/domain/stream/testing';
import { testUuid, useTempDir } from 'dmg-core/testing';
import type { CompaniesSource } from 'open-polis/connect';
import { ScriptApp } from './_app';
import { PolisPast } from './polis-past';
import {
  ANNA,
  BORIS,
  companies,
  FILES,
  LEFT_RECORD,
  LIVE,
  PAST,
  RUNNING,
  student,
  URL,
} from './polis-past.test-kit';
import { memoryIo } from './script-io.test-kit';
import { StreamsSwitch } from './streams-switch';

// Переход и откат против настоящего polis в памяти: что лежит в каталоге до,
// после и при обрыве. Поле за полем сравнивает `PolisSwitch`.

const dir = useTempDir('streams-switch-');
const OLD = [DATA_FILES.stream, DATA_FILES.student] as const;
const HALVES = [STREAM_RECORDS_FILE, STUDENT_RECORDS_FILE] as const;

let source: CompaniesSource;
let at: number;
/** Один polis на тест: память живёт, пока живо приложение. */
let live: ScriptApp | undefined;

const openLive = async () => {
  live ??= await ScriptApp.create({ dbDir: dir().path, openPolis: source });
  return live;
};
const ports = (answers: string[], onAsk?: () => void) => {
  const { io, out, err, asked } = memoryIo(answers);
  const prompt = io.prompt.bind(io);
  io.prompt = (question) => {
    onAsk?.();
    return prompt(question);
  };
  return {
    ports: {
      io,
      open: openLive,
      wait: async () => {},
      now: () => at,
    },
    said: () => ({ out: out.join('\n'), err: err.join('\n'), asked }),
  };
};
const run = async (
  args: string[],
  answers: string[] = [],
  onAsk?: () => void,
) => {
  const it = ports(answers, onAsk);
  const code = await StreamsSwitch.run(args, dir().path, it.ports);
  return { code, ...it.said() };
};
const past = async (args: string[]) => {
  const it = ports(['да']);
  const code = await PolisPast.run(args, dir().path, it.ports);
  expect([code, it.said().err]).toEqual([0, '']);
};
const forward = (...flags: string[]) =>
  run([...LIVE, '--write', ...flags], ['да']);
const back = () => run(['back', ...LIVE, '--write'], ['да']);

const read = async <T>(file: string): Promise<T> =>
  Bun.file(dir().file(file)).json();
const save = (file: string, rows: unknown) =>
  Bun.write(dir().file(file), JSON.stringify(rows, undefined, 2));
/** Файлы потоков и их содержимое; метка отложенных — `<метка>`. */
const streams = async () => {
  const names = (await readdir(dir().file('streams'))).sort();
  const texts = names.map(async (name) => {
    const text = await Bun.file(dir().file(`streams/${name}`)).text();
    return [name.replace(/\.\d{4}-[^.]+\./, '.<метка>.'), text] as const;
  });
  return Object.fromEntries(await Promise.all(texts));
};
const names = async () => Object.keys(await streams());

beforeEach(async () => {
  live = undefined;
  at = Date.now();
  for (const [file, rows] of Object.entries(FILES)) await save(file, rows);
  const left = dir().file('left.json');
  await Bun.write(
    left,
    JSON.stringify({ [LEFT_RECORD]: Date.UTC(2026, 5, 12) }),
  );
  source = companies();
  await past(['numbers', '--write']);
  await past([...LIVE, '--left', left, '--write', PAST, RUNNING]);
});

describe('streams-switch: переход', () => {
  test('отчёт: что изменится; каталог тот же', async () => {
    const before = await streams();
    const res = await run(LIVE);

    expect(res).toMatchObject({ code: 0, err: '', asked: [] });
    expect(res.out).toContain('потоков 2, записей студентов 3');
    expect(res.out).toContain('момент завершения потока поставлен: 1');
    expect(res.out).toContain('день ухода в polis вернее школьного: 1');
    expect(res.out).toContain(`${PAST} завершён 2026-07-01`);
    expect(res.out).toContain('ничего не записано');
    expect(await streams()).toEqual(before);
  });

  test('запись по «да»: файлов два, прежние те же, второй раз — отказ', async () => {
    const before = await streams();
    const res = await forward();

    expect(res).toMatchObject({ code: 0, err: '' });
    expect(res.asked[0]).toContain('Записать половины');
    expect(res.asked[0]).toContain('Бот остановлен');
    expect(res.out).toContain('можно запускать новую версию');
    const after = await streams();
    expect(after).toMatchObject(before);
    expect(Object.keys(after)).toEqual([
      'stream-records.json',
      'streams.json',
      'student-records.json',
      'students.json',
    ]);
    const again = await forward('--again');
    expect([again.code, again.asked]).toEqual([1, []]);
    expect(again.err).toContain('уже есть');
    expect(await streams()).toEqual(after);
  });

  test('не «да» — ничего не записано', async () => {
    const before = await streams();
    const res = await run([...LIVE, '--write'], ['нет']);

    expect([res.code, res.asked.length]).toEqual([1, 1]);
    expect(res.out).toContain('Ничего не записано');
    expect(await streams()).toEqual(before);
  });

  test('polis отстал от школы — отказ с именем потока и командой', async () => {
    const rows = await read<StudentState[]>(DATA_FILES.student);
    await save(DATA_FILES.student, [
      ...rows,
      student(testUuid('запись анны 2'), RUNNING, ANNA, 'active', {
        stays: [{ from: at, came: 'accepted' }],
      }),
    ]);
    const before = await streams();
    const res = await forward();

    expect([res.code, res.asked]).toEqual([1, []]);
    expect(res.err).toContain(`${RUNNING}: polis отстал, шагов 1`);
    expect(res.err).toContain('polis-past.ts');
    expect(await streams()).toEqual(before);
  });

  test('в polis нечего дописать, но записи не сходятся — отказ с причиной', async () => {
    const rows = await read<StudentState[]>(DATA_FILES.student);
    // Записи Бориса в школе больше нет, а в polis он участник.
    await save(DATA_FILES.student, rows.slice(0, 2));
    const res = await forward();

    expect([res.code, res.asked]).toEqual([1, []]);
    expect(res.err).toContain(`${RUNNING}: ${BORIS}: foreign_participant`);
    expect(res.err).not.toContain('polis отстал');
  });

  test('у потока нет номера — отказ с его id', async () => {
    const rows = await read<StreamState[]>(DATA_FILES.stream);
    await save(
      DATA_FILES.stream,
      rows.map(({ number: _, ...it }) => it),
    );
    const res = await forward();

    expect([res.code, res.asked]).toEqual([1, []]);
    expect(res.err).toContain(`${RUNNING}: номера нет`);
  });

  test('поля прежней записи новая версия не знает — отказ, полю некуда деться', async () => {
    const rows = await read<StreamState[]>(DATA_FILES.stream);
    await save(
      DATA_FILES.stream,
      rows.map((it) => ({ ...it, прежнее: 1 })),
    );
    const res = await forward();

    expect([res.code, res.asked]).toEqual([1, []]);
    expect(res.err).toContain('новая версия потеряет поля: прежнее');
    expect(await names()).toEqual(['streams.json', 'students.json']);
  });

  test('собранное для сверки во временном каталоге не остаётся: там люди', async () => {
    const made = async () =>
      (await readdir(tmpdir(), { withFileTypes: true }))
        .filter(({ name }) => /^streams-switch-.{6}$/.test(name))
        .map(({ name }) => join(tmpdir(), name))
        .filter((path) => existsSync(join(path, 'streams.json')));
    const before = await made();
    await run(LIVE);

    expect(await made()).toEqual(before);
  });

  test('пока ждали ответа, прежний файл изменился — ничего не записано', async () => {
    const rows = await read<StreamState[]>(DATA_FILES.stream);
    const changed = rows.map((it) => ({ ...it, description: 'Другое' }));
    const file = dir().file(DATA_FILES.stream);
    const { writeFileSync } = await import('node:fs');
    const res = await run([...LIVE, '--write'], ['да'], () =>
      writeFileSync(file, JSON.stringify(changed)),
    );

    expect(res.code).toBe(1);
    expect(res.err).toContain('изменилось, пока ждали ответа');
    expect(await names()).toEqual(['streams.json', 'students.json']);
  });

  test.each([...HALVES])(
    'лежит один файл, %s: такой же — дописывает второй',
    async (kept) => {
      await forward();
      const whole = await streams();
      await rm(dir().file(HALVES.find((it) => it !== kept) ?? ''));

      const res = await forward();
      expect(res).toMatchObject({ code: 0, err: '' });
      expect(await streams()).toEqual(whole);
    },
  );

  test('черновики убитого запуска убраны, чужой файл рядом цел', async () => {
    const draft = `${STREAM_RECORDS_FILE}.${crypto.randomUUID()}.draft`;
    const other = `${STREAM_RECORDS_FILE}.draft`;
    const foreign = `streams/other.json.${crypto.randomUUID()}.draft`;
    for (const file of [draft, other, foreign]) await save(file, []);

    expect(await forward()).toMatchObject({ code: 0, err: '' });
    const lying = await readdir(dir().file('streams'));
    expect(lying.filter((it) => it.endsWith('.draft')).sort()).toEqual([
      foreign.replace('streams/', ''),
      'stream-records.json.draft',
    ]);
  });

  test('лежит один файл, и он другой — отказ', async () => {
    await save(STREAM_RECORDS_FILE, []);
    const before = await streams();
    const res = await forward();

    expect([res.code, res.asked]).toEqual([1, []]);
    expect(res.err).toContain('stream-records.json');
    expect(await streams()).toEqual(before);
  });

  test('polis молчит на каждом обращении по очереди — файлы те же, потом переходит', async () => {
    const before = await streams();
    let alive = 0;
    let calls = 0;
    Object.defineProperty(source, 'down', { get: () => ++calls === alive });
    let refused = 0;
    for (alive = 1; ; alive++) {
      calls = 0;
      const res = await forward();
      if (res.code === 0) break;
      refused++;
      expect(await streams()).toEqual(before);
    }
    expect(refused).toBeGreaterThan(5);
    expect(await names()).toHaveLength(4);
  });

  test('прежних файлов нет — переходить не с чего', async () => {
    for (const file of OLD) await rm(dir().file(file));
    const res = await run(LIVE);
    expect(res.code).toBe(1);
    expect(res.err).toContain('streams.json');
  });

  test('непонятный вызов — образец; без DB_DIR — отказ', async () => {
    for (const args of [
      [],
      ['--polis', URL],
      ['туда', ...LIVE],
      ['back', ...LIVE, '--again'],
      ['windows', ...LIVE, '--write'],
      [...LIVE, '--again'],
      ['back', ...LIVE, '--write', '--again'],
      [...LIVE, '--write', '--force'],
      [...LIVE, '--write', '--write'],
      ['--polis', URL, '--school', 'не-uuid'],
      ['--polis', '', '--school', LIVE[3] ?? ''],
    ]) {
      const res = await run(args);
      expect([args, res.code]).toEqual([args, 1]);
      expect(res.err).toContain('streams-switch.ts');
    }
    const it = ports([]);
    expect(await StreamsSwitch.run(LIVE, undefined, it.ports)).toBe(1);
    expect(it.said().err).toContain('DB_DIR');
  });
});

describe('streams-switch: откат', () => {
  test('без новых файлов откатывать нечего', async () => {
    const res = await back();
    expect([res.code, res.asked]).toEqual([1, []]);
    expect(res.err).toContain('откатывать нечего');
  });

  test('прежних файлов уже нет — собраны из половин', async () => {
    await forward();
    for (const file of OLD) await rm(dir().file(file));

    expect(await back()).toMatchObject({ code: 0, err: '' });
    expect(await names()).toEqual([
      'stream-records.<метка>.json',
      'streams.json',
      'student-records.<метка>.json',
      'students.json',
    ]);
  });

  test('поля прежней записи новая версия не знает — отказ: файл заменяется', async () => {
    await forward();
    const rows = await read<StreamState[]>(DATA_FILES.stream);
    await save(
      DATA_FILES.stream,
      rows.map((it) => ({ ...it, прежнее: 1 })),
    );
    const res = await back();

    expect([res.code, res.asked]).toEqual([1, []]);
    expect(res.err).toContain('новая версия потеряет поля: прежнее');
  });

  test('отчёт каталога не трогает', async () => {
    await forward();
    const before = await streams();
    const res = await run(['back', ...LIVE]);
    expect(res).toMatchObject({ code: 0, err: '', asked: [] });
    expect(await streams()).toEqual(before);
  });

  test('прежние файлы собраны, что было — рядом; повторный переход — с ключом', async () => {
    const before = await streams();
    await forward();
    const halves = await streams();
    const res = await back();

    expect(res).toMatchObject({ code: 0, err: '' });
    expect(res.asked[0]).toContain('Заменить прежние файлы');
    expect(res.out).toContain('можно запускать v0.35.0');
    const after = await streams();
    expect(Object.keys(after)).toEqual([
      'stream-records.<метка>.json',
      'streams.<метка>.json',
      'streams.json',
      'student-records.<метка>.json',
      'students.<метка>.json',
      'students.json',
    ]);
    expect(after['streams.<метка>.json']).toBe(before['streams.json'] ?? '');
    expect(after['students.<метка>.json']).toBe(before['students.json'] ?? '');
    expect(after['student-records.<метка>.json']).toBe(
      halves['student-records.json'] ?? '',
    );
    const rows = await read<StudentState[]>(DATA_FILES.student);
    expect(rows.map(({ uuid, status }) => [uuid, status])).toEqual(
      (FILES[DATA_FILES.student] as StudentState[]).map((it) => [
        it.uuid,
        it.status,
      ]),
    );
    expect(rows[1]?.stays?.[0]?.came).toBe('unknown');

    const refused = await forward();
    expect([refused.code, refused.asked]).toEqual([1, []]);
    expect(refused.err).toContain('--again');
    expect((await forward('--again')).code).toBe(0);
    expect(await streams()).toMatchObject(after);
    expect(await names()).toHaveLength(8);
  });

  test('начатое действие — отказ', async () => {
    await forward();
    const rows = await read<StudentRecordState[]>(STUDENT_RECORDS_FILE);
    const begun = { action: 'drop', at, calledAt: at, by: BORIS };
    await save(
      STUDENT_RECORDS_FILE,
      rows.map((it, i) => (i === 2 ? { ...it, begun } : it)),
    );
    const before = await streams();
    const res = await back();

    expect([res.code, res.asked]).toEqual([1, []]);
    expect(res.err).toContain('начато и не закончено');
    expect(await streams()).toEqual(before);
  });

  test('polis молчит — отказ, каталог тот же', async () => {
    await forward();
    const before = await streams();
    source.down = true;
    const res = await back();
    expect(res.code).toBe(1);
    expect(res.err).not.toBe('');
    expect(await streams()).toEqual(before);
  });

  test('переход не закончен — откату собирать не из чего', async () => {
    await forward();
    await rm(dir().file(STUDENT_RECORDS_FILE));
    const res = await back();
    expect(res.code).toBe(1);
    expect(res.err).toContain('переход не закончен');
  });

  test('оборвался между прежними файлами — повтор доводит', async () => {
    await forward();
    const halves = await streams();
    await back();
    const whole = await streams();
    // Поток уже новый, студенты — прежние, половины на месте.
    for (const file of await readdir(dir().file('streams'))) {
      if (/^stud.*\d{4}-|^stream-records/.test(file)) {
        await rm(dir().file(`streams/${file}`));
      }
    }
    await save(DATA_FILES.student, FILES[DATA_FILES.student]);
    for (const name of ['stream-records.json', 'student-records.json']) {
      await Bun.write(dir().file(`streams/${name}`), halves[name] ?? '');
    }
    at += 1000;
    expect(await back()).toMatchObject({ code: 0, err: '' });
    const again = await streams();
    for (const name of ['streams.json', 'students.json']) {
      expect(again[name]).toBe(whole[name] ?? '');
    }
  });

  test('оборвался между половинами — повтор откладывает вторую, переход ждёт его', async () => {
    await forward();
    await back();
    const whole = await streams();
    const [aside = ''] = (await readdir(dir().file('streams'))).filter((it) =>
      it.startsWith('student-records.'),
    );
    await rename(
      dir().file(`streams/${aside}`),
      dir().file(STUDENT_RECORDS_FILE),
    );
    const refused = await forward('--again');
    expect(refused.err).toContain('откат не закончен');
    at += 1000;
    expect(await back()).toMatchObject({ code: 0, err: '' });
    expect(await streams()).toEqual(whole);
    expect(await readdir(dir().file('streams'))).toContain(aside);
  });
});

describe('streams-switch: окна отзывов', () => {
  test('до перехода считать не по чему', async () => {
    const res = await run(['windows', ...LIVE]);
    expect([res.code, res.err]).toEqual([
      1,
      expect.stringContaining('переход'),
    ]);
  });

  test('сколько откроет первый прогон; каталог тот же', async () => {
    const [anna, boris, third] = FILES[DATA_FILES.student] as StudentState[];
    const gone = Date.now();
    at = gone + 1;
    await save(DATA_FILES.student, [
      anna,
      boris,
      {
        ...third,
        status: 'abandoned',
        abandonDetails: { who: 'mentor', cause: 'by_mentor' },
        stays: [
          {
            from: third?.enrolledAt,
            came: 'unknown',
            gone: { at: gone, by: 'mentor' },
          },
        ],
      },
    ]);
    await past([...LIVE, '--write', RUNNING]);
    await forward();
    const before = await streams();
    const res = await run(['windows', ...LIVE]);

    expect(res).toMatchObject({ code: 0, err: '' });
    expect(res.out).toContain('Окон отзывов откроет первый прогон: 1');
    expect(res.out).toContain(`${RUNNING} · ${BORIS}`);
    expect(await streams()).toEqual(before);
  });
});
