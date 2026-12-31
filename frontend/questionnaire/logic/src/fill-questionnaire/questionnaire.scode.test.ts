import { describe, expect, test } from 'bun:test';
import { SaveAnswerUcDef } from '@o-scl/domain/questionnaires/contract';
import {
  AbandonCourseQuestionnaireUcDef,
  FinishCourseQuestionnaireUcDef,
  findCoursePool,
} from '@o-scl/domain/wish/contract';
import { NOT_NOW } from '@o-scl/ui';
import { ok } from 'dmg-core';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  type AddressExtra,
  ALL,
  addressOf,
  COURSE_ID,
  movedWithin,
  QUESTIONNAIRE_ID,
  QuestionnaireWorld,
  REFUSALS,
  told,
} from '../questionnaire-world.test-kit';

// Код экрана «Анкета»: состояние выбирают ход ответа в polis и адрес, действия
// доступны по состоянию и виду вопроса. Записанный ответ ведёт на следующий
// вопрос того хода, который вернула запись; «Пред.», «След.» без правки и
// «Пропустить» ничего не пишут. Настоящий путь polis — e2e `wish-questionnaire`.

const trace = requestTrace('r-act');

const open = (kit: RuntimeKit, extra: AddressExtra = {}) =>
  kit.runtime.open(addressOf(extra), RuntimeKit.options());
type Opened = Awaited<ReturnType<typeof open>>;

const namesOf = (screen: Opened) =>
  screen
    .view()
    .actions.map(({ name }) => name)
    .sort();

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc).map((call) => call.input);

/** Что ушло в `saveAnswer`: вопрос и сказанное. */
const savedBy = (kit: RuntimeKit) =>
  (callsOf(kit, 'saveAnswer') as { question: string; said: unknown }[]).map(
    ({ question, said }) => ({ question, said }),
  );

const act = (
  screen: Opened,
  action: string,
  input?: Record<string, string>,
  confirmed?: true,
) =>
  screen.act({
    ...{ action, revision: 1, trace },
    ...(input && { input }),
    ...(confirmed && { confirmed }),
  });

const world = (count = 0) => new QuestionnaireWorld(told(count));

describe('анкета — состояния и доступность действий', () => {
  test.each<[string, QuestionnaireWorld, AddressExtra, string[]]>([
    ['первый вопрос — без «Пред.»', world(), {}, ['abandon', 'pick']],
    [
      'отвеченный одиночный — «След.» без записи',
      world(4),
      { at: 'heard' },
      ['abandon', 'keep', 'pick', 'prev'],
    ],
    [
      'множественный без отметок — «След.» нет',
      world(1),
      {},
      ['abandon', 'mark', 'prev'],
    ],
    [
      'множественный с отметкой — «След.» пишет',
      world(1),
      { at: 'topics', picked: ['fe'] },
      ['abandon', 'mark', 'next', 'prev'],
    ],
    [
      'отвеченный множественный, сняты все отметки — «След.» нет',
      world(2),
      { at: 'topics', picked: [] },
      ['abandon', 'mark', 'prev'],
    ],
    [
      'отвеченный множественный, отметки не правили — «След.» без записи',
      world(2),
      { at: 'topics' },
      ['abandon', 'keep', 'mark', 'prev'],
    ],
    [
      'отвеченный множественный, отметки снова прежние — «След.» без записи',
      world(2),
      { at: 'topics', picked: ['fe', 'other'] },
      ['abandon', 'keep', 'mark', 'prev'],
    ],
    ['вопрос словами', world(3), {}, ['abandon', 'prev', 'write']],
    [
      'уточнение — слова или «Пропустить»',
      world(3),
      { at: 'heard', clarify: true },
      ['abandon', 'prev', 'skip', 'write'],
    ],
    [
      'уточнение к множественному: отметки адреса «След.» не открывают',
      world(2),
      { at: 'topics', clarify: true, picked: ['fe'] },
      ['abandon', 'prev', 'skip', 'write'],
    ],
    [
      'уточнять нечего — обычный вопрос',
      world(1),
      { at: 'experience', clarify: true },
      ['abandon', 'keep', 'pick'],
    ],
    ['приглашение', world(), { intro: true }, ['begin', 'reconsider']],
    ['отвечены все', world(4), {}, ['abandon', 'complete', 'prev']],
    ['закончена', world(4).finish(), {}, ['finish']],
    ['закрыта', world(1).close(), {}, ['leave']],
  ])('%s', async (_, given, extra, names) => {
    const screen = await open(given.kit(), extra);

    expect(screen.view().status).toBe('ready');
    expect(namesOf(screen)).toEqual(names);
  });
});

