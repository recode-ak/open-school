import { afterEach, describe, expect, test } from 'bun:test';
import { readdirSync } from 'node:fs';
import { polisSource } from '@o-scl/assembly';
import { ListPolisesUcDef, PolisModuleDef } from '@o-scl/domain/polis/contract';
import {
  GetQuestionnairesByUserUcDef,
  QuestionnaireModuleDef,
} from '@o-scl/domain/questionnaire/contract';
import {
  StreamModuleDef,
  SyncStudyLessonsJobDef,
} from '@o-scl/domain/stream/contract';
import { useTempDir } from 'dmg-core/testing';
import { NUR_UUID, ScriptApp } from './_app';

// Скрипты пишут в данные от имени модератора: негодный каталог и не
// модератор — отказ до первой записи.

const dir = useTempDir('script-app-');

const NUR = {
  uuid: NUR_UUID,
  name: 'Нур',
  telegramId: 1,
  createdAt: 1778676960000,
};
/** Запись участника: роль — здесь, а не у человека. */
const MODERATOR = {
  uuid: NUR_UUID,
  roles: ['MODERATOR'],
  createdAt: NUR.createdAt,
};
const PEOPLE = 'users/users.json';
const MEMBERS = 'members/members.json';

const create = async (files: Readonly<Record<string, unknown>>) => {
  for (const [file, rows] of Object.entries(files)) {
    await Bun.write(dir().file(file), JSON.stringify(rows));
  }
  return ScriptApp.create({ dbDir: dir().path });
};

describe('ScriptApp.create', () => {
  afterEach(() => {
    delete process.env.USERS_URL;
    delete process.env.POLIS_URL;
  });

  test('модератор — приложение работает от его имени', async () => {
    const app = await create({
      [PEOPLE]: [NUR],
      [MEMBERS]: [MODERATOR],
    });

    // Анкеты другого человека открыты только модератору.
    const res = await app.run(
      QuestionnaireModuleDef,
      GetQuestionnairesByUserUcDef,
      { userId: crypto.randomUUID() },
    );

    expect(res.ok).toBe(true);
  });

  test.each([
    {
      title: 'записи людей прежнего вида',
      files: { [PEOPLE]: [{ ...NUR, roles: ['ADMIN'] }], [MEMBERS]: [] },
      says: 'прежнего вида — 1',
    },
    {
      title: 'файла участников нет',
      files: { [PEOPLE]: [NUR] },
      says: MEMBERS,
    },
  ])('$title — отказ, каталог прежний', async ({ files, says }) => {
    await expect(create(files)).rejects.toThrow(says);

    expect(readdirSync(dir().path, { recursive: true }).sort()).toEqual(
      Object.keys(files)
        .flatMap((file) => [file.split('/')[0] ?? '', file])
        .sort(),
    );
  });

  test('человек есть, но не модератор — отказ', async () => {
    await expect(create({ [PEOPLE]: [NUR], [MEMBERS]: [] })).rejects.toThrow(
      'не модератор',
    );
  });

  test('сервис людей молчит — отказ с его кодом, а не «не найден»', async () => {
    process.env.USERS_URL = 'http://127.0.0.1:9';

    await expect(create({ [MEMBERS]: [MODERATOR] })).rejects.toThrow(
      'SERVICE_UNAVAILABLE',
    );
  });

  test('POLIS_URL не берётся: скрипт не пишет в живой polis', async () => {
    process.env.POLIS_URL = 'http://127.0.0.1:9';
    const app = await create({ [PEOPLE]: [NUR], [MEMBERS]: [MODERATOR] });

    const res = await app.run(PolisModuleDef, ListPolisesUcDef, {});

    // Ответ — примеры в памяти; по адресу из окружения был бы отказ
    expect(res).toMatchObject({ ok: true });
  });

  test('назван полис школы, а потоки в прежних файлах — отказ', async () => {
    const files = {
      [PEOPLE]: [NUR],
      [MEMBERS]: [MODERATOR],
      'streams/streams.json': [{ uuid: crypto.randomUUID() }],
    };
    for (const [file, rows] of Object.entries(files)) {
      await Bun.write(dir().file(file), JSON.stringify(rows));
    }

    await expect(
      ScriptApp.create({
        dbDir: dir().path,
        openPolis: polisSource('http://127.0.0.1:9'),
        schoolPolisId: crypto.randomUUID(),
      }),
    ).rejects.toThrow('переход потоков не закончен');
  });

  test('задание приложения — один прогон со счётом', async () => {
    const app = await create({ [PEOPLE]: [NUR], [MEMBERS]: [MODERATOR] });

    const res = await app.runJob(StreamModuleDef, SyncStudyLessonsJobDef);

    expect(res).toMatchObject({ ok: true, value: { processed: 0, failed: 0 } });
  });

  test('человека нет — отказ', async () => {
    await expect(
      create({
        [PEOPLE]: [{ ...NUR, uuid: crypto.randomUUID() }],
        [MEMBERS]: [],
      }),
    ).rejects.toThrow('не найден');
  });
});
