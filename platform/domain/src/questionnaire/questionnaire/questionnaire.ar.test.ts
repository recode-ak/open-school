import { describe, expect, it } from 'bun:test';
import { expectErr, expectOk } from 'dmg-core/testing';
import type { QuestionnairePool } from './question';
import { QuestionnaireAr } from './questionnaire.ar';
import { QuestionnaireEvents } from './questionnaire.events';
import {
  chainPool,
  clarifyPool,
  HOUR,
  jumpPool,
  LIKERT_OWNER_INFO,
  lastOtherPool,
  likertInput,
  likertPool,
  mixedPool,
  OWNER_INFO,
  QUESTIONNAIRE,
  RESPONDENT,
  refOf,
  simplePool,
  standardInput,
  stored,
  T0,
  T1,
} from './questionnaire.fixture';
import type { AnswerVo } from './questionnaire.state';

// Ar анкеты целиком: темы-двойники (`answer`, `back`, `keep`, `idle`, `view`…)
// слиты сюда по методам (Б-5). Порядок отказов, где он требование: статус →
// «текущий ли вопрос» → ветка метода. Отказ статусом проверен по одной строке на
// метод: у каждого метода страж написан отдельно, статусы стража не ветвятся.

const at = (n: number) => T0 + n * 1000;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

const restore = (
  status: Parameters<typeof stored>[0],
  extra: Parameters<typeof stored>[1] = {},
) =>
  QuestionnaireAr.restore(
    stored(status, {
      abandonReason: status === 'abandoned' ? 'timeout' : undefined,
      ...extra,
    }),
  );
/** Статусы вне «в работе»: у каждого метода свой страж `in_progress`, подмена статуса не должна проходить. */
type NotActive = 'invited' | 'completed' | 'abandoned';
const NOT_ACTIVE: NotActive[] = ['invited', 'completed', 'abandoned'];
const closed = (status: NotActive) =>
  restore(status, status === 'completed' ? { completedAt: T0 } : {});
const inProgress = (
  pool: QuestionnairePool = simplePool(),
  extra: Parameters<typeof stored>[1] = {},
) =>
  QuestionnaireAr.restore(
    stored('in_progress', { questionPool: pool, ...extra }),
  );
const standard = () =>
  expectOk(QuestionnaireAr.createStandard(standardInput(), T0));
const eventNames = (ar: QuestionnaireAr) => ar.pullEvents().map((e) => e.name);

/** `mixedPool` (q1 → q2 → q3), текущий — `current`, ответы — до него. */
const yes: AnswerVo = { questionCode: 'q1', answerCode: 'yes', answeredAt: T0 };
const fe: AnswerVo = {
  questionCode: 'q2',
  answerCode: 'fe,be',
  answeredAt: T0,
};
const mixedAt = (current: 'q1' | 'q2' | 'q3') =>
  inProgress(mixedPool(), {
    currentQuestionCode: current,
    answers: { q1: [], q2: [yes], q3: [yes, fe] }[current],
  });
/** Анкета `mixedPool` на текстовом вопросе q3 (q1 → yes, q2 → fe,be). */
const atText = () => mixedAt('q3');
const atMultiple = () => mixedAt('q2');
/** Анкета на шаге уточнения: «Другое» выбрано в q1 в момент `at(1)`. */
const onStep = (pool: QuestionnairePool = clarifyPool()) =>
  inProgress(pool, {
    answers: [{ questionCode: 'q1', answerCode: 'other', answeredAt: at(1) }],
    awaitingClarification: true,
    updatedAt: at(1),
  });

describe('QuestionnaireAr.createStandard', () => {
  it('анкета сразу in_progress: первый вопрос выставлен, пул и ownerInfo сохранены', () => {
    const ar = standard();
    expect(ar.snapshot()).toMatchObject({
      kind: 'standard',
      uuid: QUESTIONNAIRE,
      respondentId: RESPONDENT,
      status: 'in_progress',
      currentQuestionCode: 'q1',
      answers: [],
      questionPool: simplePool(),
      ownerInfo: OWNER_INFO,
      completedAt: null,
      createdAt: T0,
      updatedAt: T0,
      version: 0,
    });
  });

  it('единственное событие started { questionnaireId, respondentId, kind, ownerInfo }', () => {
    expect(standard().pullEvents()).toEqual([
      QuestionnaireEvents.started.make(refOf('standard')),
    ]);
  });
});

describe('QuestionnaireAr.createLikert', () => {
  it('анкета invited, kind likert, без вопроса', () => {
    const ar = expectOk(QuestionnaireAr.createLikert(likertInput(), T0));
    expect(ar.snapshot()).toMatchObject({
      kind: 'likert',
      status: 'invited',
      currentQuestionCode: null,
      answers: [],
      ownerInfo: refOf('likert').ownerInfo,
      createdAt: T0,
      updatedAt: T0,
    });
  });

  it('единственное событие invited { questionnaireId, respondentId, kind: likert, ownerInfo }', () => {
    const ar = expectOk(QuestionnaireAr.createLikert(likertInput(), T0));
    expect(ar.pullEvents()).toEqual([
      QuestionnaireEvents.invited.make(refOf('likert')),
    ]);
  });
});

describe('QuestionnaireAr.start (invited → in_progress)', () => {
  it('выдаёт первый вопрос, статус in_progress, updatedAt = at, событий нет (started — только при создании)', () => {
    const ar = restore('invited');
    expectOk(ar.start(T1));
    expect(ar.snapshot()).toMatchObject({
      status: 'in_progress',
      currentQuestionCode: 'q1',
      updatedAt: T1,
    });
    expect(ar.pullEvents()).toEqual([]);
  });

  it('приглашение с флагами простоя: запуск сбрасывает оба флага', () => {
    const ar = restore('invited', {
      continueReinvitedAt: T0 + 5 * HOUR,
      continueInvitedAt: T0 + 3 * HOUR,
    });
    expectOk(ar.start(T0 + 6 * HOUR));
    expect(ar.snapshot().continueReinvitedAt).toBeUndefined();
    expect(ar.snapshot().continueInvitedAt).toBeUndefined();
  });

  it('из in_progress — QUESTIONNAIRE_NOT_INVITED, состояние и события не меняются', () => {
    const ar = restore('in_progress');
    const before = ar.snapshot();
    expectErr(ar.start(T1), 'QUESTIONNAIRE_NOT_INVITED');
    expect(ar.snapshot()).toEqual(before);
    expect(ar.pullEvents()).toEqual([]);
  });
});