describe('анкета — где человек стоит', () => {
  const codeAt = async (count: number, extra: AddressExtra = {}) => {
    const screen = await open(world(count).kit(), extra);
    return screen.view().data as Record<string, unknown>;
  };

  test('без адреса — первый вопрос без ответа, номер и число — по пути', async () => {
    expect(await codeAt(2)).toMatchObject({
      status: 'in_progress',
      question: { code: 'heard', kind: 'single', index: 3, total: 4 },
      ...{ previous: 'topics', next: 'about' },
    });
  });

  test('вопроса адреса больше не спрашивают — первый без ответа', async () => {
    expect(await codeAt(1, { at: 'since' })).toMatchObject({
      question: { code: 'topics', kind: 'multiple' },
    });
  });

  test('слова курса — до первого вопроса и после «Готово»', async () => {
    const { inviteText, completionText } = findCoursePool(COURSE_ID) ?? {};
    const done = await open(world(4).finish().kit());

    expect(inviteText).toBeDefined();
    expect(await codeAt(0, { intro: true })).toMatchObject({
      ...{ intro: true, inviteText },
    });
    expect(done.view().data).toEqual({
      status: 'completed',
      completionText: completionText as string,
    });
  });
});

describe('анкета — строки вариантов с отметкой', () => {
  type Row = { code: string; line: string; chosen: boolean };
  const rowsOf = async (count: number, extra: AddressExtra) => {
    const screen = await open(world(count).kit(), extra);
    const { picks, marks } = screen.view().data as {
      picks?: Row[];
      marks?: Row[];
    };
    return { picks, marks };
  };
  const chosen = (rows: readonly Row[] = []) =>
    rows.filter((row) => row.chosen).map((row) => row.line);

  test('одиночный — записанный ответ с уточнением', async () => {
    const { picks, marks } = await rowsOf(3, { at: 'heard' });

    expect(chosen(picks)).toEqual(['Другое: «Подкаст»']);
    expect(marks).toBeUndefined();
  });

  test('множественный — записанное, а правили — отметки адреса; сняли все — пусто', async () => {
    const at = 'topics';
    const [kept, changed, cleared] = [
      await rowsOf(2, { at }),
      await rowsOf(2, { at, picked: ['be'] }),
      await rowsOf(2, { at, picked: [] }),
    ];

    expect(chosen(kept.marks)).toEqual(['Фронтенд', 'Другое: «Rust»']);
    expect(chosen(changed.marks)).toEqual(['Бэкенд']);
    expect(chosen(cleared.marks)).toEqual([]);
    expect(kept.picks).toBeUndefined();
  });

  test('отметки чужого вопроса на этот не переходят', async () => {
    const { marks } = await rowsOf(1, { at: 'since', picked: ['fe'] });

    expect(chosen(marks)).toEqual([]);
  });

  test('старая кнопка: отметки без вопроса в адресе — о текущем', async () => {
    const { marks } = await rowsOf(1, { picked: ['fe'] });

    expect(chosen(marks)).toEqual(['Фронтенд']);
  });
});

describe('анкета — выбор одним нажатием', () => {
  test('ответ записан — следующий вопрос', async () => {
    const kit = world().kit();
    const screen = await open(kit);

    const outcome = await act(screen, 'pick', { code: 'novice' });

    expect(callsOf(kit, 'saveAnswer')).toEqual([
      {
        ...{ askedId: QUESTIONNAIRE_ID, part: 'answers' },
        ...{ question: 'experience', said: { options: ['novice'] } },
      },
    ]);
    expect(outcome).toEqual(movedWithin({ at: 'topics' }));
  });

  test('ответ открыл ветку — следующим её вопрос', async () => {
    const screen = await open(world(4).kit(), { at: 'experience' });

    expect(await act(screen, 'pick', { code: 'pro' })).toEqual(
      movedWithin({ at: 'since' }),
    );
  });

  test('к варианту просят уточнение — тот же вопрос, прежнее уточнение цело', async () => {
    const kit = world(3).kit();
    const screen = await open(kit, { at: 'heard' });

    expect(await act(screen, 'pick', { code: 'other' })).toEqual(
      movedWithin({ at: 'heard', clarify: true }),
    );
    expect(savedBy(kit)).toEqual([{ question: 'heard', said: ALL.heard }]);
  });

  test.each([
    ['вопроса уже нет', REFUSALS.offPath],
    ['анкета закрыта', REFUSALS.closed],
    ['анкета закончена', REFUSALS.finished],
  ])('%s — экран перечитан, отказа человеку нет', async (_, refusal) => {
    const kit = world().kit();
    kit.ucs.answer(SaveAnswerUcDef, refusal());
    const screen = await open(kit);

    expect(await act(screen, 'pick', { code: 'pro' })).toEqual({
      ...{ kind: 'stayed', revision: 2 },
    });
    expect(callsOf(kit, 'getMyAnswer')).toHaveLength(2);
  });
});

