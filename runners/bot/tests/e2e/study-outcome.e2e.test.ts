import {
  afterEach,
  beforeEach,
  describe,
  expect,
  setDefaultTimeout,
  test,
} from 'bun:test';
import {
  ActivateStreamUcDef,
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
import { OpenSchoolWorld } from '../helpers/open-school-world';
import type { SchoolWorld } from '../helpers/open-school-world.types';
import { completeStudent, makeStudentActive } from '../helpers/student-fate';

// Итог модуля на боевой сборке бота:
// - Д (`studyOutcome`): ментор поставил итог advanced → студенту одно
//   сообщение → «🤔 Что дальше?» — три выбора и «К потоку»;
// - С (проводка нумератора и уроков): поток на последнем модуле курса —
//   «Курс пройден»;
// - Д (`studyOutcomeChanged`): смена исхода → «итог изменён» → экран читает
//   актуальный исход;
// - Н (ребро stream → wish): смена исхода сбрасывает выбор «дальше» —
//   желание отменено.
// «Ничего лишнего не придёт» — по покою мира `world.settled()`. Граница: тексты —
// снимки; исходы not_advanced/unfinished и доступность выбора — код
// уведомления и экрана `frontend/streams`; одно событие на смену исхода —
// агрегат студента; нет собеседника — пакет `dmg-ui`. Конец программы —
// задача ментору «Пора поставить итог» (`outcome-reviews.e2e.test.ts`, Е-1).

// Мир бота пишет файлы на каждый шаг: на занятом диске 5 с мало.
setDefaultTimeout(60_000);

const MENTOR_TG = 1004; // «Алексей» — ментор потоков мира
const MARINA_TG = 1007; // «Марина» — запись потока 2 (`f1f1…`), прошла модуль

const STREAM_ID = 'e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1';
const STREAM_TITLE = 'JS Core — Поток 2';
const MARINA_STUDENT = 'f1f1f1f1-f1f1-f1f1-f1f1-f1f1f1f1f1f1';

const LAST_MODULE = 'a1a1a1a1-b1b1-4b1b-8b1b-b1b1b1b1b1b1'; // последний модуль курса

const WHAT_NEXT = '🤔 Что дальше?';
const CHANGED = 'изменён';
const WANTS_NEXT = '🎯 Хочу учиться дальше';
const WANTS_NEXT_DISABLED = '🚫 🎯 Хочу учиться дальше';
const WANTS_REPEAT = '🔁 Хочу повторить';
const UNDECIDED = '🤔 Пока не решил';
const TO_STREAM = 'К потоку';

const labelsOf = (line: BotChatLine): string[] =>
  line.keyboard.flat().map((button) => button.text);

/** Сообщения чата с кнопкой `label`. */
const withButton = (lines: readonly BotChatLine[], label: string) =>
  lines.filter((line) => labelsOf(line).includes(label));

/** Сообщения чата с текстом `text`. */
const withText = (lines: readonly BotChatLine[], text: string) =>
  lines.filter((line) => line.text.includes(text));

describe('итог по модулю — студенту (мир бота)', () => {
  let world: SchoolWorld;

  beforeEach(async () => {
    world = await OpenSchoolWorld.create('study-outcome-e2e');
  });

  afterEach(async () => {
    await world.cleanup();
  });

  /** Запись из мира возвращается в учёбу (иначе `completed` уже был бы) и ментор ставит итог. */
  const setOutcome = async (
    studentId: string,
    outcome: 'advanced' | 'not_advanced' | 'unfinished',
  ) => {
    await completeStudent(world.core.app, {
      callerTelegramId: MENTOR_TG,
      streamId: STREAM_ID,
      studentId,
      outcome,
    });
  };

  const reopen = (studentId: string) =>
    makeStudentActive(world.core.app, studentId);

  /** Выбор «что дальше» записи Марины — глазами домена. */
  const nextOfMarina = async () => {
    const actor = await world.core.app.userByTelegramId(MARINA_TG);
    return expectOk(
      await world.core.app.apiApp.dispatch(
        StreamModuleDef,
        GetStudentInStreamUcDef.command({ streamId: STREAM_ID }),
        actor,
        testTrace(),
      ),
    ).student?.completionDetails?.nextPreference;
  };

  /** Активные желания Марины — цель-модуль. */
  const wishesOfMarina = async () => {
    const actor = await world.core.app.userByTelegramId(MARINA_TG);
    return expectOk(
      await world.core.app.apiApp.dispatch(
        WishModuleDef,
        ListUserWishesUcDef.command({}),
        actor,
        testTrace(),
      ),
    ).filter((wish) => ['expressed', 'confirmed'].includes(wish.status));
  };

  test('advanced: студенту ровно одно сообщение с кнопкой «Что дальше?»; по нажатию — три выбора и «К потоку»', async () => {
    const marina = world.person('marina');
    await reopen(MARINA_STUDENT);

    await setOutcome(MARINA_STUDENT, 'advanced');
    await world.settled();
    expect(withButton(marina.lines(), WHAT_NEXT).length).toBeGreaterThan(0);

    const notices = withButton(marina.lines(), WHAT_NEXT);
    expect(notices).toHaveLength(1);
    expect(notices[0]?.text).toContain(STREAM_TITLE);
    expect(withText(marina.lines(), CHANGED)).toEqual([]);

    // После итога пришло и «Новая задача» об отзывах: кнопка — на сообщении выше.
    await marina.pressIn(STREAM_TITLE, WHAT_NEXT);

    expect(marina.last().text).toContain('Что дальше?');
    expect(marina.last().text).toContain(STREAM_TITLE);
    expect(labelsOf(marina.last())).toEqual(
      expect.arrayContaining([WANTS_NEXT, WANTS_REPEAT, UNDECIDED, TO_STREAM]),
    );
    expect(labelsOf(marina.last())).not.toContain(WANTS_NEXT_DISABLED);
  });

  test('advanced на последнем модуле курса: «🎉 Курс пройден» с кнопкой «Что дальше?»', async () => {
    const marina = world.person('marina');
    const mentor = await world.core.app.userByTelegramId(MENTOR_TG);
    const actor = await world.core.app.userByTelegramId(MARINA_TG);

    // Ментор открывает поток на последнем модуле, Марина (прошла первый) записывается, поток идёт.
    const stream = expectOk(
      await world.core.app.apiApp.dispatch(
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
      await world.core.app.apiApp.dispatch(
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
      await world.core.app.apiApp.dispatch(
        StreamModuleDef,
        ActivateStreamUcDef.command({ streamId: stream.streamId }),
        mentor,
        testTrace(),
      ),
    );

    await completeStudent(world.core.app, {
      callerTelegramId: MENTOR_TG,
      streamId: stream.streamId,
      studentId: enrollment.studentId,
      outcome: 'advanced',
    });
    await world.settled();
    expect(withButton(marina.lines(), WHAT_NEXT).length).toBeGreaterThan(0);

    const notices = withButton(marina.lines(), WHAT_NEXT);
    expect(notices).toHaveLength(1);
    expect(notices[0]?.text).toContain('Поздравляем');
  });

  test('смена исхода: студенту ещё одно сообщение «итог изменён» с новым исходом и кнопкой «Что дальше?»; прежнее «итог» не повторяется; экран по ссылке показывает актуальный исход', async () => {
    const marina = world.person('marina');
    await reopen(MARINA_STUDENT);
    await setOutcome(MARINA_STUDENT, 'advanced');
    await world.settled();
    expect(withButton(marina.lines(), WHAT_NEXT).length).toBeGreaterThan(0);

    await setOutcome(MARINA_STUDENT, 'not_advanced');
    await world.settled();
    expect(withText(marina.lines(), CHANGED).length).toBeGreaterThan(0);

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
    const marina = world.person('marina');
    await reopen(MARINA_STUDENT);
    await setOutcome(MARINA_STUDENT, 'advanced');
    await world.settled();
    expect(withButton(marina.lines(), WHAT_NEXT).length).toBeGreaterThan(0);
    await marina.pressIn(STREAM_TITLE, WHAT_NEXT);
    await marina.press(WANTS_NEXT);
    await world.settled();
    expect((await wishesOfMarina()).length).toBeGreaterThan(0);
    expect(await nextOfMarina()).toBe('wants_next');

    await setOutcome(MARINA_STUDENT, 'not_advanced');
    await world.settled();

    expect(await wishesOfMarina()).toEqual([]);
    expect(await nextOfMarina()).toBe('undecided');
  });
});