describe('QuestionnaireAr.decline (invited → abandoned)', () => {
  it('в state причина by_user, статус abandoned', () => {
    const ar = restore('invited');
    expectOk(ar.decline(T1));
    expect(ar.snapshot()).toMatchObject({
      status: 'abandoned',
      abandonReason: 'by_user',
      updatedAt: T1,
    });
  });

  it('событие abandoned с reason: declined (не by_user)', () => {
    const ar = restore('invited');
    expectOk(ar.decline(T1));
    expect(ar.pullEvents()).toEqual([
      QuestionnaireEvents.abandoned.make({
        ...refOf('standard'),
        reason: 'declined',
      }),
    ]);
  });

  it('из in_progress — QUESTIONNAIRE_NOT_INVITED, состояние и события не меняются', () => {
    const ar = restore('in_progress');
    const before = ar.snapshot();
    expectErr(ar.decline(T1), 'QUESTIONNAIRE_NOT_INVITED');
    expect(ar.snapshot()).toEqual(before);
    expect(ar.pullEvents()).toEqual([]);
  });
});

describe('QuestionnaireAr.abandon', () => {
  it('in_progress → abandoned, причина by_user в state и в событии', () => {
    const ar = restore('in_progress');
    expectOk(ar.abandon(T1));
    expect(ar.snapshot()).toMatchObject({
      status: 'abandoned',
      abandonReason: 'by_user',
      updatedAt: T1,
    });
    expect(ar.pullEvents()).toEqual([
      QuestionnaireEvents.abandoned.make({
        ...refOf('standard'),
        reason: 'by_user',
      }),
    ]);
  });

  it('invited → abandoned, причина by_user, событие abandoned', () => {
    const ar = restore('invited');
    expectOk(ar.abandon(T1));
    expect(ar.snapshot()).toMatchObject({
      status: 'abandoned',
      abandonReason: 'by_user',
    });
    expect(eventNames(ar)).toEqual([QuestionnaireEvents.abandoned.name]);
  });

  it('повтор на abandoned (лежащая запись, причина timeout) — Ok без события, состояние прежнее', () => {
    const ar = restore('abandoned');
    const before = ar.snapshot();

    expectOk(ar.abandon(T1 + HOUR));

    expect(ar.pullEvents()).toEqual([]);
    expect(ar.snapshot()).toEqual(before);
    expect(ar.snapshot().abandonReason).toBe('timeout');
  });

  it('на completed — QUESTIONNAIRE_NOT_ACTIVE, состояние и события не меняются', () => {
    const ar = restore('completed', { completedAt: T0 });
    const before = ar.snapshot();
    expectErr(ar.abandon(T1), 'QUESTIONNAIRE_NOT_ACTIVE');
    expect(ar.pullEvents()).toEqual([]);
    expect(ar.snapshot()).toEqual(before);
  });
});

describe('QuestionnaireAr.restore и вопросы статуса', () => {
  it('abandoned без abandonReason — нарушение инварианта, исключение', () => {
    const corrupted = stored('abandoned', { abandonReason: undefined });
    expect(() => QuestionnaireAr.restore(corrupted)).toThrow();
  });

  it('isOpen: приглашена и заполняется — открыта; завершена и прервана — нет', () => {
    expect(restore('invited').isOpen()).toBe(true);
    expect(restore('in_progress').isOpen()).toBe(true);
    expect(restore('completed').isOpen()).toBe(false);
    expect(restore('abandoned').isOpen()).toBe(false);
  });
});

describe('QuestionnaireAr.view', () => {
  it('копия: правка вида не меняет анкету', () => {
    const ar = atText();
    const count = ar.view().questionPool.questions.length;

    ar.view().questionPool.questions.pop();

    expect(ar.view().questionPool.questions).toHaveLength(count);
  });
});

describe('QuestionnaireAr.answer — принятые ответы', () => {
  it('одиночный выбор: ответ записан, answeredAt = at, следующий вопрос текущий, событий нет', () => {
    const ar = inProgress();
    expectOk(ar.answer(at(5), { questionCode: 'q1', answer: 'yes' }));
    const state = ar.snapshot();
    expect(state.answers).toEqual([
      { questionCode: 'q1', answerCode: 'yes', answeredAt: at(5) },
    ]);
    expect(state).toMatchObject({
      status: 'in_progress',
      currentQuestionCode: 'q2',
      updatedAt: at(5),
    });
    expect(ar.pullEvents()).toEqual([]);
  });

  it('текст: answerCode = text, answerText сохранён как есть', () => {
    const ar = atText();
    expectOk(ar.answer(at(1), { questionCode: 'q3', answer: 'Я разработчик' }));
    expect(ar.snapshot().answers.at(-1)).toEqual({
      questionCode: 'q3',
      answerCode: 'text',
      answerText: 'Я разработчик',
      answeredAt: at(1),
    });
  });

  it('текст из одних пробелов принимается', () => {
    const ar = atText();
    expectOk(ar.answer(at(1), { questionCode: 'q3', answer: '   ' }));
    expect(ar.snapshot().answers.at(-1)).toMatchObject({
      answerCode: 'text',
      answerText: '   ',
    });
  });

  it('множественный выбор массивом: answerCode — коды через запятую в порядке ввода', () => {
    const ar = atMultiple();
    expectOk(ar.answer(at(1), { questionCode: 'q2', answer: ['be', 'fe'] }));
    expect(ar.snapshot().answers.at(-1)).toEqual({
      questionCode: 'q2',
      answerCode: 'be,fe',
      answeredAt: at(1),
    });
    expect(ar.snapshot().currentQuestionCode).toBe('q3');
  });

  it('множественный выбор: дубли схлопываются с сохранением порядка', () => {
    const ar = atMultiple();
    expectOk(
      ar.answer(at(1), { questionCode: 'q2', answer: ['fe', 'be', 'fe'] }),
    );
    expect(ar.snapshot().answers.at(-1)?.answerCode).toBe('fe,be');
  });
});

describe('QuestionnaireAr.answer — завершение', () => {
  const finish = () => {
    const ar = inProgress(
      simplePool({ completionText: 'Спасибо! Анкета принята.' }),
    );
    expectOk(ar.answer(at(1), { questionCode: 'q1', answer: 'yes' }));
    ar.pullEvents();
    expectOk(ar.answer(at(100), { questionCode: 'q2', answer: 'ok' }));
    return ar;
  };

  it('последний ответ: статус completed, completedAt и updatedAt = at, вопроса нет', () => {
    const ar = finish();
    expect(ar.snapshot()).toMatchObject({
      status: 'completed',
      currentQuestionCode: null,
      completedAt: at(100),
      updatedAt: at(100),
    });
    expect(ar.snapshot().answers).toHaveLength(2);
  });

  it('единственное событие completed { kind: standard, ownerInfo } без answers', () => {
    expect(finish().pullEvents()).toEqual([
      QuestionnaireEvents.completed.make(refOf('standard', OWNER_INFO)),
    ]);
  });
});

