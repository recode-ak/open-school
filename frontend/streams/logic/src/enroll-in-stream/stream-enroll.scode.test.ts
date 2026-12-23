import { describe, expect, test } from 'bun:test';
import {
  ENROLLMENT_ATTEMPTS_LIMIT,
  GetStudentInStreamUcDef,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import {
  GetTelegramNicksUcDef,
  GetUsersByIdsUcDef,
} from '@o-scl/domain/user/contract';
import { ProfilePerson } from '@o-scl/fe-app';
import { movedTo } from '@o-scl/fe-app/testing';
import { STREAM_ENROLL_TEXTS, StreamEnrollScreenDef } from '@o-scl/ui';
import { CoreErrors } from 'dmg-core';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { EnrollWorld } from '../streams-enroll-world.test-kit';
import { COMMUNITY_URL } from '../streams-test-set.test-kit';
import {
  LOCKED_UNTIL,
  MENTOR,
  MENTOR_NAME,
  refuse,
  streamId,
  streamOf,
  subjectContext,
  VIEWER,
} from '../streams-world.test-kit';

// Код экрана записи на поток: данные — из `getStream`, `getStudentInStream`
// (запись человека в этом потоке) и `getEnrollmentAttempts`, ментор — из
// `getUsersByIds`, его ник — из `getTelegramNicks`; живая запись в
// другом потоке на экран не влияет, правила записи и счёт попыток экран
// не пересчитывает (D-72). Поток идёт — вход заявкой (`acceptsEntry`, нет
// `isEnrolling`): слово спрашивается как в наборе, исход `requested` ведёт на
// «Заявка отправлена». Недоступность — текст отказа правила домена. Слово набирают сообщением (поле `enterKey`), без слова — `join`.
// Счёт неверных слов ведёт домен: неверное слово — не отказ, а исход
// `wrong_key` — экран остаётся и перечитывает остаток; блокировка приходит
// данными (`lockedUntil`), отключает ввод и держится 15 минут, а в гонке —
// отказ `TOO_MANY_ATTEMPTS` на поле `enrollmentKey`. Счёт и его ветки — домен
// (`enrollment-attempt.ar.test.ts`, `enroll-student.uc.test.ts`), фейк мира
// ведёт простой счёт: экран только перечитывает. В данные экран кладёт признак
// `failedInSeries` — «уже ошибался в серии» (`attemptsLeft` меньше предела и
// блокировки нет): вид только печатает, предела у него нет. Экран слово
// не чистит и не сравнивает. Слово не должно попасть ни в адрес перехода, ни в
// снимок экземпляра: снимок идёт в `data/conversations`. Тексты состояний
// («Осталось попыток») — `stream-enroll.view.test.ts`.

/** Ментор так, как его собирает код: поля показа профиля и адрес сообщества. */
const mentorData = (world: EnrollWorld) => ({
  person: ProfilePerson.of(world.mentorView()),
  communityUrl: COMMUNITY_URL,
});

const trace = requestTrace('r-act');
const STREAM = streamId(1);
const KEY = 'secret123';
const WRONG = 'wrong-word-77';

/** Поток без слова: запись одной кнопкой. */
const plain = () => new EnrollWorld().withStream(streamOf(1));

/** Поток со словом `secret123`. */
const keyed = () => new EnrollWorld().withKeyedStream(1, KEY);

const open = (kit: RuntimeKit, subject = VIEWER, id = STREAM) =>
  kit.runtime.open(
    StreamEnrollScreenDef.at({ streamId: id }),
    RuntimeKit.options(subjectContext(subject)),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const actionNames = (screen: Opened) =>
  screen.view().actions.map((action) => action.name);

const actionOf = (screen: Opened, name: string) =>
  screen.view().actions.find((action) => action.name === name);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

const enterKey = (screen: Opened, key: string) =>
  screen.act({
    action: 'enterKey',
    input: { enrollmentKey: key },
    revision: 1,
    trace,
  });

describe('запись на поток — данные', () => {
  test('поток без слова, попыток не было — признаки из ответов чтений, предел попыток, в серии не ошибался, блокировки нет', async () => {
    const kit = plain().kit();

    const screen = await open(kit);

    expect(screen.view().data).toStrictEqual({
      title: 'Поток 1',
      requiresEnrollmentKey: false,
      isEnrolling: true,
      acceptsEntry: true,
      entryByRequest: false,
      mentor: mentorData(plain()),
      enrolledHere: false,
      canApply: true,
      attemptsLeft: ENROLLMENT_ATTEMPTS_LIMIT,
      failedInSeries: false,
    });
    expect(callsOf(kit, 'getStream').map((call) => call.input)).toEqual([
      { streamId: STREAM },
    ]);
    expect(
      callsOf(kit, 'getEnrollmentAttempts').map((call) => call.input),
    ).toEqual([{ streamId: STREAM }]);
  });

  test('чтения состояния: запись потока — getStudentInStream по потоку', async () => {
    const kit = plain().kit();

    await open(kit);

    expect(
      callsOf(kit, 'getStudentInStream').map((call) => call.input),
    ).toEqual([{ streamId: STREAM }]);
  });

  test('поток со словом, в серии уже ошибался (осталось меньше предела) — остаток из чтения и failedInSeries', async () => {
    const attemptsLeft = ENROLLMENT_ATTEMPTS_LIMIT - 1;
    const world = keyed().withAttempts(1, { attemptsLeft });

    const screen = await open(world.kit());

    expect(screen.view().data).toStrictEqual({
      title: 'Поток 1',
      requiresEnrollmentKey: true,
      isEnrolling: true,
      acceptsEntry: true,
      entryByRequest: false,
      mentor: mentorData(plain()),
      enrolledHere: false,
      canApply: true,
      attemptsLeft,
      failedInSeries: true,
    });
  });

  test('блокировка — attemptsLeft 0 и lockedUntil из чтения; failedInSeries false (блокировка — своё состояние)', async () => {
    const world = keyed().withAttempts(1, {
      attemptsLeft: 0,
      lockedUntil: LOCKED_UNTIL,
    });

    const screen = await open(world.kit());

    expect(screen.view().data).toStrictEqual({
      title: 'Поток 1',
      requiresEnrollmentKey: true,
      isEnrolling: true,
      acceptsEntry: true,
      entryByRequest: false,
      mentor: mentorData(plain()),
      enrolledHere: false,
      canApply: true,
      attemptsLeft: 0,
      failedInSeries: false,
      lockedUntil: LOCKED_UNTIL,
    });
  });

  test('поток идёт — вход открыт заявкой: acceptsEntry true, isEnrolling false, entryByRequest true', async () => {
    const world = new EnrollWorld().withStream(
      streamOf(1, { status: 'active', isEnrolling: false }),
    );

    const screen = await open(world.kit());

    expect(screen.view().data).toMatchObject({
      isEnrolling: false,
      acceptsEntry: true,
      entryByRequest: true,
    });
  });

  test('поток завершён — вход закрыт: acceptsEntry false из ответа потока, заявкой тоже нельзя', async () => {
    const world = new EnrollWorld().withStream(
      streamOf(1, { status: 'completed', isEnrolling: false }),
    );

    const screen = await open(world.kit());

    expect(screen.view().data).toMatchObject({
      isEnrolling: false,
      acceptsEntry: false,
      entryByRequest: false,
    });
  });

  test('запись потока завершена (advanced), поток в наборе — категория completed в данных, enrolledHere false, подать нельзя, причины отказа нет', async () => {
    const world = plain().withRecord(STREAM, 'advanced');

    const screen = await open(world.kit());

    expect(screen.view().data).toMatchObject({
      ownCategory: 'completed',
      enrolledHere: false,
      canApply: false,
    });
    expect('declineReason' in (screen.view().data as object)).toBe(false);
  });

  test('отклонённая заявка — категория declined и причина отказа в данных', async () => {
    const world = plain().withDeclinedRecord(STREAM, 'Нет мест в группе');

    const screen = await open(world.kit());

    expect(screen.view().data).toMatchObject({
      ownCategory: 'declined',
      declineReason: 'Нет мест в группе',
      enrolledHere: false,
    });
  });

  describe('причина «записаться нельзя» — blockReason в данных (тот же текст, что у кнопки)', () => {
    const blockReasonOf = async (world: EnrollWorld) =>
      ((await open(world.kit())).view().data as { blockReason?: string })
        .blockReason;

    test('выбыл из этого потока, поток идёт — LEFT_THIS_STREAM', async () => {
      const world = new EnrollWorld()
        .withStream(streamOf(1, { status: 'active', isEnrolling: false }))
        .withRecord(STREAM, 'abandoned');

      expect(await blockReasonOf(world)).toBe(
        StudentErrors.LEFT_THIS_STREAM.label,
      );
    });

    test('выбыл из этого потока, поток в наборе — причины нет: записывается снова (SC-9)', async () => {
      expect(
        await blockReasonOf(plain().withRecord(STREAM, 'abandoned')),
      ).toBeUndefined();
    });

    test('завершил этот поток (advanced) — FINISHED_THIS_STREAM', async () => {
      expect(await blockReasonOf(plain().withRecord(STREAM, 'advanced'))).toBe(
        StudentErrors.FINISHED_THIS_STREAM.label,
      );
    });

    test('набор закрыт (поток completed) — ENROLLMENT_CLOSED', async () => {
      const world = new EnrollWorld().withStream(
        streamOf(1, { status: 'completed', isEnrolling: false }),
      );

      expect(await blockReasonOf(world)).toBe(
        StudentErrors.ENROLLMENT_CLOSED.label,
      );
    });

    test.each([
      ['записи нет, вход открыт', () => plain()],
      ['заявка ждёт решения', () => plain().withRecord(STREAM, 'requested')],
      [
        'заявка отклонена',
        () => plain().withDeclinedRecord(STREAM, 'Нет мест в группе'),
      ],
      ['записан в этом потоке', () => plain().withRecord(STREAM, 'active')],
    ])('поля нет: %s', async (_, world) => {
      const screen = await open(world().kit());

      expect('blockReason' in (screen.view().data as object)).toBe(false);
    });
  });

  test('запись потока active — enrolledHere true, категория in_progress: состояние берётся из записи потока', async () => {
    const kit = plain().withRecord(STREAM, 'active').kit();

    const screen = await open(kit);

    expect(screen.view().data).toMatchObject({
      enrolledHere: true,
      ownCategory: 'in_progress',
    });
  });

  test('отказ чтения своей записи в потоке — как «записи нет»: экран открыт, записи потока в данных нет', async () => {
    const kit = plain().kit();
    kit.ucs.answer(
      GetStudentInStreamUcDef,
      refuse(
        CoreErrors.ACCESS_DENIED.make({ rule: 'allowAll', denyMessage: 'Нет' }),
      ),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect('ownCategory' in (screen.view().data as object)).toBe(false);
    expect(actionNames(screen)).toEqual(['join', 'community', 'toStream']);
  });
});

describe('запись на поток — действия и доступность', () => {
  test('поток без слова: «Записаться», «Группа сообщества» (ментор без ника) и «К потоку»; поля слова нет', async () => {
    const screen = await open(plain().kit());

    expect(actionNames(screen)).toEqual(['join', 'community', 'toStream']);
    expect(actionOf(screen, 'join')?.availability).toEqual({
      kind: 'available',
    });
  });

  test('поток со словом: поле слова основное, «Группа сообщества» (ментор без ника) и «К потоку»; «Записаться» без слова скрыта', async () => {
    const screen = await open(keyed().kit());

    expect(actionNames(screen)).toEqual(['enterKey', 'community', 'toStream']);
    expect(actionOf(screen, 'enterKey')?.availability).toEqual({
      kind: 'available',
    });
  });

  test('блокировка — слово отключено с причиной «закрыта на 15 минут», «К потоку» доступна; время экран не форматирует', async () => {
    const world = keyed().withAttempts(1, {
      attemptsLeft: 0,
      lockedUntil: LOCKED_UNTIL,
    });

    const screen = await open(world.kit());

    expect(actionOf(screen, 'enterKey')?.availability).toEqual({
      kind: 'disabled',
      text: STREAM_ENROLL_TEXTS.lockedReason,
    });
    expect(actionOf(screen, 'toStream')?.availability).toEqual({
      kind: 'available',
    });
  });

  test('поток идёт: слово и «Записаться» доступны (вход заявкой)', async () => {
    const running = { status: 'active', isEnrolling: false } as const;
    const withKey = new EnrollWorld().withKeyedStream(1, KEY, running);
    const without = new EnrollWorld().withStream(streamOf(1, running));

    const keyScreen = await open(withKey.kit());
    const joinScreen = await open(without.kit());

    expect(actionOf(keyScreen, 'enterKey')?.availability).toEqual({
      kind: 'available',
    });
    expect(actionOf(joinScreen, 'join')?.availability).toEqual({
      kind: 'available',
    });
  });

  test('поток завершён (acceptsEntry false): действие записи отключено текстом отказа домена ENROLLMENT_CLOSED (со словом и без)', async () => {
    const closed = { status: 'completed', isEnrolling: false } as const;
    const withKey = new EnrollWorld().withKeyedStream(1, KEY, closed);
    const without = new EnrollWorld().withStream(streamOf(1, closed));

    const keyScreen = await open(withKey.kit());
    const joinScreen = await open(without.kit());

    expect(actionOf(keyScreen, 'enterKey')?.availability).toEqual({
      kind: 'disabled',
      text: StudentErrors.ENROLLMENT_CLOSED.label,
    });
    expect(actionOf(joinScreen, 'join')?.availability).toEqual({
      kind: 'disabled',
      text: StudentErrors.ENROLLMENT_CLOSED.label,
    });
  });

  test('живая запись в другом потоке не мешает: слово и «Записаться» доступны (со словом и без)', async () => {
    const live = (world: EnrollWorld) =>
      world.withStream(streamOf(2)).withActive(VIEWER, streamId(2));

    const keyScreen = await open(live(keyed()).kit());
    const joinScreen = await open(live(plain()).kit());

    expect(actionOf(keyScreen, 'enterKey')?.availability).toEqual({
      kind: 'available',
    });
    expect(actionOf(joinScreen, 'join')?.availability).toEqual({
      kind: 'available',
    });
  });

  test('запись active в этом потоке — своё состояние: запись скрыта (со словом и без), «К потоку» и «Группа сообщества» (ментор без ника) доступны', async () => {
    const keyScreen = await open(keyed().withRecord(STREAM, 'active').kit());
    const joinScreen = await open(plain().withRecord(STREAM, 'active').kit());

    for (const screen of [keyScreen, joinScreen]) {
      expect(screen.view().data).toMatchObject({ enrolledHere: true });
      expect(actionNames(screen)).toEqual(['community', 'toStream']);
      expect(actionOf(screen, 'toStream')?.availability).toEqual({
        kind: 'available',
      });
    }
  });

  test('ждущая заявка — слово и «Записаться» отключены текстом REQUEST_PENDING', async () => {
    const keyScreen = await open(keyed().withRecord(STREAM, 'requested').kit());
    const joinScreen = await open(
      plain().withRecord(STREAM, 'requested').kit(),
    );

    expect(actionOf(keyScreen, 'enterKey')?.availability).toEqual({
      kind: 'disabled',
      text: StudentErrors.REQUEST_PENDING.label,
    });
    expect(actionOf(joinScreen, 'join')?.availability).toEqual({
      kind: 'disabled',
      text: StudentErrors.REQUEST_PENDING.label,
    });
  });

  test('выбывший из идущего потока — слово и «Записаться» скрыты: путь назад — просьба на карточке, «К потоку» (SC-10, К-17)', async () => {
    const running = { status: 'active', isEnrolling: false } as const;
    const keyScreen = await open(
      new EnrollWorld()
        .withKeyedStream(1, KEY, running)
        .withRecord(STREAM, 'abandoned')
        .kit(),
    );
    const joinScreen = await open(
      new EnrollWorld()
        .withStream(streamOf(1, running))
        .withRecord(STREAM, 'abandoned')
        .kit(),
    );

    for (const screen of [keyScreen, joinScreen]) {
      expect(actionNames(screen)).toEqual(['community', 'toStream']);
      expect(actionOf(screen, 'toStream')?.availability).toEqual({
        kind: 'available',
      });
    }
    expect(joinScreen.view().data).toMatchObject({ canApply: false });
  });

  test('выбывший в наборе — как новичок: слово и «Записаться» доступны, может подать (SC-9)', async () => {
    const keyScreen = await open(keyed().withRecord(STREAM, 'abandoned').kit());
    const joinScreen = await open(
      plain().withRecord(STREAM, 'abandoned').kit(),
    );

    expect(actionOf(keyScreen, 'enterKey')?.availability).toEqual({
      kind: 'available',
    });
    expect(actionOf(joinScreen, 'join')?.availability).toEqual({
      kind: 'available',
    });
    expect(joinScreen.view().data).toMatchObject({ canApply: true });
  });

  test('завершивший этот поток (advanced) — слово и «Записаться» отключены текстом FINISHED_THIS_STREAM', async () => {
    const keyScreen = await open(keyed().withRecord(STREAM, 'advanced').kit());
    const joinScreen = await open(plain().withRecord(STREAM, 'advanced').kit());

    expect(actionOf(keyScreen, 'enterKey')?.availability).toEqual({
      kind: 'disabled',
      text: StudentErrors.FINISHED_THIS_STREAM.label,
    });
    expect(actionOf(joinScreen, 'join')?.availability).toEqual({
      kind: 'disabled',
      text: StudentErrors.FINISHED_THIS_STREAM.label,
    });
  });

  test('отклонённая заявка ничего не блокирует: слово и «Записаться» доступны, причина — в данных', async () => {
    const running = { status: 'active', isEnrolling: false } as const;
    const keyScreen = await open(
      new EnrollWorld()
        .withKeyedStream(1, KEY, running)
        .withDeclinedRecord(STREAM, 'Группа полная')
        .kit(),
    );
    const joinScreen = await open(
      new EnrollWorld()
        .withStream(streamOf(1, running))
        .withDeclinedRecord(STREAM, 'Группа полная')
        .kit(),
    );

    expect(actionOf(keyScreen, 'enterKey')?.availability).toEqual({
      kind: 'available',
    });
    expect(actionOf(joinScreen, 'join')?.availability).toEqual({
      kind: 'available',
    });
    expect(joinScreen.view().data).toMatchObject({
      declineReason: 'Группа полная',
    });
  });

  test('порядок причин: закрытый поток важнее записи этого потока', async () => {
    const world = plain()
      .withStream(streamOf(1, { status: 'completed', isEnrolling: false }))
      .withRecord(STREAM, 'requested');

    const screen = await open(world.kit());

    expect(actionOf(screen, 'join')?.availability).toEqual({
      kind: 'disabled',
      text: StudentErrors.ENROLLMENT_CLOSED.label,
    });
  });

  test('ментор потока: экран не прячет запись (отказ даёт домен) — «Записаться» доступна', async () => {
    const world = new EnrollWorld().withStream(
      streamOf(1, { canManage: true }),
    );

    const screen = await open(world.kit(), MENTOR);

    expect(actionOf(screen, 'join')?.availability).toEqual({
      kind: 'available',
    });
  });
});

describe('запись на поток — ментор для вопросов по записи', () => {
  const NICK = 'aliya_mentor';
  const running = { status: 'active', isEnrolling: false } as const;
  const mentorOf = (screen: Awaited<ReturnType<typeof open>>) =>
    (screen.view().data as { mentor?: unknown }).mentor;

  test('профиль ментора прочитан — в данных mentor { person, communityUrl } (адрес из параметра фабрики streamsCodes); читается getUsersByIds по mentorId потока, ник — из getTelegramNicks тем же списком', async () => {
    const kit = plain().withMentorNick(NICK).kit();

    const screen = await open(kit);

    expect(mentorOf(screen)).toStrictEqual({
      person: { uuid: MENTOR, name: MENTOR_NAME, nick: 'aliya_mentor' },
      communityUrl: COMMUNITY_URL,
    });
    expect(callsOf(kit, 'getUsersByIds').map((call) => call.input)).toEqual([
      { userIds: [MENTOR] },
    ]);
    expect(callsOf(kit, 'getTelegramNicks').map((call) => call.input)).toEqual([
      { userIds: [MENTOR] },
    ]);
  });

  test('отказ getTelegramNicks — ментор без ника, экран открыт, кнопка «Группа сообщества» видна', async () => {
    const kit = plain().withMentorNick(NICK).kit();
    kit.ucs.answer(
      GetTelegramNicksUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect(mentorOf(screen)).toStrictEqual({
      person: { uuid: MENTOR, name: MENTOR_NAME },
      communityUrl: COMMUNITY_URL,
    });
    expect(actionNames(screen)).toContain('community');
    expect(kit.faults).toEqual([]);
  });

  test.each([
    ['ника нет', undefined, true],
    ['ник недопустимого вида', 'aliya mentor', true],
    ['ник допустимого вида', NICK, false],
  ] as const)(
    'кнопка «Группа сообщества» — %s: доступна=%p',
    async (_title, nick, shown) => {
      const world = nick === undefined ? plain() : plain().withMentorNick(nick);

      const screen = await open(world.kit());

      expect(actionNames(screen).includes('community')).toBe(shown);
    },
  );

  test('профиль ментора не прочитан (отказ чтения или пустой ответ) — mentor в данных нет, экран открыт и работает как прежде', async () => {
    const refused = plain().withMentorNick(NICK).kit();
    refused.ucs.answer(
      GetUsersByIdsUcDef,
      refuse(
        CoreErrors.ACCESS_DENIED.make({ rule: 'allowAll', denyMessage: 'Нет' }),
      ),
    );
    const unknown = plain().withMentorNick(NICK).withoutMentor().kit();

    for (const kit of [refused, unknown]) {
      const screen = await open(kit);
      expect(screen.view().status).toBe('ready');
      expect('mentor' in (screen.view().data as object)).toBe(false);
      expect(actionNames(screen)).toEqual(['join', 'toStream']);
    }
  });

  test('экран смотрит управляющий потоком — mentor в данных нет, профиль и ник не читаются', async () => {
    const world = new EnrollWorld()
      .withStream(streamOf(1, { canManage: true }))
      .withMentorNick(NICK);
    const kit = world.kit();

    const screen = await open(kit, MENTOR);

    expect('mentor' in (screen.view().data as object)).toBe(false);
    expect(callsOf(kit, 'getUsersByIds')).toEqual([]);
    expect(callsOf(kit, 'getTelegramNicks')).toEqual([]);
  });
});

describe('запись на поток — без слова', () => {
  test('«Записаться» — enrollStudent без слова, переход на «Вы записаны» этого потока', async () => {
    const kit = plain().kit();
    const screen = await open(kit);

    const outcome = await screen.act({ action: 'join', revision: 1, trace });

    expect(callsOf(kit, 'enrollStudent').map((call) => call.input)).toEqual([
      { streamId: STREAM },
    ]);
    expect(outcome).toEqual(movedTo('streamEnrolled', { streamId: STREAM }));
  });
});

describe('запись на поток — со словом', () => {
  test('поле `enrollmentKey` действия ввода слова — секрет формы (F.secret), а не обычное поле', async () => {
    const screen = await open(keyed().kit());

    expect(actionOf(screen, 'enterKey')?.fields).toMatchObject([
      { name: 'enrollmentKey', kind: 'string', optional: false, secret: true },
    ]);
  });

  test('верное слово — enrollStudent с этим словом, переход на «Вы записаны» без слова в адресе', async () => {
    const kit = keyed().kit();
    const screen = await open(kit);

    const outcome = await enterKey(screen, KEY);

    expect(callsOf(kit, 'enrollStudent').map((call) => call.input)).toEqual([
      { streamId: STREAM, enrollmentKey: KEY },
    ]);
    expect(outcome).toEqual(movedTo('streamEnrolled', { streamId: STREAM }));
  });

  test('неверное слово — исход wrong_key: экран остаётся и перечитывает, остаток уменьшился', async () => {
    const kit = keyed().kit();
    const screen = await open(kit);

    const outcome = await enterKey(screen, WRONG);

    expect(outcome).toEqual({ kind: 'stayed', revision: 2 });
    expect(screen.view().data).toMatchObject({
      attemptsLeft: ENROLLMENT_ATTEMPTS_LIMIT - 1,
      failedInSeries: true,
    });
    expect(callsOf(kit, 'getEnrollmentAttempts')).toHaveLength(2);
  });

  test('слово уходит в вызов как введено: пробелы и регистр экран не трогает', async () => {
    const kit = keyed().kit();
    const screen = await open(kit);

    await enterKey(screen, ' Secret ');

    expect(callsOf(kit, 'enrollStudent').map((call) => call.input)).toEqual([
      { streamId: STREAM, enrollmentKey: ' Secret ' },
    ]);
  });

  test('отказ TOO_MANY_ATTEMPTS в гонке (устаревший вид) — на поле enrollmentKey, перехода нет', async () => {
    const world = keyed().withEnrollRefusal(
      StudentErrors.TOO_MANY_ATTEMPTS.make({ lockedUntil: LOCKED_UNTIL }),
    );
    const screen = await open(world.kit());

    const outcome = await enterKey(screen, KEY);

    expect(outcome).toMatchObject({
      kind: 'refused',
      refusal: { code: 'STUDENT_TOO_MANY_ATTEMPTS', field: 'enrollmentKey' },
    });
    expect(JSON.stringify(screen.snapshot())).not.toContain(KEY);
  });
});

describe('запись на поток — идущий поток: заявка', () => {
  const running = { status: 'active', isEnrolling: false } as const;
});

describe('запись на поток — слово не попадает в адрес и снимок', () => {
  test('неверное слово: исход и снимок экземпляра слова не содержат', async () => {
    const screen = await open(keyed().kit());

    const outcome = await enterKey(screen, WRONG);

    expect(outcome).toMatchObject({ kind: 'stayed' });
    expect(JSON.stringify(outcome)).not.toContain(WRONG);
    expect(JSON.stringify(screen.snapshot())).not.toContain(WRONG);
  });

  test('верное слово: исход и снимок экземпляра слова не содержат', async () => {
    const screen = await open(keyed().kit());

    const outcome = await enterKey(screen, KEY);

    expect(outcome).toMatchObject({ kind: 'moved' });
    expect(JSON.stringify(outcome)).not.toContain(KEY);
    expect(JSON.stringify(screen.snapshot())).not.toContain(KEY);
  });
});

describe('запись на поток — отказы домена не перехвачены (вид отказа беседы)', () => {
  test('STUDENT_ENROLLMENT_CLOSED на «Записаться» — refused с кодом, перехода и счётчика нет', async () => {
    const world = plain().withEnrollRefusal(
      StudentErrors.ENROLLMENT_CLOSED.make(),
    );
    const screen = await open(world.kit());

    const outcome = await screen.act({ action: 'join', revision: 1, trace });

    expect(outcome).toMatchObject({
      kind: 'refused',
      refusal: { code: 'STUDENT_ENROLLMENT_CLOSED', caught: false },
    });
  });

  test('те же отказы на слове — тоже refused, а не неверное слово', async () => {
    const world = keyed().withEnrollRefusal(StudentErrors.NO_STEPS.make());
    const screen = await open(world.kit());

    const outcome = await enterKey(screen, KEY);

    expect(outcome).toMatchObject({
      kind: 'refused',
      refusal: { code: 'STUDENT_NO_STEPS', caught: false },
    });
  });
});

describe('запись на поток — «К потоку»', () => {
  test('переход на карточку этого потока — для входа по ссылке, когда пути назад нет', async () => {
    const screen = await open(
      keyed()
        .withAttempts(1, { attemptsLeft: 0, lockedUntil: LOCKED_UNTIL })
        .kit(),
    );

    const outcome = await screen.act({
      action: 'toStream',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual(movedTo('streamCard', { streamId: STREAM }));
  });
});
