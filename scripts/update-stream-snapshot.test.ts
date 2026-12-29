import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { STREAM_EXAMPLES_FILE } from '@o-scl/assembly/testing';
import { seedWorldFixtures } from '../runners/bot/tests/worlds';
import { NUR_UUID, ScriptApp } from './_app';
import { memoryIo } from './script-io.test-kit';
import type { ScriptIo } from './script-io.types';
import { run as runScript } from './update-stream-snapshot';

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'stream-sync-'));
  // Свой свежий мир на каждый тест: dev-мир `data/fixtures` меняется ручной
  // проверкой, а тесты меняют курс и поток — порядок тестов не важен.
  await seedWorldFixtures({ targetDir: dir, force: true });
  // Фикстуры без модератора: скрипт работает от имени Nur.
  const usersFile = join(dir, 'users/users.json');
  const users = (await Bun.file(usersFile).json()) as unknown[];
  users.push({
    uuid: NUR_UUID,
    name: 'Nur',
    telegramId: 1,
    createdAt: Date.UTC(2026, 5, 25, 12),
  });
  await Bun.write(usersFile, JSON.stringify(users));
  const membersFile = join(dir, 'members/members.json');
  const members = (await Bun.file(membersFile).json()) as unknown[];
  members.push({
    uuid: NUR_UUID,
    roles: ['MODERATOR'],
    createdAt: Date.UTC(2026, 5, 25, 12),
  });
  await Bun.write(membersFile, JSON.stringify(members));
});
afterEach(() => rm(dir, { recursive: true, force: true }));

const URL = 'http://polis.test';
const SCHOOL = '5c400100-0000-4000-8000-000000000001';
const LIVE = ['--polis', URL, '--school', SCHOOL];

/**
 * Потоки — примеры: их половины ведёт приложение. Чтение потоков из настоящего
 * polis проверяют тесты сборки (`open-school-app.stream-polis.test.ts`).
 */
const open = async () => ScriptApp.create({ dbDir: dir });
const run = (args: string[], dbDir: string, io: ScriptIo) =>
  runScript([...args, ...LIVE], dbDir, { io, open });

const STREAM_ID = 'e0e0e0e0-e0e0-e0e0-e0e0-e0e0e0e0e0e0';
const streamsFile = () => join(dir, 'streams/streams.json');

/** Переименование урока в курсе: контент модуля расходится со снимком потока. */
async function renameLesson(title: string) {
  const file = join(dir, 'courses/lessons.json');
  const lessons = (await Bun.file(file).json()) as Array<{ title: string }>;
  const first = lessons[0];
  if (first) first.title = title;
  await Bun.write(file, JSON.stringify(lessons));
}

describe('update-stream-snapshot', () => {
  it.each([
    [[STREAM_ID]],
    [[STREAM_ID, '--polis', URL]],
    [[STREAM_ID, '--school', SCHOOL]],
    [[STREAM_ID, '--polis', URL, '--school', 'не-uuid']],
    [[STREAM_ID, '--polis', '--school', SCHOOL]],
    [[STREAM_ID, 'лишнее', ...LIVE]],
  ])('вызов %j: код 1, приложение не открыто', async (args) => {
    const { io, err } = memoryIo(['y']);
    let opened = 0;
    const code = await runScript(args, dir, {
      io,
      open: async () => {
        opened += 1;
        return open();
      },
    });

    expect([code, opened]).toEqual([1, 0]);
    expect(err.join('\n')).toContain('--polis <адрес> --school <uuid>');
  });

  it('приложение открыто по названным адресу и полису школы', async () => {
    const calls: unknown[] = [];
    await runScript(['--dry-run', ...LIVE, STREAM_ID], dir, {
      io: memoryIo().io,
      open: async (...args) => {
        calls.push(args);
        return open();
      },
    });

    expect(calls).toEqual([[dir, URL, SCHOOL]]);
  });

  it('без каталога: код 1', async () => {
    const { io, err } = memoryIo();
    expect(await runScript(LIVE, undefined, { io, open })).toBe(1);
    expect(err).toEqual(['DB_DIR обязателен']);
  });

  it('--dry-run: печатает отчёт и не пишет данные', async () => {
    const { io, out, err } = memoryIo();
    const before = await Bun.file(join(dir, 'streams/streams.json')).text();
    const first = (JSON.parse(before) as Array<{ uuid: string }>)[0];

    const code = await run([first?.uuid ?? '', '--dry-run'], dir, io);

    expect(err).toEqual([]);
    expect(code).toBe(0);
    expect(out.join('\n')).toContain('Режим:');
    expect(await Bun.file(join(dir, 'streams/streams.json')).text()).toBe(
      before,
    );
  });

  it('неизвестный поток: код 1', async () => {
    const { io, err } = memoryIo();

    const code = await run(['no-such', '--dry-run'], dir, io);

    expect(code).toBe(1);
    expect(err.join('\n')).toContain('не найден');
  });

  it('неизвестный флаг: код 1, без записи', async () => {
    const { io, err } = memoryIo();
    const before = await Bun.file(streamsFile()).text();

    const code = await run([STREAM_ID, '--dryrun'], dir, io);

    expect(code).toBe(1);
    expect(err.join('\n')).toContain('--dryrun');
    expect(await Bun.file(streamsFile()).text()).toBe(before);
  });

  it('неверный номер при интерактивном выборе: код 1; пустой ввод: 0', async () => {
    expect(await run([], dir, memoryIo(['999']).io)).toBe(1);
    expect(await run([], dir, memoryIo(['abc']).io)).toBe(1);
    expect(await run([], dir, memoryIo(['']).io)).toBe(0);
  });

  it('ответ не y: отмена, данные не изменены', async () => {
    await renameLesson('Переименованный урок');
    const before = await Bun.file(streamsFile()).text();
    const { io, out } = memoryIo(['n']);

    const code = await run([STREAM_ID], dir, io);

    expect(code).toBe(0);
    expect(out.join('\n')).toContain('Отменено');
    expect(await Bun.file(streamsFile()).text()).toBe(before);
  });

  it('применение y: код 0, поток обновлён, прежний файл не тронут', async () => {
    await renameLesson('Переименованный урок');
    const before = await Bun.file(streamsFile()).text();

    const applied = memoryIo(['y']);
    expect(await run([STREAM_ID], dir, applied.io)).toBe(0);
    expect(applied.out.join('\n')).toContain('Готово');
    expect(await Bun.file(streamsFile()).text()).toBe(before);
    expect(await Bun.file(join(dir, STREAM_EXAMPLES_FILE)).text()).toContain(
      'Переименованный урок',
    );
  });
});