describe('QuestionnaireAr.answer — отказы', () => {
  it.each(NOT_ACTIVE)(
    'из %s — QUESTIONNAIRE_NOT_IN_PROGRESS, состояние и события не меняются',
    (status) => {
      const ar = closed(status);
      const before = ar.snapshot();
      expectErr(
        ar.answer(at(1), { questionCode: 'q1', answer: 'yes' }),
        'QUESTIONNAIRE_NOT_IN_PROGRESS',
      );
      expect(ar.snapshot()).toEqual(before);
      expect(ar.pullEvents()).toEqual([]);
    },
  );

  it('вопрос из пула, но не текущий (впереди) — QUESTION_NOT_CURRENT раньше INVALID_ANSWER, состояние прежнее', () => {
    const ar = inProgress();
    const before = ar.snapshot();
    // `ok` — вариант q2, но не текущего q1: проверка кода идёт раньше формы ответа.
    expectErr(
      ar.answer(at(1), { questionCode: 'q2', answer: 'ok' }),
      'QUESTIONNAIRE_QUESTION_NOT_CURRENT',
    );
    expect(ar.snapshot()).toEqual(before);
    expect(ar.pullEvents()).toEqual([]);
  });

  it('код не из вариантов — QUESTIONNAIRE_INVALID_ANSWER, флаги простоя и updatedAt не меняются', () => {
    const ar = inProgress(simplePool(), {
      continueReinvitedAt: T0 + 5 * HOUR,
      continueInvitedAt: T0 + 3 * HOUR,
    });
    const before = ar.snapshot();
    expectErr(
      ar.answer(T0 + 6 * HOUR, { questionCode: 'q1', answer: 'alien' }),
      'QUESTIONNAIRE_INVALID_ANSWER',
    );
    expect(ar.snapshot()).toEqual(before);
    expect(ar.pullEvents()).toEqual([]);
  });
});

describe('QuestionnaireAr.answer — множественный выбор', () => {
  it('среди кодов есть неизвестный — QUESTIONNAIRE_INVALID_ANSWER, состояние прежнее', () => {
    const ar = inProgress(mixedPool(), {
      currentQuestionCode: 'q2',
      answers: [{ questionCode: 'q1', answerCode: 'yes', answeredAt: T0 }],
    });
    const before = ar.snapshot();
    expectErr(
      ar.answer(at(1), { questionCode: 'q2', answer: ['fe', 'alien'] }),
      'QUESTIONNAIRE_INVALID_ANSWER',
    );
    expect(ar.snapshot()).toEqual(before);
    expect(ar.pullEvents()).toEqual([]);
  });
});

describe('QuestionnaireAr — повреждённая запись (исключение, а не отказ)', () => {
  it('in_progress без текущего вопроса', () => {
    const ar = restore('in_progress', { currentQuestionCode: null });
    expect(() =>
      ar.answer(at(1), { questionCode: 'q1', answer: 'yes' }),
    ).toThrow('статус in_progress без текущего вопроса');
  });

  it('текущий вопрос вне пула', () => {
    const ar = restore('in_progress', { currentQuestionCode: 'нет-такого' });
    expect(() =>
      ar.answer(at(1), { questionCode: 'нет-такого', answer: 'yes' }),
    ).toThrow('не найден в пуле');
  });

  it('текущий вопрос вне маршрута ответов — не молчаливое снятие ответа', () => {
    const ar = inProgress(jumpPool(), {
      currentQuestionCode: 'base_days',
      answers: [
        { questionCode: 'intensity', answerCode: 'intensive', answeredAt: T0 },
      ],
    });
    expect(() =>
      ar.answer(at(1), { questionCode: 'base_days', answer: ['mon'] }),
    ).toThrow('вне маршрута ответов');
  });
});

describe('QuestionnaireAr.answer — переответ', () => {
  const ans = (
    questionCode: string,
    answerCode: string,
    answeredAt = T0,
  ): AnswerVo => ({ questionCode, answerCode, answeredAt });

  it('одна запись на questionCode: позиция прежняя, answeredAt = at, ответы после неё целы', () => {
    const ar = inProgress(mixedPool(), {
      currentQuestionCode: 'q1',
      answers: [ans('q1', 'yes'), ans('q2', 'fe')],
    });
    expectOk(ar.answer(at(5), { questionCode: 'q1', answer: 'no' }));
    expect(ar.snapshot().answers).toEqual([
      ans('q1', 'no', at(5)),
      ans('q2', 'fe'),
    ]);
  });

  it('следующий — следующий вопрос маршрута, даже если на него уже есть ответ; анкета не завершается', () => {
    const ar = inProgress(mixedPool(), {
      currentQuestionCode: 'q1',
      answers: [
        ans('q1', 'yes'),
        ans('q2', 'fe'),
        {
          questionCode: 'q3',
          answerCode: 'text',
          answerText: 'Ответ',
          answeredAt: T0,
        },
      ],
    });
    expectOk(ar.answer(at(1), { questionCode: 'q1', answer: 'no' }));
    expect(ar.snapshot()).toMatchObject({
      status: 'in_progress',
      currentQuestionCode: 'q2',
    });
    expect(ar.pullEvents()).toEqual([]);
  });

  it('intensity base → intensive: ответы base_days и base_time сняты, следующий intensive_time', () => {
    const before = [
      ans('how_found', 'telegram'),
      ans('interest_reason', 'professionals'),
      ans('experience', 'beginner'),
      ans('language', 'js_ts'),
      ans('format', 'offline'),
      ans('goals', 'fullstack'),
    ];
    const ar = inProgress(jumpPool(), {
      currentQuestionCode: 'intensity',
      answers: [
        ...before,
        ans('intensity', 'base'),
        ans('base_days', 'mon'),
        ans('base_time', '9_11'),
      ],
    });
    expectOk(
      ar.answer(at(1), { questionCode: 'intensity', answer: 'intensive' }),
    );
    const state = ar.snapshot();
    expect(state.answers.map((a) => a.questionCode)).toEqual([
      ...before.map((a) => a.questionCode),
      'intensity',
    ]);
    expect(state.currentQuestionCode).toBe('intensive_time');
  });
});