describe('анкета — множественный выбор', () => {
  test('отметка копится в адресе от записанного и ничего не пишет', async () => {
    const kit = world(2).kit();
    const screen = await open(kit, { at: 'topics' });

    expect(await act(screen, 'mark', { code: 'be' })).toEqual(
      movedWithin({ at: 'topics', picked: ['fe', 'be', 'other'] }),
    );
    expect(savedBy(kit)).toEqual([]);
  });

  test('снята последняя отметка — пустой набор, а не «не правили»', async () => {
    const extra = { at: 'topics', picked: ['fe'] };
    const screen = await open(world(1).kit(), extra);

    expect(await act(screen, 'mark', { code: 'fe' })).toEqual(
      movedWithin({ at: 'topics', picked: [] }),
    );
  });

  test('«След.» — весь набор одним ответом; уточнение оставшегося цело', async () => {
    const picked = ['be', 'other'];
    const kit = world(2).kit();
    const screen = await open(kit, { at: 'topics', picked });

    expect(await act(screen, 'next')).toEqual(
      movedWithin({ at: 'topics', clarify: true }),
    );
    expect(savedBy(kit)).toEqual([
      {
        question: 'topics',
        said: { options: picked, clarify: { other: 'Rust' } },
      },
    ]);
  });

  test('уточнять нечего — следующий вопрос', async () => {
    const extra = { at: 'topics', picked: ['be'] };
    const screen = await open(world(1).kit(), extra);

    expect(await act(screen, 'next')).toEqual(movedWithin({ at: 'heard' }));
  });
});

describe('анкета — ответ словами', () => {
  test('записан последний — «проверь и нажми „Готово“»', async () => {
    const kit = world(3).kit();
    const screen = await open(kit, { at: 'about' });

    expect(await act(screen, 'write', { text: ' Хочу в IT ' })).toEqual(
      movedWithin({}),
    );
    expect(savedBy(kit)).toEqual([
      { question: 'about', said: { words: 'Хочу в IT' } },
    ]);
  });

  test('уточнение — к своему варианту, выбор прежний', async () => {
    const kit = world(3).kit();
    const screen = await open(kit, { at: 'heard', clarify: true });

    expect(await act(screen, 'write', { text: 'Блог' })).toEqual(
      movedWithin({ at: 'about' }),
    );
    expect(savedBy(kit)).toEqual([
      {
        question: 'heard',
        said: { options: ['other'], clarify: { other: 'Блог' } },
      },
    ]);
  });

  test('пусто или длиннее предела — отказ у поля, ничего не записано', async () => {
    for (const text of ['   ', 'ы'.repeat(4001)]) {
      const kit = world(3).kit();
      const screen = await open(kit);

      expect(await act(screen, 'write', { text })).toMatchObject({
        ...{ kind: 'rejected', issues: [{ field: 'text' }] },
      });
      expect(savedBy(kit)).toEqual([]);
    }
  });

  test('вся анкета слишком велика — отказ у поля', async () => {
    const kit = world(3).kit();
    kit.ucs.answer(SaveAnswerUcDef, REFUSALS.tooLong());
    const screen = await open(kit);

    expect(await act(screen, 'write', { text: 'Много' })).toMatchObject({
      ...{ kind: 'refused', refusal: { field: 'text' } },
    });
  });
});

