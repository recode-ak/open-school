import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
  ActivateStreamUcDef,
  CompleteStepUcDef,
  CreateStreamUcDef,
  EnrollStudentUcDef,
  GetStudentInStreamUcDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import {
  ListUserWishesUcDef,
  WishModuleDef,
} from '@o-scl/domain/wish/contract';
import { expectOk, testTrace } from 'dmg-core/testing';
import type { BotChatLine } from 'dmg-ui/tg-bot/testing';
import { BotWorld } from '../helpers/bot-world';
import {
  completeStudent,
  makeStudentActive,
  startSession,
} from '../helpers/student-fate';
import { waitUntil } from '../helpers/wait-until';

// Итог модуля и конец программы на боевой сборке бота:
// - Д (`programFinished`): студент отметил последний шаг → ментору сообщение
//   со ссылкой → «📊 Прогресс студента» от имени ментора;
// - Д (`studyOutcome`): ментор поставил итог advanced → студенту одно
//   сообщение → «🤔 Что дальше?» — три выбора и «К потоку»;
// - С (проводка нумератора и уроков): поток на последнем модуле курса —
//   «Курс пройден»;
// - Д (`studyOutcomeChanged`): смена исхода → «итог изменён» → экран читает
//   актуальный исход;
// - Н (ребро stream → wish): смена исхода сбрасывает выбор «дальше» —
//   желание отменено.
// «Ничего лишнего не придёт» — по тишине `QUIET_MS`. Граница: тексты —
// снимки; исходы not_advanced/unfinished и доступность выбора — код
// уведомления и экрана `frontend/streams`; одно событие на последний шаг и
// на смену исхода — агрегат студента; получатели — `ListStreamMentorsUc`;
// нет собеседника — пакет `dmg-ui`.

const MENTOR_TG = 1004; // «Алексей» — ментор потоков мира
const ANDREY_TG = 1003; // «Андрей» — учится в потоке 2 (запись `f0f0…`)
const MARINA_TG = 1007; // «Марина» — запись потока 2 (`f1f1…`), прошла модуль

const STREAM_ID = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1';
const STREAM_TITLE = 'JS Core — Поток 2';
const ANDREY_STUDENT = 'f0f0f0f0-f0f0-f0f0-f0f0-f0f0f0f0f0f0';
const MARINA_STUDENT = 'f1f1f1f1-f1f1-f1f1-f1f1-f1f1f1f1f1f1';

const LAST_MODULE = 'a1a1a1a1-b1b1-4b1b-8b1b-b1b1b1b1b1b1'; // последний модуль курса
/** Шаги модуля `FIRST_MODULE` в порядке выдачи: на последнем — программа пройдена. */
const PROGRAM_STEPS = [
  'd0d0d0d0-d0d0-d0d0-d0d0-d0d0d0d0d0d0',
  'd1d1d1d1-d1d1-d1d1-d1d1-d1d1d1d1d1d1',
  'd2d2d2d2-d2d2-d2d2-d2d2-d2d2d2d2d2d2',
  'd6d6d6d6-d6d6-d6d6-d6d6-d6d6d6d6d6d6',
  'd7d7d7d7-d7d7-d7d7-d7d7-d7d7d7d7d7d7',
] as const;

const QUIET_MS = 200;

const WHAT_NEXT = '🤔 Что дальше?';
const PROGRESS_LINK = '📊 Прогресс студента';
const CHANGED = 'изменён';
const WANTS_NEXT = '🎯 Хочу учиться дальше';
const WANTS_NEXT_DISABLED = '🚫 🎯 Хочу учиться дальше';
const WANTS_REPEAT = '🔁 Хочу повторить';
const UNDECIDED = '🤔 Пока не решил';
const TO_STREAM = 'К потоку';
const FINISHED = 'пора поставить итог';

const labelsOf = (line: BotChatLine): string[] =>
  line.keyboard.flat().map((button) => button.text);

/** Сообщения чата с кнопкой `label`. */
const withButton = (lines: readonly BotChatLine[], label: string) =>
  lines.filter((line) => labelsOf(line).includes(label));

/** Сообщения чата с текстом `text`. */
const withText = (lines: readonly BotChatLine[], text: string) =>
  lines.filter((line) => line.text.includes(text));