describe('QuestionnaireAr.answer — «Другое» и шаг уточнения', () => {
  it('одиночный: ответ записан, текущий прежний, флаг стоит, событий нет', () => {
    const ar = inProgress(clarifyPool());
    expectOk(ar.answer(at(1), { questionCode: 'q1', answer: 'other' }));
    expect(ar.snapshot()).toMatchObject({
      status: 'in_progress',
      currentQuestionCode: 'q1',
      awaitingClarification: true,
      answers: [{ questionCode: 'q1', answerCode: 'other', answeredAt: at(1) }],
      updatedAt: at(1),
    });
    expect(ar.pullEvents()).toEqual([]);
  });

  it('множественный: withText среди кодов — шаг, текущий прежний', () => {
    const ar = inProgress(clarifyPool());
    expectOk(ar.answer(at(1), { questionCode: 'q1', answer: 'yes' }));
    expectOk(ar.answer(at(2), { questionCode: 'q2', answer: ['fe', 'other'] }));
    expect(ar.snapshot()).toMatchObject({
      status: 'in_progress',
      currentQuestionCode: 'q2',
      awaitingClarification: true,
    });
    expect(ar.snapshot().answers.at(-1)).toEqual({
      questionCode: 'q2',
      answerCode: 'fe,other',
      answeredAt: at(2),
    });
  });

  it('выбор варианта с withText сбрасывает флаги простоя', () => {
    const ar = inProgress(clarifyPool(), {
      continueReinvitedAt: T0 + 1,
      continueInvitedAt: T0 + 2,
    });
    expectOk(ar.answer(at(1), { questionCode: 'q1', answer: 'other' }));
    expect(ar.snapshot()).not.toHaveProperty('continueReinvitedAt');
    expect(ar.snapshot()).not.toHaveProperty('continueInvitedAt');
  });

  it('принятый ответ без шага сбрасывает флаги простоя и сдвигает updatedAt', () => {
    const ar = restore('in_progress', {
      continueReinvitedAt: T0 + 5 * HOUR,
      continueInvitedAt: T0 + 3 * HOUR,
    });
    expectOk(ar.answer(T0 + 6 * HOUR, { questionCode: 'q1', answer: 'yes' }));
    const state = ar.snapshot();
    expect(state.continueReinvitedAt).toBeUndefined();
    expect(state.continueInvitedAt).toBeUndefined();
    expect(state.updatedAt).toBe(T0 + 6 * HOUR);
  });

  it('повторный выбор «Другое»: запись заменяется целиком — answerText сброшен, answeredAt новый, шаг снова', () => {
    const ar = inProgress(clarifyPool(), {
      answers: [
        {
          questionCode: 'q1',
          answerCode: 'other',
          answerText: 'Старое уточнение',
          answeredAt: T0,
        },
      ],
    });
    expectOk(ar.answer(at(5), { questionCode: 'q1', answer: 'other' }));
    const state = ar.snapshot();
    expect(state.answers).toEqual([
      { questionCode: 'q1', answerCode: 'other', answeredAt: at(5) },
    ]);
    expect(state).toMatchObject({
      currentQuestionCode: 'q1',
      awaitingClarification: true,
    });
  });

  it('уточнение: строка пишется в answerText записи; answerCode и answeredAt — от выбора; флаг снят, следующий вопрос', () => {
    const ar = onStep();
    expectOk(ar.answer(at(2), { questionCode: 'q1', answer: 'Свой вариант' }));
    const state = ar.snapshot();
    expect(state.answers).toEqual([
      {
        questionCode: 'q1',
        answerCode: 'other',
        answerText: 'Свой вариант',
        answeredAt: at(1),
      },
    ]);
    expect(state).not.toHaveProperty('awaitingClarification');
    expect(state).toMatchObject({
      currentQuestionCode: 'q2',
      updatedAt: at(2),
    });
    expect(ar.pullEvents()).toEqual([]);
  });

  it('уточнение принимается как есть: без trim и без предела длины', () => {
    const long = `  ${'я'.repeat(5000)}  `;
    const ar = onStep();
    expectOk(ar.answer(at(2), { questionCode: 'q1', answer: long }));
    expect(ar.snapshot().answers[0]?.answerText).toBe(long);
  });

  it('на последнем вопросе уточнение завершает анкету, шаг снят', () => {
    const ar = onStep(lastOtherPool());
    expectOk(ar.answer(at(2), { questionCode: 'q1', answer: 'Свой вариант' }));
    expect(ar.snapshot()).toMatchObject({
      status: 'completed',
      currentQuestionCode: null,
      completedAt: at(2),
    });
    expect(ar.snapshot()).not.toHaveProperty('awaitingClarification');
  });

  it.each([
    { title: 'пустая строка', answer: '' },
    { title: 'массив кодов', answer: ['other'] },
  ])(
    'уточнение: $title — QUESTIONNAIRE_INVALID_ANSWER, состояние прежнее',
    ({ answer }) => {
      const ar = onStep();
      const before = ar.snapshot();
      expectErr(
        ar.answer(at(2), { questionCode: 'q1', answer }),
        'QUESTIONNAIRE_INVALID_ANSWER',
      );
      expect(ar.snapshot()).toEqual(before);
      expect(ar.pullEvents()).toEqual([]);
    },
  );

  it('ответ на другой вопрос во время шага — QUESTION_NOT_CURRENT раньше ветки уточнения', () => {
    const ar = onStep();
    const before = ar.snapshot();
    expectErr(
      ar.answer(at(2), { questionCode: 'q2', answer: ['fe'] }),
      'QUESTIONNAIRE_QUESTION_NOT_CURRENT',
    );
    expect(ar.snapshot()).toEqual(before);
  });
});

describe('QuestionnaireAr.skipClarification', () => {
  it('на шаге: флаг снят, answerText не пишется, следующий вопрос', () => {
    const ar = onStep();
    expectOk(ar.skipClarification(at(2), { questionCode: 'q1' }));
    const state = ar.snapshot();
    expect(state.answers).toEqual([
      { questionCode: 'q1', answerCode: 'other', answeredAt: at(1) },
    ]);
    expect(state).not.toHaveProperty('awaitingClarification');
    expect(state).toMatchObject({
      currentQuestionCode: 'q2',
      updatedAt: at(2),
    });
    expect(ar.pullEvents()).toEqual([]);
  });

  it('не на шаге — QUESTIONNAIRE_CLARIFICATION_NOT_PENDING, состояние прежнее', () => {
    const ar = inProgress(clarifyPool());
    const before = ar.snapshot();
    expectErr(
      ar.skipClarification(at(1), { questionCode: 'q1' }),
      'QUESTIONNAIRE_CLARIFICATION_NOT_PENDING',
    );
    expect(ar.snapshot()).toEqual(before);
    expect(ar.pullEvents()).toEqual([]);
  });

  it.each(NOT_ACTIVE)(
    'из %s — QUESTIONNAIRE_NOT_IN_PROGRESS, состояние прежнее',
    (status) => {
      const ar = closed(status);
      const before = ar.snapshot();
      expectErr(
        ar.skipClarification(at(1), { questionCode: 'q1' }),
        'QUESTIONNAIRE_NOT_IN_PROGRESS',
      );
      expect(ar.snapshot()).toEqual(before);
    },
  );

  it('чужой questionCode на шаге — QUESTION_NOT_CURRENT, флаг на месте', () => {
    const ar = onStep();
    const before = ar.snapshot();
    expectErr(
      ar.skipClarification(at(2), { questionCode: 'q2' }),
      'QUESTIONNAIRE_QUESTION_NOT_CURRENT',
    );
    expect(ar.snapshot()).toEqual(before);
  });
});

