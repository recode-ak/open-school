import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { DataCapsule } from './helpers/data-capsule';
import { OpenSchoolWorld } from './helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from './helpers/open-school-world.types';

// Приёмка миграции снимков бесед на сборке беседы школы: `FileConversationStore`
// плюс сборка бота читают снимок версии 1 (прод до мастера). Ловит случай, когда
// сборка школы не передаёт снимок читателю `dmg-ui`, а также когда хранилище
// отвергает или переписывает файл версии 1 до чтения. Снимок версии 1 с
// черновиком ввода сбрасывает прерванный ввод фразой «Ввод прервался — начни
// заново.» один раз, на первом же сигнале беседы, дальше беседа работает как
// обычно. Черновика в снимках фикстур нет — ключ `draft` добавляется
// синтетически к снимку капсулы 0.5.0 (капсулу не правим). Читатель снимков и
// текст фразы покрыты в `dmg-ui`; здесь — хранилище и бот школы на настоящем
// файле.

const CAPSULE = join(import.meta.dir, 'fixtures', 'data-capsule');
const INTERRUPTED = 'Ввод прервался — начни заново.';
const NO_TEXT =
  'Сейчас я не жду текста, поэтому сообщение не принято — его никто не прочтёт. Выбери кнопку выше.';

/** Черновик прежней версии: читатель отбрасывает его, не разбирая. */
const OLD_DRAFT = {
  field: 'key',
  value: 'старое-слово',
  address: { screen: 'openSchoolUi/streams/streamEnroll', params: {} },
};

const mentions = (person: SchoolPerson, phrase: string): number =>
  person.lines().filter((line) => line.text.includes(phrase)).length;

describe('снимок версии 1 с черновиком — «Ввод прервался — начни заново.»', () => {
  let world: SchoolWorld;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('snapshot-draft-compat', {
      rounds: true,
    });
    await DataCapsule.at(CAPSULE).mount(world, async (conversations) => {
      const files = await readdir(conversations);
      expect(files).toHaveLength(1);
      const file = join(conversations, files[0] as string);
      const snapshot = (await Bun.file(file).json()) as Record<string, unknown>;
      expect(snapshot.version).toBe(1);
      await Bun.write(file, JSON.stringify({ ...snapshot, draft: OLD_DRAFT }));
    });
  });

  afterEach(async () => {
    await world.cleanup();
  });

  test('первый сигнал беседы — фраза о прерванном вводе, второй — без неё, экран жив', async () => {
    const school = world.person('guest');

    await school.say('привет');

    expect(mentions(school, INTERRUPTED)).toBe(1);

    await school.say('ещё раз');

    expect(mentions(school, INTERRUPTED)).toBe(1);
    expect(school.last().text).toBe(NO_TEXT);
    expect(school.place().text).toContain('Отзывы о школе · 1/2');
  });
});