describe('программа пройдена — ментору (BotWorld)', () => {
  let world: BotWorld;

  beforeEach(async () => {
    world = await BotWorld.create('study-outcome-finished-e2e');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** Студент Андрей отмечает шаг `stepId` — от своего имени; результат вызывающему не нужен. */
  const completeStep = async (stepId: string) => {
    await startSession(world.app, {
      studentTelegramId: ANDREY_TG,
      streamId: STREAM_ID,
      studentId: ANDREY_STUDENT,
    });
    return world.app.apiApp.dispatch(
      StreamModuleDef,
      CompleteStepUcDef.command({
        studentId: ANDREY_STUDENT,
        streamId: STREAM_ID,
        stepId,
      }),
      await world.app.userByTelegramId(ANDREY_TG),
      testTrace(),
    );
  };

  /** Андрей проходит всю программу модуля шаг за шагом. */
  const finishProgram = async () => {
    for (const stepId of PROGRAM_STEPS) {
      expectOk(await completeStep(stepId));
    }
  };

  test('ссылка сообщения открывает прогресс студента, прошедшего программу', async () => {
    const mentor = world.person(MENTOR_TG);
    await finishProgram();
    await waitUntil(() => withText(mentor.lines(), FINISHED).length > 0);

    await mentor.press(PROGRESS_LINK);

    expect(mentor.last().text).toContain('Андрей');
    expect(mentor.last().text).toContain(STREAM_TITLE);
  });
});

describe('итог по модулю — студенту (BotWorld)', () => {
  let world: BotWorld;

  beforeEach(async () => {
    world = await BotWorld.create('study-outcome-e2e');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** Запись из мира возвращается в учёбу (иначе `completed` уже был бы) и ментор ставит итог. */
  const setOutcome = async (
    studentId: string,
    outcome: 'advanced' | 'not_advanced' | 'unfinished',
  ) => {
    await completeStudent(world.app, {
      callerTelegramId: MENTOR_TG,
      streamId: STREAM_ID,
      studentId,
      outcome,
    });
  };

  const reopen = (studentId: string) => makeStudentActive(world.app, studentId);

  /** Выбор «что дальше» записи Марины — глазами домена. */
  const nextOfMarina = async () => {
    const actor = await world.app.userByTelegramId(MARINA_TG);
    return expectOk(
      await world.app.apiApp.dispatch(
        StreamModuleDef,
        GetStudentInStreamUcDef.command({ streamId: STREAM_ID }),
        actor,
        testTrace(),
      ),
    ).student?.completionDetails?.nextPreference;
  };

  /** Активные желания Марины — цель-модуль. */
  const wishesOfMarina = async () => {
    const actor = await world.app.userByTelegramId(MARINA_TG);
    return expectOk(
      await world.app.apiApp.dispatch(
        WishModuleDef,
        ListUserWishesUcDef.command({}),
        actor,
        testTrace(),
      ),
    ).filter((wish) => ['expressed', 'confirmed'].includes(wish.status));
  };

  test('advanced: студенту ровно одно сообщение с кнопкой «Что дальше?»; по нажатию — три выбора и «К потоку»', async () => {
    const marina = world.person(MARINA_TG);
    await reopen(MARINA_STUDENT);

    await setOutcome(MARINA_STUDENT, 'advanced');
    await waitUntil(() => withButton(marina.lines(), WHAT_NEXT).length > 0);
    await Bun.sleep(QUIET_MS);

    const notices = withButton(marina.lines(), WHAT_NEXT);
    expect(notices).toHaveLength(1);
    expect(notices[0]?.text).toContain(STREAM_TITLE);
    expect(withText(marina.lines(), CHANGED)).toEqual([]);

    await marina.press(WHAT_NEXT);

    expect(marina.last().text).toContain('Что дальше?');
    expect(marina.last().text).toContain(STREAM_TITLE);
    expect(labelsOf(marina.last())).toEqual(
      expect.arrayContaining([WANTS_NEXT, WANTS_REPEAT, UNDECIDED, TO_STREAM]),
    );
    expect(labelsOf(marina.last())).not.toContain(WANTS_NEXT_DISABLED);
  });

  test('advanced на последнем модуле курса: «🎉 Курс пройден» с кнопкой «Что дальше?»', async () => {
    const marina = world.person(MARINA_TG);
    const mentor = await world.app.userByTelegramId(MENTOR_TG);
    const actor = await world.app.userByTelegramId(MARINA_TG);

    // Ментор открывает поток на последнем модуле, Марина (прошла первый) записывается, поток идёт.
    const stream = expectOk(
      await world.app.apiApp.dispatch(
        StreamModuleDef,
        CreateStreamUcDef.command({
          title: 'Алгоритмика — Финальный поток',
          description: 'Последний модуль программы',
          moduleId: LAST_MODULE,
          startDate: Date.UTC(2099, 0, 1, 14),
        }),
        mentor,
        testTrace(),
      ),
    );
    const enrollment = expectOk(
      await world.app.apiApp.dispatch(
        StreamModuleDef,
        EnrollStudentUcDef.command({ streamId: stream.streamId }),
        actor,
        testTrace(),
      ),
    );
    if (enrollment.outcome !== 'enrolled') {
      throw new Error(`enrollStudent: исход ${enrollment.outcome}`);
    }
    expectOk(
      await world.app.apiApp.dispatch(
        StreamModuleDef,
        ActivateStreamUcDef.command({ streamId: stream.streamId }),
        mentor,
        testTrace(),
      ),
    );

    await completeStudent(world.app, {
      callerTelegramId: MENTOR_TG,
      streamId: stream.streamId,
      studentId: enrollment.studentId,
      outcome: 'advanced',
    });
    await waitUntil(() => withButton(marina.lines(), WHAT_NEXT).length > 0);
    await Bun.sleep(QUIET_MS);

    const notices = withButton(marina.lines(), WHAT_NEXT);
    expect(notices).toHaveLength(1);
    expect(notices[0]?.text).toContain('Поздравляем');
  });

  test('смена исхода: студенту ещё одно сообщение «итог изменён» с новым исходом и кнопкой «Что дальше?»; прежнее «итог» не повторяется; экран по ссылке показывает актуальный исход', async () => {
    const marina = world.person(MARINA_TG);
    await reopen(MARINA_STUDENT);
    await setOutcome(MARINA_STUDENT, 'advanced');
    await waitUntil(() => withButton(marina.lines(), WHAT_NEXT).length > 0);
    await Bun.sleep(QUIET_MS);

    await setOutcome(MARINA_STUDENT, 'not_advanced');
    await waitUntil(() => withText(marina.lines(), CHANGED).length > 0);
    await Bun.sleep(QUIET_MS);

    const changed = withText(marina.lines(), CHANGED);
    expect(changed).toHaveLength(1);
    expect(changed[0]?.text).toContain(STREAM_TITLE);
    expect(labelsOf(changed[0] as BotChatLine)).toEqual([WHAT_NEXT]);
    const first = withButton(marina.lines(), WHAT_NEXT).filter(
      (line) => !line.text.includes(CHANGED),
    );
    expect(first).toHaveLength(1);
    // Новый исход — другой текст, а не повтор первого сообщения.
    expect(changed[0]?.text).not.toBe(first[0]?.text);

    await marina.press(WHAT_NEXT);

    expect(labelsOf(marina.last())).toContain(WANTS_NEXT_DISABLED);
    expect(labelsOf(marina.last())).not.toContain(WANTS_NEXT);
  });

  test('смена исхода сбрасывает выбор «дальше»: желание отменено, выбор — «не решил»', async () => {
    const marina = world.person(MARINA_TG);
    await reopen(MARINA_STUDENT);
    await setOutcome(MARINA_STUDENT, 'advanced');
    await waitUntil(() => withButton(marina.lines(), WHAT_NEXT).length > 0);
    await marina.press(WHAT_NEXT);
    await marina.press(WANTS_NEXT);
    await waitUntil(async () => (await wishesOfMarina()).length > 0);
    expect(await nextOfMarina()).toBe('wants_next');

    await setOutcome(MARINA_STUDENT, 'not_advanced');
    await waitUntil(async () => (await wishesOfMarina()).length === 0);
    await Bun.sleep(QUIET_MS);

    expect(await wishesOfMarina()).toEqual([]);
    expect(await nextOfMarina()).toBe('undecided');
  });
});