describe('QuestionnaireAr.goBack', () => {
  it('со 2-го вопроса: текущий — первый, ответы не изменились, событий нет', () => {
    const ar = mixedAt('q2');
    const before = ar.snapshot().answers;
    expectOk(ar.goBack(at(1), { questionCode: 'q2' }));
    expect(ar.snapshot()).toMatchObject({
      status: 'in_progress',
      currentQuestionCode: 'q1',
      updatedAt: at(1),
    });
    expect(ar.snapshot().answers).toEqual(before);
    expect(ar.pullEvents()).toEqual([]);
  });

  it('успех сбрасывает оба флага напоминаний', () => {
    const ar = inProgress(mixedPool(), {
      currentQuestionCode: 'q2',
      answers: [yes],
      continueReinvitedAt: T0 + 1,
      continueInvitedAt: T0 + 2,
    });
    expectOk(ar.goBack(at(1), { questionCode: 'q2' }));
    expect(ar.snapshot()).not.toHaveProperty('continueReinvitedAt');
    expect(ar.snapshot()).not.toHaveProperty('continueInvitedAt');
  });

  it('с шага уточнения к прошлому вопросу: флаг снят, запись выбора осталась', () => {
    const ar = inProgress(clarifyPool(), {
      currentQuestionCode: 'q2',
      answers: [
        { questionCode: 'q1', answerCode: 'yes', answeredAt: T0 },
        { questionCode: 'q2', answerCode: 'fe,other', answeredAt: T0 },
      ],
      awaitingClarification: true,
    });
    const before = ar.snapshot().answers;
    expectOk(ar.goBack(at(1), { questionCode: 'q2' }));
    expect(ar.snapshot().currentQuestionCode).toBe('q1');
    expect(ar.snapshot()).not.toHaveProperty('awaitingClarification');
    expect(ar.snapshot().answers).toEqual(before);
  });

  it('на первом вопросе — QUESTIONNAIRE_NO_PREVIOUS_QUESTION, состояние и события прежние', () => {
    const ar = mixedAt('q1');
    const before = ar.snapshot();
    expectErr(
      ar.goBack(at(1), { questionCode: 'q1' }),
      'QUESTIONNAIRE_NO_PREVIOUS_QUESTION',
    );
    expect(ar.snapshot()).toEqual(before);
    expect(ar.pullEvents()).toEqual([]);
  });

  it.each(NOT_ACTIVE)(
    'из %s — QUESTIONNAIRE_NOT_IN_PROGRESS, состояние прежнее',
    (status) => {
      const ar = closed(status);
      const before = ar.snapshot();
      expectErr(
        ar.goBack(at(1), { questionCode: 'q1' }),
        'QUESTIONNAIRE_NOT_IN_PROGRESS',
      );
      expect(ar.snapshot()).toEqual(before);
    },
  );

  it('чужой questionCode на первом вопросе — QUESTION_NOT_CURRENT раньше NO_PREVIOUS_QUESTION', () => {
    const ar = mixedAt('q1');
    const before = ar.snapshot();
    expectErr(
      ar.goBack(at(1), { questionCode: 'q2' }),
      'QUESTIONNAIRE_QUESTION_NOT_CURRENT',
    );
    expect(ar.snapshot()).toEqual(before);
  });
});

describe('QuestionnaireAr.keepAnswer — оставить прежний ответ', () => {
  const OLD = T0 - 5000;

  it('запись нетронута, следующий вопрос — по одному, даже если на него есть ответ; флаги простоя сброшены', () => {
    const answers = [
      { questionCode: 'q1', answerCode: 'yes', answeredAt: OLD },
      { questionCode: 'q2', answerCode: 'fe', answeredAt: OLD },
    ];
    const ar = inProgress(mixedPool(), {
      currentQuestionCode: 'q1',
      answers,
      continueReinvitedAt: T0 + 1,
    });
    expectOk(ar.keepAnswer(at(1), { questionCode: 'q1' }));
    const state = ar.snapshot();
    expect(state.answers).toEqual(answers);
    expect(state).toMatchObject({
      status: 'in_progress',
      currentQuestionCode: 'q2',
      updatedAt: at(1),
    });
    expect(state).not.toHaveProperty('continueReinvitedAt');
    expect(ar.pullEvents()).toEqual([]);
  });

  it('у «Другое» уточнение сохраняется: answerText и answeredAt целы, шага нет', () => {
    const answers = [
      {
        questionCode: 'q1',
        answerCode: 'other',
        answerText: 'Своё',
        answeredAt: OLD,
      },
    ];
    const ar = inProgress(clarifyPool(), {
      currentQuestionCode: 'q1',
      answers,
    });
    expectOk(ar.keepAnswer(at(1), { questionCode: 'q1' }));
    expect(ar.snapshot().answers).toEqual(answers);
    expect(ar.snapshot()).not.toHaveProperty('awaitingClarification');
    expect(ar.snapshot().currentQuestionCode).toBe('q2');
  });

  it('у текущего нет записи ответа — QUESTIONNAIRE_NO_ANSWER_TO_KEEP, состояние прежнее', () => {
    const ar = inProgress(mixedPool(), {
      currentQuestionCode: 'q1',
      answers: [],
    });
    const before = ar.snapshot();
    expectErr(
      ar.keepAnswer(at(1), { questionCode: 'q1' }),
      'QUESTIONNAIRE_NO_ANSWER_TO_KEEP',
    );
    expect(ar.snapshot()).toEqual(before);
    expect(ar.pullEvents()).toEqual([]);
  });

  it('ждётся уточнение — QUESTIONNAIRE_NO_ANSWER_TO_KEEP, состояние прежнее', () => {
    const ar = onStep();
    const before = ar.snapshot();
    expectErr(
      ar.keepAnswer(at(2), { questionCode: 'q1' }),
      'QUESTIONNAIRE_NO_ANSWER_TO_KEEP',
    );
    expect(ar.snapshot()).toEqual(before);
  });

  it('чужой questionCode — QUESTION_NOT_CURRENT, состояние прежнее', () => {
    const ar = inProgress(mixedPool(), {
      currentQuestionCode: 'q1',
      answers: [yes],
    });
    const before = ar.snapshot();
    expectErr(
      ar.keepAnswer(at(1), { questionCode: 'q2' }),
      'QUESTIONNAIRE_QUESTION_NOT_CURRENT',
    );
    expect(ar.snapshot()).toEqual(before);
  });

  it.each(NOT_ACTIVE)(
    'из %s — QUESTIONNAIRE_NOT_IN_PROGRESS, состояние прежнее',
    (status) => {
      const ar = closed(status);
      const before = ar.snapshot();
      expectErr(
        ar.keepAnswer(at(1), { questionCode: 'q1' }),
        'QUESTIONNAIRE_NOT_IN_PROGRESS',
      );
      expect(ar.snapshot()).toEqual(before);
    },
  );
});

