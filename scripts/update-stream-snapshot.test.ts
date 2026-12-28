import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { STREAM_EXAMPLES_FILE } from '@o-scl/assembly/testing';
import { seedWorldFixtures } from '../runners/bot/tests/worlds';
import { NUR_UUID } from './_app';
import { run, type SyncIo } from './update-stream-snapshot';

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

function fakeIo(answers: string[] = []) {
  const out: string[] = [];
  const err: string[] = [];
  const io: SyncIo = {
    log: (l) => out.push(l),
    error: (l) => err.push(l),
    prompt: () => answers.shift() ?? null,
  };
  return { io, out, err };
}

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
  it('--dry-run: печатает отчёт и не пишет данные', async () => {
    const { io, out, err } = fakeIo();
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
    const { io, err } = fakeIo();

    const code = await run(['no-such', '--dry-run'], dir, io);

    expect(code).toBe(1);
    expect(err.join('\n')).toContain('не найден');
  });

  it('неизвестный флаг: код 1, без записи', async () => {
    const { io, err } = fakeIo();
    const before = await Bun.file(streamsFile()).text();

    const code = await run([STREAM_ID, '--dryrun'], dir, io);

    expect(code).toBe(1);
    expect(err.join('\n')).toContain('--dryrun');
    expect(await Bun.file(streamsFile()).text()).toBe(before);
  });

  it('неверный номер при интерактивном выборе: код 1; пустой ввод: 0', async () => {
    expect(await run([], dir, fakeIo(['999']).io)).toBe(1);
    expect(await run([], dir, fakeIo(['abc']).io)).toBe(1);
    expect(await run([], dir, fakeIo(['']).io)).toBe(0);
  });

  it('ответ не y: отмена, данные не изменены', async () => {
    await renameLesson('Переименованный урок');
    const before = await Bun.file(streamsFile()).text();
    const { io, out } = fakeIo(['n']);

    const code = await run([STREAM_ID], dir, io);

    expect(code).toBe(0);
    expect(out.join('\n')).toContain('Отменено');
    expect(await Bun.file(streamsFile()).text()).toBe(before);
  });

  // Без адреса polis скрипт работает на примерах: прежний файл не пишется, и
  // следующий запуск начинает с него же.
  it('применение y: код 0, поток обновлён, прежний файл не тронут', async () => {
    await renameLesson('Переименованный урок');
    const before = await Bun.file(streamsFile()).text();

    const applied = fakeIo(['y']);
    expect(await run([STREAM_ID], dir, applied.io)).toBe(0);
    expect(applied.out.join('\n')).toContain('Готово');
    expect(await Bun.file(streamsFile()).text()).toBe(before);
    expect(await Bun.file(join(dir, STREAM_EXAMPLES_FILE)).text()).toContain(
      'Переименованный урок',
    );
  });
});
