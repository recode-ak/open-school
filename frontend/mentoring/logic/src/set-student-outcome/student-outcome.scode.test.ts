import { describe, expect, test } from 'bun:test';
import {
  type ModuleOutcome,
  StudentErrors,
  type StudentStatus,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { StudentOutcomeScreenDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  GUEST,
  MENTOR,
  MentoringWorld,
  managedStream,
  refuse,
  STUDENT_NAME,
  STUDENT_RECORD,
  STUDENT_USER,
  streamId,
  streamOf,
  subjectContext,
} from '../mentoring-world.test-kit';

// Код экрана «Итог»: адрес — поток и запись студента. Права — только из ответа
// `getStream` (`canManage`), положение записи — из признаков `StudentView`
// (D-72, DOM-18); экран ничего не считает за домен. Нет прав — итоги скрыты,
// остаётся возврат к студенту. Зачислен — итоги отключены с причиной из
// ошибки; выбыл — итоги скрыты. Учёбу ментор не заканчивает (D-OS-23):
// действия «снять» нет. Три итога — один комплект и для постановки, и для смены. После
// успеха — карточка следующего студента, если адрес его называет (итоги
// подряд), иначе выход сторис с заметкой: `set` — итог поставлен впервые,
// `changed` — сменён (Э-1, Т3 Ф6); «К студенту» — всегда на текущем; отказы домена,
// о которых кнопка не знала заранее, перехвачены: тот же адрес перечитан, и
// экран показывает новое положение записи. Пришли из карточки «по человеку»
// (`userId` в адресе) — возврат в неё, а не в поток. Подтверждение объявлено в Def, но
// в снимок состояния не попадает — его держит этот тест; «скрытое не
// исполняется» — рантайм (`screen-instance.test.ts` dmg-ui).

const trace = requestTrace('r-act');
const STREAM = streamId(1);

type Outcome = ModuleOutcome;

/** Три итога: действие экрана, итог домена, подпись по словарю модуля. */
const OUTCOMES = [
  ['advanced', 'advanced', '✅ Пройден'],
  ['notAdvanced', 'not_advanced', '🟡 Пройден, но не освоен'],
  ['unfinished', 'unfinished', '❌ Не пройден'],
] as const;

const SET_ACTIONS = OUTCOMES.map(([action]) => action);

/** Данные экрана в форме, которую фиксируют тесты (поля, не описанные тестом, не проверяются). */
type Data = {
  streamTitle: string;
  studentName?: string;
  state: string;
  left?: string;
  current?: Outcome;
};

/** Мир: поток 1 с правами `canManage`, студент в состоянии `status`, имя из профиля. */
const worldOf = (status: StudentStatus = 'active', canManage = true) =>
  new MentoringWorld()
    .withStream(canManage ? managedStream(1) : streamOf(1))
    .withStudent({ status })
    .withPerson(STUDENT_USER, STUDENT_NAME);

const NEXT_RECORD = '00000000-0000-4000-8000-0000000e0002';

const open = (
  kit: RuntimeKit,
  subject: string = MENTOR,
  nextStudentId?: string,
) =>
  kit.runtime.open(
    StudentOutcomeScreenDef.at({
      streamId: STREAM,
      studentId: STUDENT_RECORD,
      ...(nextStudentId === undefined ? {} : { nextStudentId }),
    }),
    RuntimeKit.options(subjectContext(subject)),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const dataOf = (screen: Opened) => screen.view().data as Data;

const actionNames = (screen: Opened) =>
  screen.view().actions.map((action) => action.name);

const actionOf = (screen: Opened, name: string) =>
  screen.view().actions.find((action) => action.name === name);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

const act = (screen: Opened, action: string, confirmed?: true) =>
  screen.act({
    action,
    ...(confirmed === undefined ? {} : { confirmed }),
    revision: 1,
    trace,
  });

/** «⬅️ К студенту» без человека в адресе — карточка студентов на том же студенте. */
const TO_STUDENTS = movedTo('studentCard', {
  streamId: STREAM,
  studentId: STUDENT_RECORD,
});

/** Следующий студент назван в адресе: после успеха ментор идёт к нему, итоги ставят подряд. */
const TO_NEXT = movedTo('studentCard', {
  streamId: STREAM,
  studentId: NEXT_RECORD,
});

describe('итог — данные', () => {
  test('поток, имя студента и итога ещё нет: название из getStream, имя из профиля, «Сейчас» нет', async () => {
    const kit = worldOf('active').kit();

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect(dataOf(screen)).toMatchObject({
      streamTitle: 'Поток 1',
      studentName: STUDENT_NAME,
    });
    expect('current' in dataOf(screen)).toBe(false);
    expect(callsOf(kit, 'getStream').map((call) => call.input)).toEqual([
      { streamId: STREAM },
    ]);
    expect(
      callsOf(kit, 'getStudentProgress').map((call) => call.input),
    ).toEqual([{ studentId: STUDENT_RECORD }]);
  });

  test.each(OUTCOMES)(
    'итог уже поставлен (%s): он же в данных как текущий',
    async (_, outcome) => {
      const screen = await open(worldOf(outcome).kit());

      expect(dataOf(screen).current).toBe(outcome);
    },
  );

  test('выбыл — итога в данных нет', async () => {
    const screen = await open(worldOf('abandoned').kit());

    expect('current' in dataOf(screen)).toBe(false);
  });

  test('И-2. перестал учиться (признак stopped_studying) — в данных left: stopped', async () => {
    const world = new MentoringWorld()
      .withStream(managedStream(1))
      .withStudent({ status: 'abandoned', signs: ['stopped_studying'] })
      .withPerson(STUDENT_USER, STUDENT_NAME);

    const screen = await open(world.kit());

    expect(dataOf(screen)).toMatchObject({ state: 'left', left: 'stopped' });
  });

  test('профиля студента нет — имени в данных нет, экран открыт', async () => {
    const world = new MentoringWorld()
      .withStream(managedStream(1))
      .withStudent({ status: 'active' });

    const screen = await open(world.kit());

    expect(screen.view().status).toBe('ready');
    expect('studentName' in dataOf(screen)).toBe(false);
  });

  test('отказ getUsersByIds — имени нет, экран открыт', async () => {
    const kit = worldOf().kit();
    kit.ucs.answer(
      GetUsersByIdsUcDef,
      refuse(
        CoreErrors.ACCESS_DENIED.make({ rule: 'allowAll', denyMessage: 'Нет' }),
      ),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect('studentName' in dataOf(screen)).toBe(false);
  });
});

describe('итог — запись чужого потока', () => {
  test('запись другого потока, чем в адресе: «студент не найден», права адресного потока на неё не распространяются', async () => {
    const world = new MentoringWorld()
      .withStream(managedStream(1))
      .withStream(streamOf(2))
      .withStudent({ status: 'active', n: 2 })
      .withPerson(STUDENT_USER, STUDENT_NAME);
    const kit = world.kit();

    const screen = await open(kit);

    expect(screen.view()).toMatchObject({
      status: 'refused',
      refusal: { code: StudentErrors.NOT_FOUND.code },
    });
    expect(callsOf(kit, 'getStream')).toEqual([]);
    expect(callsOf(kit, 'getUsersByIds')).toEqual([]);
  });
});

describe('итог — кто видит действия', () => {
  test('есть право управлять потоком: три итога и возврат к студенту', async () => {
    const screen = await open(worldOf().kit());

    expect([...actionNames(screen)].sort()).toEqual(
      [...SET_ACTIONS, 'toStudent'].sort(),
    );
    for (const name of SET_ACTIONS) {
      expect(actionOf(screen, name)?.availability).toEqual({
        kind: 'available',
      });
    }
  });

  test('права управления нет (`canManage` потока false): итоги скрыты, остаётся «К студенту»', async () => {
    const screen = await open(worldOf('active', false).kit(), GUEST);

    expect(actionNames(screen)).toEqual(['toStudent']);
    expect(dataOf(screen).studentName).toBe(STUDENT_NAME);
  });
});

describe('итог — доступность по положению записи', () => {
  const NOT_COMPLETABLE = StudentErrors.NOT_COMPLETABLE.label;

  const disabled = (text: string) => ({ kind: 'disabled' as const, text });
  const available = { kind: 'available' as const };

  test('зачислен и ещё не начал: итоги отключены с причиной «нельзя завершить»', async () => {
    const screen = await open(worldOf('enrolled').kit());

    for (const name of SET_ACTIONS) {
      expect(actionOf(screen, name)?.availability).toEqual(
        disabled(NOT_COMPLETABLE),
      );
    }
  });

  test('выбыл: итоги скрыты, остаётся «К студенту»', async () => {
    const screen = await open(worldOf('abandoned').kit());

    expect(actionNames(screen)).toEqual(['toStudent']);
  });

  test.each(['enrolled', 'active', 'advanced'] as const)(
    'И-1. %s — действия только итоги и «К студенту», «снять» нет',
    async (status) => {
      const screen = await open(worldOf(status).kit());

      expect([...actionNames(screen)].sort()).toEqual(
        [...SET_ACTIONS, 'toStudent'].sort(),
      );
    },
  );

  test('итог уже есть: три итога доступны, и текущий тоже — повтор штатный', async () => {
    const screen = await open(worldOf('advanced').kit());

    for (const name of SET_ACTIONS) {
      expect(actionOf(screen, name)?.availability).toEqual(available);
    }
  });
});

describe('итог — подтверждение', () => {
  test.each([...SET_ACTIONS])(
    '%s: сначала подтверждение, команды нет',
    async (action) => {
      const kit = worldOf('active').kit();
      const screen = await open(kit);

      const asked = await act(screen, action);

      expect(asked).toMatchObject({ kind: 'confirm' });
      expect(callsOf(kit, 'completeStudent')).toEqual([]);
    },
  );
});

/** Слова итога в заметке после итога. */
const WORDS_OF: Readonly<Record<Outcome, string>> = {
  advanced: 'пройден',
  not_advanced: 'пройден, но не освоен',
  unfinished: 'не пройден',
};

describe('итог — постановка итога', () => {
  test.each(OUTCOMES)(
    'Э-1. %s с подтверждением впервые: completeStudent с потоком, записью и итогом %s, выход set с именем и словами итога',
    async (action, outcome) => {
      const kit = worldOf('active').kit();
      const screen = await open(kit);

      const done = await act(screen, action, true);

      expect(callsOf(kit, 'completeStudent').map((call) => call.input)).toEqual(
        [{ streamId: STREAM, studentId: STUDENT_RECORD, outcome }],
      );
      expect(done).toEqual({
        kind: 'exited',
        exit: 'set',
        data: { name: STUDENT_NAME, words: WORDS_OF[outcome] },
      });
    },
  );

  test('Э-1. итог уже поставлен — смена: выход changed со словами нового итога', async () => {
    const kit = worldOf('advanced').kit();
    const screen = await open(kit);

    const done = await act(screen, 'unfinished', true);

    expect(done).toEqual({
      kind: 'exited',
      exit: 'changed',
      data: { name: STUDENT_NAME, words: 'не пройден' },
    });
  });

  test('Э-1. профиля студента нет — в заметке «Студент»', async () => {
    const kit = new MentoringWorld()
      .withStream(managedStream(1))
      .withStudent({ status: 'active' })
      .kit();
    const screen = await open(kit);

    const done = await act(screen, 'advanced', true);

    expect(done).toEqual({
      kind: 'exited',
      exit: 'set',
      data: { name: 'Студент', words: 'пройден' },
    });
  });
});

describe('итог — отказы домена', () => {
  test('NOT_COMPLETABLE: адрес перечитан, запись теперь закрыта — итоги скрыты', async () => {
    const kit = worldOf('active')
      .withCompleteRefusal(StudentErrors.NOT_COMPLETABLE.make())
      .kit();
    const screen = await open(kit);

    const outcome = await act(screen, 'advanced', true);

    expect(outcome).toEqual({ kind: 'stayed', revision: 2 });
    expect(callsOf(kit, 'getStudentProgress')).toHaveLength(2);
    expect(actionNames(screen)).toEqual(['toStudent']);
  });

  test('NOT_COMPLETABLE при названном следующем студенте: перечитан тот же адрес вместе с nextStudentId — экран остаётся, а не уходит на карточку', async () => {
    const kit = worldOf('active')
      .withCompleteRefusal(StudentErrors.NOT_COMPLETABLE.make())
      .kit();
    const screen = await open(kit, MENTOR, NEXT_RECORD);

    const outcome = await act(screen, 'advanced', true);

    expect(outcome).toEqual({ kind: 'stayed', revision: 2 });
  });

  test('отказ политики (ACCESS_DENIED) не перехвачен: исход отказа, перехода и перечитывания нет — «скрыто» политику не заменяет', async () => {
    const kit = worldOf('active')
      .withCompleteRefusal(
        CoreErrors.ACCESS_DENIED.make({
          rule: 'canComplete',
          denyMessage: 'Только ментор потока',
        }),
      )
      .kit();
    const screen = await open(kit);

    const outcome = await act(screen, 'advanced', true);

    expect(outcome).toMatchObject({
      kind: 'refused',
      refusal: { code: 'ACCESS_DENIED', caught: false },
    });
    expect(callsOf(kit, 'getStudentProgress')).toHaveLength(1);
  });
});

describe('итог — вход возврата «по человеку»', () => {
  /** Пришли из карточки «по человеку»: человек в адресе. */
  const openFromPerson = (kit: RuntimeKit) =>
    kit.runtime.open(
      StudentOutcomeScreenDef.at({
        streamId: STREAM,
        studentId: STUDENT_RECORD,
        userId: STUDENT_USER,
      }),
      RuntimeKit.options(subjectContext(MENTOR)),
    );

  /** Карточка человека на той же записи. */
  const TO_PERSON = movedTo('studentCard', {
    userId: STUDENT_USER,
    studentId: STUDENT_RECORD,
  });

  test('«⬅️ К студенту» — карточка человека на той же записи, не карточка потока', async () => {
    const screen = await openFromPerson(worldOf('active').kit());

    expect(await act(screen, 'toStudent')).toEqual(TO_PERSON);
  });

  test('Э-1. итог без следующего студента: после успеха — выход set, не карточка человека', async () => {
    const screen = await openFromPerson(worldOf('active').kit());

    expect(await act(screen, 'advanced', true)).toEqual({
      kind: 'exited',
      exit: 'set',
      data: { name: STUDENT_NAME, words: 'пройден' },
    });
  });

  test('отказ домена: перечитан тот же адрес с человеком — «К студенту» по-прежнему в его карточку', async () => {
    const kit = worldOf('active')
      .withCompleteRefusal(StudentErrors.NOT_COMPLETABLE.make())
      .kit();
    const screen = await openFromPerson(kit);

    expect(await act(screen, 'advanced', true)).toEqual({
      kind: 'stayed',
      revision: 2,
    });
    expect(screen.view().address.params).toMatchObject({
      userId: STUDENT_USER,
    });
  });
});

describe('итог — переход после успеха к следующему студенту', () => {
  test('после успеха итога при nextStudentId в адресе — карточка следующего студента', async () => {
    const screen = await open(worldOf('active').kit(), MENTOR, NEXT_RECORD);

    const done = await act(screen, 'advanced', true);

    expect(done).toEqual(TO_NEXT);
  });

  test('«⬅️ К студенту» остаётся на текущем, даже если следующий назван: ментор передумал', async () => {
    const screen = await open(worldOf('active').kit(), MENTOR, NEXT_RECORD);

    const outcome = await act(screen, 'toStudent');

    expect(outcome).toEqual(TO_STUDENTS);
  });
});