describe('QuestionnaireAr (likert) — answer', () => {
  const mapping = (
    subcategory: string,
    weight: number,
    category = 'team_skills',
  ) => ({ category, subcategory, weight });
  const q = (code: string, m: ReturnType<typeof mapping>) => ({
    questionCode: code,
    question: `Вопрос ${code}`,
    likertMapping: m,
  });
  const started = (pool = likertPool()) => {
    const ar = expectOk(
      QuestionnaireAr.createLikert(likertInput(pool, LIKERT_OWNER_INFO), T0),
    );
    ar.pullEvents();
    expectOk(ar.start(T0 + 1));
    return ar;
  };
  const answerAll = (ar: QuestionnaireAr, scores: string[]) => {
    const codes = ar
      .snapshot()
      .questionPool.questions.map((x) => x.questionCode);
    scores.forEach((answer, i) => {
      const questionCode = codes[i];
      if (questionCode === undefined) throw new Error('лишний ответ в тесте');
      expectOk(ar.answer(T0 + 10 + i, { questionCode, answer }));
    });
  };

  it('ответ шкалой записан кодом балла и ведёт к следующему вопросу', () => {
    const ar = started();
    answerAll(ar, ['4']);
    expect(ar.snapshot()).toMatchObject({
      currentQuestionCode: 'm2',
      answers: [{ questionCode: 'm1', answerCode: '4', answeredAt: T0 + 10 }],
    });
  });

  it('последний ответ: completed с likertScores, ownerInfo и kind, без answers', () => {
    const ar = started();
    answerAll(ar, ['4', '2']);
    expect(ar.pullEvents()).toEqual([
      QuestionnaireEvents.completed.make({
        questionnaireId: QUESTIONNAIRE,
        respondentId: RESPONDENT,
        kind: 'likert',
        ownerInfo: LIKERT_OWNER_INFO,
        likertScores: [
          {
            category: 'professional_skills',
            subcategory: 'work_quality',
            score: 4,
          },
          {
            category: 'professional_skills',
            subcategory: 'algorithmic_thinking',
            score: 2,
          },
        ],
      }),
    ]);
    expect(ar.snapshot().status).toBe('completed');
  });

  it('разный вес даёт средневзвешенное: (5·0.75 + 1·1.25) / 2 = 2.5', () => {
    const ar = started(
      likertPool([
        q('a', mapping('communication', 0.75)),
        q('b', mapping('communication', 1.25)),
      ]),
    );
    answerAll(ar, ['5', '1']);
    expect(ar.pullEvents()[0]?.payload).toMatchObject({
      likertScores: [
        { category: 'team_skills', subcategory: 'communication', score: 2.5 },
      ],
    });
  });
});

describe('QuestionnaireAr — флаг sensitive вопроса в записи ответа', () => {
  it('одиночный choice помеченного вопроса: запись с sensitive: true', () => {
    const pool = mixedPool();
    const flagged: QuestionnairePool = {
      ...pool,
      questions: pool.questions.map((question) =>
        question.questionCode === 'q1'
          ? { ...question, sensitive: true }
          : question,
      ),
    };
    const ar = expectOk(
      QuestionnaireAr.createStandard(standardInput(flagged), T0),
    );
    expectOk(ar.answer(at(1), { questionCode: 'q1', answer: 'yes' }));
    expect(ar.snapshot().answers).toEqual([
      {
        questionCode: 'q1',
        answerCode: 'yes',
        answeredAt: at(1),
        sensitive: true,
      },
    ]);
  });

  it('«Другое»: выбор, затем уточнение — sensitive: true до и после, answerText записан', () => {
    const other = { answerCode: 'other', answer: 'Другое', withText: true };
    const pool: QuestionnairePool = {
      questions: [
        {
          question: 'Q1',
          questionCode: 'q1',
          type: 'choice',
          multiple: false,
          sensitive: true,
          answers: [{ answerCode: 'yes', answer: 'Да' }, other],
        },
        {
          question: 'Q2',
          questionCode: 'q2',
          type: 'choice',
          multiple: false,
          answers: [{ answerCode: 'ok', answer: 'OK' }],
        },
      ],
    };
    const ar = expectOk(
      QuestionnaireAr.createStandard(standardInput(pool), T0),
    );
    expectOk(ar.answer(at(1), { questionCode: 'q1', answer: 'other' }));
    expect(ar.snapshot().answers).toEqual([
      {
        questionCode: 'q1',
        answerCode: 'other',
        answeredAt: at(1),
        sensitive: true,
      },
    ]);
    expectOk(ar.answer(at(2), { questionCode: 'q1', answer: 'своё слово' }));
    expect(ar.snapshot().answers).toEqual([
      {
        questionCode: 'q1',
        answerCode: 'other',
        answerText: 'своё слово',
        answeredAt: at(1),
        sensitive: true,
      },
    ]);
  });

  it('likert: ответ на помеченный вопрос — sensitive: true, на соседний — без ключа', () => {
    const base = likertPool();
    const pool = {
      ...base,
      questions: base.questions.map((question) =>
        question.questionCode === 'm1'
          ? { ...question, sensitive: true }
          : question,
      ),
    };
    const ar = expectOk(
      QuestionnaireAr.createLikert(likertInput(pool, LIKERT_OWNER_INFO), T0),
    );
    expectOk(ar.start(T0 + 1));
    expectOk(ar.answer(at(1), { questionCode: 'm1', answer: '4' }));
    expectOk(ar.answer(at(2), { questionCode: 'm2', answer: '2' }));
    const [first, second] = ar.snapshot().answers;
    expect(first).toEqual({
      questionCode: 'm1',
      answerCode: '4',
      answeredAt: at(1),
      sensitive: true,
    });
    expect(second).not.toHaveProperty('sensitive');
  });
});

