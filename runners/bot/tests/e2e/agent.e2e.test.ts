import { afterEach, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import type { AgentModel } from 'dmg-core/agent/app';
import { ScriptedAgentModel, type ScriptedReply } from 'dmg-core/testing';
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type {
  SchoolPerson,
  SchoolWorld,
} from '../helpers/open-school-world.types';

// Агент в боте на боевой сборке (мир `core-education`): модель поддельная —
// здесь путь человека, а не качество ответов. Сам разговор проверяет
// пакет (`tg-agent/agent-world.test.ts` в `dmg-ui`).

const FAILED =
  'Сейчас ответить не получилось. Попробуй позже или посмотри в меню бота.';
const STREAM = 'JS Core — Поток 2';

const said = (text: string): ScriptedReply => ({ kind: 'text', text });
const listed: ScriptedReply = {
  kind: 'calls',
  calls: [{ id: 'c1', tool: 'stream__listOwnStudents', input: {} }],
};
const offered: ScriptedReply = {
  kind: 'calls',
  calls: [{ id: 'c2', tool: 'offer_place', input: { place: 'study' } }],
};

describe('E2E: агент (беседа)', () => {
  let world: SchoolWorld;

  const start = async (model?: AgentModel) => {
    world = await OpenSchoolWorld.create('agent-e2e', model ? { model } : {});
    return world.person('andrey');
  };
  const labels = (person: SchoolPerson) =>
    person
      .last()
      .keyboard.flat()
      .map((button) => button.text);

  afterEach(async () => {
    await world.cleanup();
  });

  test('«❓ Помощь» — вторая карточка рассказывает об агенте, «Спросить» с неё — разговор', async () => {
    const andrey = await start(new ScriptedAgentModel());
    await andrey.say('/start');

    await andrey.press('❓ Помощь');
    expect(andrey.last().text).toStartWith('Как работать с ботом · 1 из 2');
    await andrey.press('След. ▶️');
    expect(andrey.last().text).toStartWith(
      'Работа с агентом · 2 из 2\n\nСпроси своими словами: кнопка ниже или команда /agent.',
    );
    expect(andrey.last().text).toContain('уходят в сервис DeepSeek');
    expect(andrey.last().text).toContain('20 вопросов в день');

    await andrey.press('Спросить');
    expect(andrey.last().text).toStartWith('💬 Спроси о школе');
  });

  test('ответ ведёт на «Как работает агент»: тот же рассказ, из него — в меню', async () => {
    const andrey = await start(
      new ScriptedAgentModel(
        {
          kind: 'calls',
          calls: [{ id: 'c1', tool: 'offer_place', input: { place: 'about' } }],
        },
        said('Вопросы уходят в DeepSeek.'),
      ),
    );

    await andrey.say('/agent куда уходят вопросы?');
    await andrey.press('Как работает агент');
    expect(andrey.last().text).toStartWith('🤖 Агент — это ИИ.');
    await andrey.press('↩️ Главное меню');
    expect(andrey.last().text).toStartWith('👋 Привет');
  });

  test('«Вернуться в меню» — меню, откуда бы ни пришёл к агенту', async () => {
    const andrey = await start(new ScriptedAgentModel(said('Да.')));

    await andrey.say('/agent я учусь?');
    await andrey.press('Вернуться в меню');
    expect(andrey.last().text).toStartWith('👋 Привет');

    await andrey.say('/study');
    await andrey.say('/agent');
    await andrey.press('Вернуться в меню');
    expect(andrey.last().text).toStartWith('👋 Привет');

    await andrey.press('❓ Помощь');
    await andrey.press('След. ▶️');
    await andrey.press('Спросить');
    await andrey.press('Вернуться в меню');
    expect(andrey.last().text).toStartWith('👋 Привет');
  });

  test('/agent с вопросом — модель читает записи спросившего, ответ новым сообщением, кнопка ведёт в учёбу', async () => {
    const model = new ScriptedAgentModel(
      listed,
      offered,
      said('Ты в потоке «JS Core — Поток 2».'),
    );
    const andrey = await start(model);
    await andrey.say('/start');
    const before = andrey.lines().length;

    await andrey.say('/agent где я остановился?');

    expect(andrey.lines()).toHaveLength(before + 1);
    expect(andrey.last().text).toBe('Ты в потоке «JS Core — Поток 2».');
    expect(model.requests[0]?.messages).toEqual([
      { role: 'user', text: 'где я остановился?' },
    ]);
    const read = model.requests[1]?.messages.at(-1);
    if (read?.role !== 'tools') throw new Error('инструмент не вызван');
    expect(read.results[0]?.refused).toBeUndefined();
    expect(read.results[0]?.text).toContain(STREAM);

    await andrey.press('Моя учёба');
    expect(andrey.last().text).toContain(STREAM);
    expect(labels(andrey)).toContain('▶️ Начать занятие');
  });

  test('счёт знает, кто спросил: у кого живая запись — студент, у прошедшего её нет — гость', async () => {
    const model = new ScriptedAgentModel(
      ...Array.from({ length: 5 }, () => said('Да.')),
    );
    await start(model);
    const groups: Record<string, string> = {};
    for (const key of ['andrey', 'student-passed', 'guest', 'admin'] as const) {
      const person = world.person(key);
      await person.say('/agent где я?');
      const usage = await Bun.file(
        join(world.core.app.fixtures.dbDir, 'agent/usage.json'),
      ).json();
      const [day] = Object.values<{
        people: Record<string, { group: string }>;
      }>(usage.days);
      groups[key] = day?.people[person.uuid]?.group ?? 'нет';
    }
    expect(groups).toEqual({
      andrey: 'student',
      'student-passed': 'guest',
      guest: 'guest',
      admin: 'moderator',
    });
  });

  test('вопрос и ответ — только в записи недели: в других файлах данных и в логе бота их нет', async () => {
    const andrey = await start(
      new ScriptedAgentModel(said('Ответ-про-Марину')),
    );
    await andrey.say('/agent Вопрос-про-Марину');
    expect(andrey.last().text).toBe('Ответ-про-Марину');
    await world.core.app.bus.delivered();
    await world.core.app.settled();

    const { dbDir } = world.core.app.fixtures;
    const files = [...new Bun.Glob('**/*').scanSync({ cwd: dbDir, dot: true })];
    expect(files).toContain('agent/usage.json');
    const kept: string[] = [];
    let journal = '';
    for (const file of files) {
      const text = await Bun.file(join(dbDir, file)).text();
      if (text.includes('про-Марину')) kept.push(file);
      if (file.startsWith('oplog/')) journal += text;
    }
    expect(journal).toContain('"op":"ask"');
    expect(kept).toEqual(['agent-week/questions.jsonl']);
    expect(JSON.stringify(world.core.logs)).not.toContain('про-Марину');
  });

  test('без ключа — отказ словами, меню работает', async () => {
    const andrey = await start();

    await andrey.say('/agent где я остановился?');
    expect(andrey.last().text).toBe(FAILED);

    await andrey.say('/start');
    expect(labels(andrey)).toContain('🎓 Моя учёба');
  });

  test('остановка при двух вопросах подряд: первый отвечен, второй модель не звал', async () => {
    const asked = Promise.withResolvers<void>();
    const gate = Promise.withResolvers<void>();
    const model = new ScriptedAgentModel(
      async () => {
        asked.resolve();
        await gate.promise;
        return listed as never;
      },
      said('Первый ответ.'),
      said('Второй ответ.'),
    );
    const andrey = await start(model);
    const { telegram: id } = andrey.data;
    const first = world.receive(world.updates.text(id, '/agent первый'));
    await asked.promise;
    const second = world.receive(world.updates.text(id, 'второй'));
    await Bun.sleep(20);

    world.core.app.agent.stop();
    gate.resolve();
    await Promise.all([first, second]);

    const texts = andrey.lines().map((line) => line.text);
    expect(texts).toContain('Первый ответ.');
    expect(texts.at(-1)).toBe(FAILED);
    const questions = model.requests.map(({ messages }) => messages.at(-1));
    expect(questions).not.toContainEqual({ role: 'user', text: 'второй' });
    expect(model.requests).toHaveLength(2);
  });
});