describe('анкета — polis молчит', () => {
  test.each<[string, number, AddressExtra, Record<string, string>?]>([
    ['pick', 0, {}, { code: 'pro' }],
    ['next', 1, { at: 'topics', picked: ['fe'] }],
    ['complete', 4, {}],
    ['abandon', 0, {}],
    ['reconsider', 0, { intro: true }],
  ])(
    '«%s» — тот же экран с просьбой повторить',
    async (action, told, extra, input) => {
      const kit = world(told).kit();
      for (const uc of [
        SaveAnswerUcDef,
        FinishCourseQuestionnaireUcDef,
        AbandonCourseQuestionnaireUcDef,
      ]) {
        kit.ucs.answer(uc, REFUSALS.silent());
      }
      const screen = await open(kit, extra);
      const { address } = screen.view();

      expect(await act(screen, action, input, true)).toMatchObject({
        ...{ kind: 'stayed', note: NOT_NOW },
      });
      // Отметки, вопрос и приглашение — те же: повторить нажатием
      expect(screen.view().address).toEqual(address);
    },
  );

  test('ответ словами — остаётся в форме', async () => {
    const kit = world(3).kit();
    kit.ucs.answer(SaveAnswerUcDef, REFUSALS.silent());
    const screen = await open(kit);

    expect(await act(screen, 'write', { text: 'Обо мне' })).toMatchObject({
      ...{ kind: 'refused', refusal: { caught: true } },
    });
  });
});

describe('анкета — переходы без записи', () => {
  test.each<[string, number, AddressExtra, AddressExtra]>([
    ['begin', 0, { intro: true }, {}],
    ['prev', 1, { at: 'topics', picked: ['fe'] }, { at: 'experience' }],
    ['prev', 4, {}, { at: 'about' }],
    ['keep', 4, { at: 'topics' }, { at: 'heard' }],
    ['keep', 4, { at: 'about' }, {}],
    ['skip', 3, { at: 'heard', clarify: true }, { at: 'about' }],
  ])('«%s» (отвечено %d)', async (action, count, from, to) => {
    const kit = world(count).kit();
    const screen = await open(kit, from);

    expect(await act(screen, action)).toEqual(movedWithin(to));
    expect(savedBy(kit)).toEqual([]);
  });
});

describe('анкета — «Готово», «Прервать», «Я передумал»', () => {
  const MINE = [{ questionnaireId: QUESTIONNAIRE_ID }];

  test('«Готово» — закончена, на месте итог', async () => {
    const given = world(4);
    const kit = given.kit();
    kit.ucs.answer(FinishCourseQuestionnaireUcDef, () => {
      given.finish();
      return ok({});
    });
    const screen = await open(kit);

    expect(await act(screen, 'complete')).toMatchObject({ kind: 'stayed' });
    expect(screen.view().data).toMatchObject({ status: 'completed' });
    expect(callsOf(kit, 'finishCourseQuestionnaire')).toEqual(MINE);
  });

  test('«Готово», а вопрос остался — экран перечитан', async () => {
    const kit = world(4).kit();
    kit.ucs.answer(FinishCourseQuestionnaireUcDef, REFUSALS.notWhole());
    const screen = await open(kit);

    expect(await act(screen, 'complete')).toMatchObject({ kind: 'stayed' });
  });

  test.each([
    ['abandon', 'abandoned', {}],
    ['reconsider', 'reconsidered', { intro: true }],
  ])('«%s» — с подтверждением, выход «%s»', async (action, exit, extra) => {
    const kit = world().kit();
    kit.ucs.answer(AbandonCourseQuestionnaireUcDef, ok({}));
    const screen = await open(kit, extra);

    expect(await act(screen, action)).toMatchObject({ kind: 'confirm' });
    expect(callsOf(kit, 'abandonCourseQuestionnaire')).toEqual([]);

    expect(await act(screen, action, undefined, true)).toEqual({
      ...{ kind: 'exited', exit },
    });
    expect(callsOf(kit, 'abandonCourseQuestionnaire')).toEqual(MINE);
  });

  test('«Прервать» уже законченную — экран перечитан: итог', async () => {
    const given = world(4);
    const kit = given.kit();
    kit.ucs.answer(AbandonCourseQuestionnaireUcDef, () => {
      given.finish();
      return REFUSALS.notAbandonable();
    });
    const screen = await open(kit);

    await act(screen, 'abandon', undefined, true);

    expect(screen.view().data).toMatchObject({ status: 'completed' });
  });

  test.each([
    ['finish', world(4).finish(), 'completed'],
    ['leave', world().close(), 'abandoned'],
  ])('«%s» — выход «%s» без записи', async (action, given, exit) => {
    const kit = given.kit();
    const screen = await open(kit);

    expect(await act(screen, action)).toEqual({ kind: 'exited', exit });
    expect(kit.ucs.names()).toEqual(['getMyAnswer']);
  });
});