describe('QuestionnaireAr.sweepIdle — два напоминания, без закрытия', () => {
  it('23 ч — ничего: Ok, состояние и события не меняются', () => {
    const ar = restore('in_progress');
    expectOk(ar.sweepIdle(T0 + 23 * HOUR));
    expect(ar.snapshot()).toEqual(stored('in_progress'));
    expect(ar.pullEvents()).toEqual([]);
  });

  it('24 ч: continueInvitedAt = at, второго флага нет, updatedAt не сдвинут, одно continueInvite', () => {
    const ar = restore('in_progress');
    expectOk(ar.sweepIdle(T0 + DAY));
    const state = ar.snapshot();
    expect(state.continueInvitedAt).toBe(T0 + DAY);
    expect(state.continueReinvitedAt).toBeUndefined();
    expect(state.updatedAt).toBe(T0);
    expect(state.status).toBe('in_progress');
    expect(ar.pullEvents()).toEqual([
      QuestionnaireEvents.continueInvite.make(refOf('standard')),
    ]);
  });

  it('повтор на первой ступени (25 ч) — ни события, ни правки состояния', () => {
    const ar = restore('in_progress', { continueInvitedAt: T0 + DAY });
    const before = ar.snapshot();
    expectOk(ar.sweepIdle(T0 + 25 * HOUR));
    expect(ar.pullEvents()).toEqual([]);
    expect(ar.snapshot()).toEqual(before);
  });

  it('7 сут после первого: continueReinvitedAt = at, первый флаг прежний, updatedAt не сдвинут, одно continueInvite', () => {
    const ar = restore('in_progress', { continueInvitedAt: T0 + DAY });
    expectOk(ar.sweepIdle(T0 + WEEK));
    const state = ar.snapshot();
    expect(state.continueReinvitedAt).toBe(T0 + WEEK);
    expect(state.continueInvitedAt).toBe(T0 + DAY);
    expect(state.updatedAt).toBe(T0);
    expect(ar.pullEvents()).toEqual([
      QuestionnaireEvents.continueInvite.make(refOf('standard')),
    ]);
  });

  it('7 сут без первого флага — одно напоминание, ставится только второй флаг', () => {
    const ar = restore('in_progress');
    expectOk(ar.sweepIdle(T0 + WEEK));
    const state = ar.snapshot();
    expect(state.continueReinvitedAt).toBe(T0 + WEEK);
    expect(state.continueInvitedAt).toBeUndefined();
    expect(eventNames(ar)).toEqual([QuestionnaireEvents.continueInvite.name]);
  });

  it('30 сут после обоих напоминаний — ничего: анкета в работе, причины прерывания нет', () => {
    const ar = restore('in_progress', {
      continueInvitedAt: T0 + DAY,
      continueReinvitedAt: T0 + WEEK,
    });
    const before = ar.snapshot();
    expectOk(ar.sweepIdle(T0 + 30 * DAY));
    expect(ar.pullEvents()).toEqual([]);
    expect(ar.snapshot()).toEqual(before);
    expect(ar.snapshot().status).toBe('in_progress');
    expect(ar.snapshot().abandonReason).toBeUndefined();
  });

  it('invited: 30 сут — Ok без флагов и событий, не закрывается', () => {
    const ar = restore('invited');
    expectOk(ar.sweepIdle(T0 + 30 * DAY));
    expect(ar.snapshot()).toEqual(stored('invited'));
    expect(ar.pullEvents()).toEqual([]);
  });

  it('после ответа напоминания идут заново с первого', () => {
    const ar = restore('in_progress', {
      continueInvitedAt: T0 + DAY,
      continueReinvitedAt: T0 + WEEK,
    });
    const answered = T0 + 8 * DAY;
    expectOk(ar.answer(answered, { questionCode: 'q1', answer: 'yes' }));
    expectOk(ar.sweepIdle(answered + DAY));
    expect(ar.snapshot().continueInvitedAt).toBe(answered + DAY);
    expect(ar.snapshot().continueReinvitedAt).toBeUndefined();
    expect(eventNames(ar)).toEqual([QuestionnaireEvents.continueInvite.name]);
  });
});

describe('QuestionnaireAr.needsSweep', () => {
  it('false до суток; true на сутках; false после первого; true на неделе; false после второго', () => {
    const ar = restore('in_progress');
    expect(ar.needsSweep(T0 + 23 * HOUR)).toBe(false);
    expect(ar.needsSweep(T0 + DAY)).toBe(true);
    expectOk(ar.sweepIdle(T0 + DAY));
    expect(ar.needsSweep(T0 + 25 * HOUR)).toBe(false);
    expect(ar.needsSweep(T0 + WEEK)).toBe(true);
    expectOk(ar.sweepIdle(T0 + WEEK));
    expect(ar.needsSweep(T0 + 30 * DAY)).toBe(false);
  });

  it.each([
    ['завершённая', () => restore('completed', { completedAt: T0 })],
    ['приглашённая', () => restore('invited')],
    ['прерванная', () => restore('abandoned')],
  ])('%s анкета — false', (_, ar) => {
    expect(ar().needsSweep(T0 + 30 * DAY)).toBe(false);
  });
});

describe('QuestionnaireAr.respondentView — in_progress', () => {
  it('одиночный выбор: верх, тексты пула и вопрос с прогрессом', () => {
    expect(restore('in_progress').respondentView()).toStrictEqual({
      questionnaireId: QUESTIONNAIRE,
      kind: 'standard',
      status: 'in_progress',
      inviteText: 'Приглашаем пройти опрос',
      whyText: 'Это улучшит твои метрики',
      question: {
        code: 'q1',
        kind: 'single',
        text: 'Вопрос q1',
        options: [
          { code: 'yes', label: 'Да' },
          { code: 'no', label: 'Нет' },
        ],
        index: 1,
        total: 2,
      },
    });
  });

  it('множественный выбор: kind multiple, прогресс по маршруту, hasPrevious', () => {
    expect(atMultiple().respondentView()).toStrictEqual({
      questionnaireId: QUESTIONNAIRE,
      kind: 'standard',
      status: 'in_progress',
      inviteText: 'Приглашаем пройти опрос',
      question: {
        code: 'q2',
        kind: 'multiple',
        text: 'Что интересно?',
        options: [
          { code: 'fe', label: 'Фронтенд' },
          { code: 'be', label: 'Бэкенд' },
        ],
        index: 2,
        total: 3,
        hasPrevious: true,
      },
    });
  });

  it('текстовый вопрос: kind text, options пуст', () => {
    expect(atText().respondentView().question).toStrictEqual({
      code: 'q3',
      kind: 'text',
      text: 'Расскажи о себе',
      options: [],
      index: 3,
      total: 3,
      hasPrevious: true,
    });
  });

  it('тексты пула без ключа, если не заданы', () => {
    const view = restore('in_progress', {
      questionPool: { questions: simplePool().questions },
    }).respondentView();
    for (const key of ['inviteText', 'whyText']) {
      expect(view).not.toHaveProperty(key);
    }
    expect(view).not.toHaveProperty('completionText');
  });

  it('completionText в работе не показывается, даже если задан в пуле', () => {
    const view = restore('in_progress', {
      questionPool: simplePool({ completionText: 'Спасибо!' }),
    }).respondentView();
    expect(view).not.toHaveProperty('completionText');
  });

  it('likert: kind likert, вопрос single, шкала 1–5 в options', () => {
    const ar = expectOk(QuestionnaireAr.createLikert(likertInput(), T0));
    expectOk(ar.start(at(1)));
    const view = ar.respondentView();
    expect(view).toMatchObject({
      questionnaireId: QUESTIONNAIRE,
      kind: 'likert',
      status: 'in_progress',
    });
    expect(view.question).toStrictEqual({
      code: 'm1',
      kind: 'single',
      text: 'Пишет код чисто',
      options: [
        { code: '1', label: 'Полностью не согласен' },
        { code: '2', label: 'Скорее не согласен' },
        { code: '3', label: 'Нейтрально / затрудняюсь ответить' },
        { code: '4', label: 'Скорее согласен' },
        { code: '5', label: 'Полностью согласен' },
      ],
      index: 1,
      total: 2,
    });
  });
});

describe('QuestionnaireAr.respondentView — invited и completed', () => {
  it('invited: тексты приглашения, без вопроса', () => {
    expect(restore('invited').respondentView()).toStrictEqual({
      questionnaireId: QUESTIONNAIRE,
      kind: 'standard',
      status: 'invited',
      inviteText: 'Приглашаем пройти опрос',
      whyText: 'Это улучшит твои метрики',
    });
  });

  it('completed: completionText и тексты пула, вопроса нет', () => {
    const view = restore('completed', {
      completedAt: T0,
      questionPool: simplePool({ completionText: 'Спасибо! Анкета принята.' }),
    }).respondentView();
    expect(view).toStrictEqual({
      questionnaireId: QUESTIONNAIRE,
      kind: 'standard',
      status: 'completed',
      inviteText: 'Приглашаем пройти опрос',
      whyText: 'Это улучшит твои метрики',
      completionText: 'Спасибо! Анкета принята.',
    });
  });

  it('abandoned: статус, без вопроса и без completionText, даже если он есть в пуле', () => {
    const view = restore('abandoned', {
      questionPool: simplePool({ completionText: 'Спасибо! Анкета принята.' }),
    }).respondentView();
    expect(view).toStrictEqual({
      questionnaireId: QUESTIONNAIRE,
      kind: 'standard',
      status: 'abandoned',
      inviteText: 'Приглашаем пройти опрос',
      whyText: 'Это улучшит твои метрики',
    });
  });

  it('completed без completionText в пуле — ключа нет', () => {
    const view = restore('completed', { completedAt: T0 }).respondentView();
    expect(view).not.toHaveProperty('completionText');
  });
});

describe('QuestionnaireAr.respondentView — прежний ответ, уточнение', () => {
  const answered = (
    current: string,
    answers: AnswerVo[],
    extra: Parameters<typeof stored>[1] = {},
  ) =>
    restore('in_progress', {
      questionPool: mixedPool(),
      currentQuestionCode: current,
      answers,
      ...extra,
    }).respondentView().question;

  it('множественный: answer.codes — коды выбора, text нет', () => {
    const question = answered('q2', [yes, fe]);
    expect(question?.answer).toStrictEqual({ codes: ['fe', 'be'] });
    expect(question?.hasPrevious).toBe(true);
  });

  it('текстовый: answer.codes пуст, text — прежний ответ', () => {
    const question = answered('q3', [
      yes,
      { ...fe, answerCode: 'fe' },
      {
        questionCode: 'q3',
        answerCode: 'text',
        answerText: 'Про себя',
        answeredAt: T0,
      },
    ]);
    expect(question?.answer).toStrictEqual({ codes: [], text: 'Про себя' });
  });

  it('«Другое» с уточнением: codes и text; options[].withText только у варианта с withText', () => {
    const view = restore('in_progress', {
      questionPool: clarifyPool(),
      answers: [
        {
          questionCode: 'q1',
          answerCode: 'other',
          answerText: 'Своё',
          answeredAt: T0,
        },
      ],
    }).respondentView();
    expect(view.question?.answer).toStrictEqual({
      codes: ['other'],
      text: 'Своё',
    });
    expect(view.question?.options).toStrictEqual([
      { code: 'yes', label: 'Да' },
      { code: 'other', label: 'Другое', withText: true },
    ]);
  });

  it('на шаге уточнения: clarifying, answer.codes без text', () => {
    const question = restore('in_progress', {
      questionPool: clarifyPool(),
      answers: [{ questionCode: 'q1', answerCode: 'other', answeredAt: T0 }],
      awaitingClarification: true,
    }).respondentView().question;
    expect(question?.clarifying).toBe(true);
    expect(question?.answer).toStrictEqual({ codes: ['other'] });
  });
});

describe('QuestionnaireAr.answered — ответы с подписями для чтения', () => {
  const completed = (pool: QuestionnairePool, answers: AnswerVo[]) =>
    restore('completed', { completedAt: T0, questionPool: pool, answers });

  it('одиночный, несколько (порядок кодов записи) и текстовый вопрос', () => {
    const ar = completed(mixedPool(), [
      yes,
      { ...fe, answerCode: 'be,fe' },
      {
        questionCode: 'q3',
        answerCode: 'text',
        answerText: 'Про себя',
        answeredAt: T0,
      },
    ]);
    expect(ar.answered()).toStrictEqual([
      { question: 'Вопрос q1', choices: ['Да'] },
      { question: 'Что интересно?', choices: ['Бэкенд', 'Фронтенд'] },
      { question: 'Расскажи о себе', choices: [], text: 'Про себя' },
    ]);
  });

  it('«Другое» с уточнением — подписи выбора и text', () => {
    const ar = completed(clarifyPool(), [
      { questionCode: 'q1', answerCode: 'yes', answeredAt: T0 },
      {
        questionCode: 'q2',
        answerCode: 'fe,other',
        answerText: 'Мобильная',
        answeredAt: T0,
      },
      { questionCode: 'q3', answerCode: 'ok', answeredAt: T0 },
    ]);
    expect(ar.answered()[1]).toStrictEqual({
      question: 'Что интересно?',
      choices: ['Фронтенд', 'Другое'],
      text: 'Мобильная',
    });
  });

  it('порядок — порядок пула; вопросы без ответа (вне маршрута) не попадают', () => {
    const ar = completed(chainPool(), [
      { questionCode: 'q4', answerCode: 'ok', answeredAt: T0 },
      { questionCode: 'q1', answerCode: 'b', answeredAt: T0 },
    ]);
    expect(ar.answered()).toStrictEqual([
      { question: 'Вопрос q1', choices: ['Б'] },
      { question: 'Вопрос q4', choices: ['OK'] },
    ]);
  });
});
