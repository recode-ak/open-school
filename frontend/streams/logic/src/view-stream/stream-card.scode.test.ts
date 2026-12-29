import { describe, expect, test } from 'bun:test';
import { GetModuleUcDef } from '@o-scl/domain/course/contract';
import { ListScopeFactsUcDef } from '@o-scl/domain/peer-review/contract';
import { ProjectErrors } from '@o-scl/domain/projects/contract';
import {
  CompleteStreamUcDef,
  DropStudentUcDef,
  GetCompletionHoldsUcDef,
  GetGroupInviteUcDef,
  GetStreamEnrollmentKeyUcDef,
  GetStreamMembersUcDef,
  GetStudentInStreamUcDef,
  GetStudentProgressUcDef,
  ListEnrollmentRequestsUcDef,
  StreamErrors,
  StudentErrors,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef } from '@o-scl/domain/user/contract';
import { movedTo } from '@o-scl/fe-app/testing';
import { StreamCardScreenDef } from '@o-scl/ui';
import { CoreErrors, ok } from 'dmg-core';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import {
  MENTOR,
  MENTOR_NAME,
  MODULE,
  MODULE_TITLE,
  memberUserId,
  RETURN_AT,
  refuse,
  START,
  STUDENT_RECORD,
  StreamsWorld,
  streamId,
  streamOf,
  subjectContext,
  VIEWER,
} from '../streams-world.test-kit';

// Код карточки потока: данные собираются из шести чтений, права и признаки
// набора — только из ответа `getStream` и записи зрителя в этом потоке
// (`getStudentInStream`, DOM-18), модуль,
// ментор и отзывы — необязательные строки. «Записаться» — переход на экран
// записи, «Покинуть учёбу» — команда с подтверждением за своей живой записью
// в этом потоке. Транзит рантайма (переход, выход, подтверждение) проверен
// здесь один раз на модуль.
// старт — момент из `getStream` (дату и время по зоне места пишет вид), место —
// как есть;
// кодовое слово читает отдельный query — только когда человек вправе править
// (`canEditDescription` или `canEditEnrollment`); правка — одна кнопка
// «✏️ Изменить» на экран `streamEdit` (формы — `stream-edit.scode.test.ts`).
// Недоступное человеку скрыто: «Записаться» и «Что дальше?» видны, только когда
// их можно нажать.

const trace = requestTrace('r-act');
const STREAM = streamId(1);
const OTHER = streamId(2);

/** Поток набора с отзывами и тремя студентами, включая ушедшего. */
const world = () =>
  new StreamsWorld()
    .withStream(streamOf(1))
    .withMembers(STREAM, ['active', 'abandoned', 'advanced'])
    .withReviews(STREAM, 2);

/** Ментор потока: права управления заданы ответом `getStream`. */
const managed = (extra: Parameters<typeof streamOf>[1] = {}) =>
  new StreamsWorld().withStream(
    streamOf(1, {
      canManage: true,
      status: 'enrollment',
      canActivate: true,
      ...extra,
    }),
  );

/** Студенты идущего потока по порядку состава — имена в профилях. */
const NAMES = [
  'Мадина Оразова',
  'Айдар Сейтказы',
  'Тимур Ахметов',
  'Ержан Касымов',
];

/** Подал заявку и принят после показа карточки — в составе показа его нет. */
const NEWCOMER = '00000000-0000-4000-8000-0000000d0099';

/**
 * Ментор идущего потока: «Завершить» вправе; состав — двое учатся, итог и
 * ушёл; «кто мешает» — ответ `getStream` (без него — поля нет).
 */
const running = (
  completionBlockers?: { withoutOutcome: string[]; requests: number },
  names: readonly (string | undefined)[] = NAMES,
) =>
  managed({
    status: 'active',
    isEnrolling: false,
    canActivate: false,
    canComplete: true,
    ...(completionBlockers === undefined ? {} : { completionBlockers }),
  })
    .withMembers(STREAM, ['active', 'active', 'advanced', 'abandoned'])
    .withMemberNames(names);

const open = (kit: RuntimeKit, subject = VIEWER, id = STREAM) =>
  kit.runtime.open(
    StreamCardScreenDef.at({ streamId: id }),
    RuntimeKit.options(subjectContext(subject)),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const actionNames = (screen: Opened) =>
  screen.view().actions.map((action) => action.name);

const actionOf = (screen: Opened, name: string) =>
  screen.view().actions.find((action) => action.name === name);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc);

describe('карточка потока — данные', () => {
  test('зритель: название, описание, ментор, старт, студенты, статус, модуль, отзывы и признаки из ответов чтений', async () => {
    const kit = world().kit();

    const screen = await open(kit);

    expect(screen.view().data).toStrictEqual({
      title: 'Поток 1',
      description: 'Описание потока 1',
      mentor: { uuid: MENTOR, name: MENTOR_NAME },
      startDate: START,
      studentsCount: 3,
      statusLabel: '🟡 Набор открыт',
      moduleTitle: MODULE_TITLE,
      hasReviews: true,
      isEnrolling: true,
      acceptsEntry: true,
      canManage: false,
      canActivate: false,
      canComplete: false,
      canArchive: false,
      canEditDescription: false,
      canEditEnrollment: false,
      canChooseNext: false,
      requiresEnrollmentKey: false,
      version: 1,
    });
    expect(callsOf(kit, 'getModule').map((call) => call.input)).toEqual([
      { moduleId: MODULE },
    ]);
    expect(callsOf(kit, 'getUsersByIds').map((call) => call.input)).toEqual([
      { userIds: [MENTOR] },
    ]);
    expect(callsOf(kit, 'listScopeFacts').map((call) => call.input)).toEqual([
      { scopeId: STREAM },
    ]);
    expect(
      callsOf(kit, 'getStudentInStream').map((call) => call.input),
    ).toEqual([{ streamId: STREAM }]);
    expect([...new Set(kit.ucs.names())].sort()).toEqual([
      'getModule',
      'getStream',
      'getStreamMembers',
      'getStudentInStream',
      'getUsersByIds',
      'listScopeFacts',
    ]);
  });

  test('подпись статуса — по статусу потока: идёт, завершён, в архиве', async () => {
    const labels = [];
    for (const status of ['active', 'completed', 'archived'] as const) {
      const kit = new StreamsWorld()
        .withStream(streamOf(1, { status, isEnrolling: false }))
        .kit();
      labels.push(
        (
          (await open(kit)).view().data as {
            statusLabel: string;
          }
        ).statusLabel,
      );
    }

    expect(labels).toEqual([
      '🔵 Идёт обучение',
      '🟢 Завершён',
      '⚫ Архивирован',
    ]);
  });

  test('отказ getModule (модуль не виден) — строки модуля нет, карточка открыта', async () => {
    const kit = world().kit();
    kit.ucs.answer(
      GetModuleUcDef,
      refuse(
        CoreErrors.ACCESS_DENIED.make({
          rule: 'canSeeUnpublished',
          denyMessage: 'Нет',
        }),
      ),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect('moduleTitle' in (screen.view().data as object)).toBe(false);
  });

  test('профиля ментора нет — строки ментора нет, карточка открыта', async () => {
    const screen = await open(world().withoutMentor().kit());

    expect(screen.view().status).toBe('ready');
    expect('mentor' in (screen.view().data as object)).toBe(false);
  });

  test('отказ чтения профиля ментора — строки ментора нет, карточка открыта', async () => {
    const kit = world().kit();
    kit.ucs.answer(
      GetUsersByIdsUcDef,
      refuse(
        CoreErrors.ACCESS_DENIED.make({ rule: 'allowAll', denyMessage: 'Нет' }),
      ),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect('mentor' in (screen.view().data as object)).toBe(false);
  });

  test.each([
    ['своя запись', GetStudentInStreamUcDef],
    ['состав', GetStreamMembersUcDef],
  ])(
    'polis молчит (%s) — отказ, а не карточка с «Записаться» и нулём студентов',
    async (_, read) => {
      const kit = world().kit();
      kit.ucs.answer(
        read,
        refuse(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' })),
      );

      const screen = await open(kit);

      expect(screen.view()).toMatchObject({
        status: 'refused',
        refusal: { code: 'SERVICE_UNAVAILABLE' },
      });
    },
  );

  test.each([
    ['ссылка в группу', GetGroupInviteUcDef, VIEWER, {}],
    [
      'слово потока',
      GetStreamEnrollmentKeyUcDef,
      MENTOR,
      { canEditEnrollment: true },
    ],
    [
      'заявки',
      ListEnrollmentRequestsUcDef,
      MENTOR,
      { canDecideRequests: true },
    ],
  ])(
    'polis молчит (%s) — отказ, а не карточка без кнопки',
    async (_, read, viewer, rights) => {
      const kit = new StreamsWorld()
        .withStream(streamOf(1, rights))
        .withRecord(STREAM, 'active')
        .withActive(VIEWER, STREAM)
        .kit();
      kit.ucs.answer(
        read,
        refuse(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' })),
      );

      const screen = await open(kit, viewer);

      expect(screen.view()).toMatchObject({
        status: 'refused',
        refusal: { code: 'SERVICE_UNAVAILABLE' },
      });
    },
  );

  test('прочий отказ ссылки в группу — карточка открыта без «Войти в группу»', async () => {
    const kit = world()
      .withRecord(STREAM, 'active')
      .withActive(VIEWER, STREAM)
      .withGroupInvite('https://t.me/+school')
      .kit();
    kit.ucs.answer(
      GetGroupInviteUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect(actionNames(screen)).toContain('drop');
    expect(actionNames(screen)).not.toContain('joinGroup');
  });

  test('состав отказал, но polis отвечает — карточка открыта, студентов 0', async () => {
    const kit = world().kit();
    kit.ucs.answer(
      GetStreamMembersUcDef,
      refuse(
        CoreErrors.ACCESS_DENIED.make({ rule: 'allowAll', denyMessage: 'Нет' }),
      ),
    );

    const screen = await open(kit);

    expect(screen.view()).toMatchObject({
      status: 'ready',
      data: { studentsCount: 0 },
    });
  });

  test('отказ чтения фактов отзывов — как «отзывов нет»', async () => {
    const kit = world().kit();
    kit.ucs.answer(
      ListScopeFactsUcDef,
      refuse(
        CoreErrors.ACCESS_DENIED.make({ rule: 'allowAll', denyMessage: 'Нет' }),
      ),
    );

    const screen = await open(kit);

    expect(screen.view().data).toMatchObject({ hasReviews: false });
    expect(actionNames(screen)).not.toContain('reviews');
  });
});

describe('карточка потока — чтения разом', () => {
  /** Имена чтений, заданных, пока ни одно из `held` не ответило. */
  const askedWhile = async (
    kit: RuntimeKit,
    held: Parameters<RuntimeKit['ucs']['hold']>[0][],
  ) => {
    for (const uc of held) kit.ucs.hold(uc);
    void open(kit, MENTOR);
    await Bun.sleep(0);
    return kit.ucs.names();
  };

  test('после getStream независимые чтения уходят, не дожидаясь друг друга', async () => {
    const kit = managed({ canDecideRequests: true, canEditDescription: true })
      .withMembers(STREAM, ['active'])
      .kit();

    const asked = await askedWhile(kit, [
      GetStreamMembersUcDef,
      GetUsersByIdsUcDef,
      GetModuleUcDef,
      ListScopeFactsUcDef,
      GetStudentInStreamUcDef,
      GetStreamEnrollmentKeyUcDef,
      ListEnrollmentRequestsUcDef,
    ]);

    expect(asked[0]).toBe('getStream');
    expect(asked.slice(1).sort()).toEqual([
      'getModule',
      'getStreamEnrollmentKey',
      'getStreamMembers',
      'getStudentInStream',
      'getUsersByIds',
      'listEnrollmentRequests',
      'listScopeFacts',
    ]);
  });

  test('имена студентов ждут только состав: своя запись ещё не пришла', async () => {
    const kit = running().kit();

    await askedWhile(kit, [GetStudentInStreamUcDef]);

    expect(callsOf(kit, 'getUsersByIds')).toHaveLength(2);
  });

  test('ссылка группы ждёт только свою запись: состав ещё не пришёл', async () => {
    const kit = world()
      .withRecord(STREAM, 'active')
      .withActive(MENTOR, STREAM)
      .kit();

    expect(await askedWhile(kit, [GetStreamMembersUcDef])).toContain(
      'getGroupInvite',
    );
  });
});

describe('карточка потока — ник ментора из Telegram', () => {
  const withNick = () => world().withMentorNick('alexey_mentor');
  const mentorOf = (screen: Opened) =>
    (screen.view().data as { mentor?: unknown }).mentor;

  test('ментор — с ником, одним чтением', async () => {
    const kit = withNick().kit();

    const screen = await open(kit);

    expect(mentorOf(screen)).toStrictEqual({
      uuid: MENTOR,
      name: MENTOR_NAME,
      nick: 'alexey_mentor',
    });
    expect(callsOf(kit, 'getUsersByIds').map((call) => call.input)).toEqual([
      { userIds: [MENTOR] },
    ]);
  });
});

describe('карточка потока — «Профиль» ментора', () => {
  test('профиль ментора прочитан: «Профиль» доступен', async () => {
    const screen = await open(world().kit());

    expect(actionOf(screen, 'profile')?.availability).toEqual({
      kind: 'available',
    });
  });

  test('профиля ментора нет (пустой ответ): «Профиль» скрыт', async () => {
    const screen = await open(world().withoutMentor().kit());

    expect(actionOf(screen, 'profile')).toBeUndefined();
  });

  test('«Профиль» ведёт на профиль ментора потока', async () => {
    const screen = await open(world().kit());

    const outcome = await screen.act({ action: 'profile', revision: 1, trace });

    expect(outcome).toEqual(movedTo('profile', { userId: MENTOR }));
  });
});

describe('карточка потока — действия по ролям', () => {
  test('зритель: программа, детали, студенты, отзывы и «Записаться» — доступна', async () => {
    const screen = await open(world().kit());

    expect(actionNames(screen)).toEqual([
      'program',
      'details',
      'students',
      'profile',
      'reviews',
      'enroll',
      'mainMenu',
    ]);
    expect(actionOf(screen, 'enroll')?.availability).toEqual({
      kind: 'available',
    });
  });

  test('студент этого потока: «Записаться» и «Что дальше?» (ещё учится) скрыты, «Покинуть учёбу» доступна, id записи — в данных', async () => {
    const kit = world().withActive(VIEWER, STREAM).kit();

    const screen = await open(kit);

    expect(actionNames(screen)).toEqual([
      'program',
      'details',
      'students',
      'profile',
      'reviews',
      'drop',
      'mainMenu',
    ]);
    expect(actionOf(screen, 'drop')?.availability).toEqual({
      kind: 'available',
    });
    expect(screen.view().data).toMatchObject({
      activeStudentId: STUDENT_RECORD,
    });
  });

  test('живая запись только в другом потоке: «Записаться» видна и доступна, «Покинуть учёбу» скрыта, записи этого потока в данных нет', async () => {
    const kit = world().withStream(streamOf(2)).withActive(VIEWER, OTHER).kit();

    const screen = await open(kit);

    expect(actionNames(screen)).toContain('enroll');
    expect(actionOf(screen, 'enroll')?.availability).toEqual({
      kind: 'available',
    });
    expect(actionNames(screen)).not.toContain('drop');
    expect('activeStudentId' in (screen.view().data as object)).toBe(false);
  });

  test('поток идёт: «Записаться» видна (вход заявкой) — по acceptsEntry, а не по isEnrolling', async () => {
    const kit = new StreamsWorld()
      .withStream(streamOf(1, { status: 'active', isEnrolling: false }))
      .kit();

    const screen = await open(kit);

    expect(screen.view().data).toMatchObject({
      isEnrolling: false,
      acceptsEntry: true,
    });
    expect(actionNames(screen)).toContain('enroll');
    expect(actionOf(screen, 'enroll')?.availability).toEqual({
      kind: 'available',
    });
  });

  test('поток завершён (acceptsEntry false): «Записаться» скрыта — статус потока виден в тексте карточки', async () => {
    const kit = new StreamsWorld()
      .withStream(streamOf(1, { status: 'completed', isEnrolling: false }))
      .kit();

    const screen = await open(kit);

    expect(screen.view().data).toMatchObject({ acceptsEntry: false });
    expect(actionNames(screen)).not.toContain('enroll');
  });

  test('заявка в идущем потоке: «Записаться» не прячется, «Что дальше?» нет, canChooseNext false — заявка в списки выпускников не попадает', async () => {
    const kit = new StreamsWorld()
      .withStream(streamOf(1, { status: 'active', isEnrolling: false }))
      .withRecord(STREAM, 'requested')
      .kit();

    const screen = await open(kit);

    expect(screen.view().data).toMatchObject({ canChooseNext: false });
    expect(actionNames(screen)).toContain('enroll');
    expect(actionNames(screen)).not.toContain('chooseNext');
  });

  test('без отзывов «💬 Отзывы» скрыта', async () => {
    const screen = await open(new StreamsWorld().withStream(streamOf(1)).kit());

    expect(screen.view().data).toMatchObject({ hasReviews: false });
    expect(actionNames(screen)).not.toContain('reviews');
  });

  test('ментор набора: запуск и «К моим потокам», «Записаться» скрыта', async () => {
    const screen = await open(managed().kit(), MENTOR);

    expect(actionNames(screen)).toEqual([
      'program',
      'details',
      'students',
      'profile',
      'activate',
      'myStreams',
      'mainMenu',
    ]);
  });

  test('ментор идущего потока: только «Завершить»', async () => {
    const world = managed({
      status: 'active',
      isEnrolling: false,
      canActivate: false,
      canComplete: true,
    });

    const screen = await open(world.kit(), MENTOR);

    expect(actionNames(screen)).toEqual([
      'program',
      'details',
      'students',
      'profile',
      'complete',
      'myStreams',
      'mainMenu',
    ]);
  });

  test('ментор завершённого потока: только «В архив»', async () => {
    const world = managed({
      status: 'completed',
      isEnrolling: false,
      canActivate: false,
      canArchive: true,
    });

    const screen = await open(world.kit(), MENTOR);

    expect(actionNames(screen)).toEqual([
      'program',
      'details',
      'students',
      'profile',
      'archive',
      'myStreams',
      'mainMenu',
    ]);
  });
});

describe('карточка потока — переходы и выходы', () => {
  test('«Программа» — переход на корень программы этого потока', async () => {
    const screen = await open(world().kit());

    const outcome = await screen.act({ action: 'program', revision: 1, trace });

    expect(outcome).toEqual(movedTo('streamProgram', { streamId: STREAM }));
  });

  test('«Студенты» — переход на список студентов этого потока', async () => {
    const screen = await open(world().kit());

    const outcome = await screen.act({
      action: 'students',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual(movedTo('studentCard', { streamId: STREAM }));
  });

  test('«Записаться» — переход на экран записи этого потока: адрес — только поток, счёта попыток в нём нет', async () => {
    const screen = await open(world().kit());

    const outcome = await screen.act({ action: 'enroll', revision: 1, trace });

    expect(outcome).toEqual(movedTo('streamEnroll', { streamId: STREAM }));
  });

  test('«Детали» — переход на детали этого потока', async () => {
    const screen = await open(world().kit());

    const outcome = await screen.act({ action: 'details', revision: 1, trace });

    expect(outcome).toEqual(movedTo('streamDetails', { streamId: STREAM }));
  });

  test('«Отзывы» — переход на первую карточку отзывов потока', async () => {
    const screen = await open(world().kit());

    const outcome = await screen.act({ action: 'reviews', revision: 1, trace });

    expect(outcome).toEqual(
      movedTo('scopeReviews', { streamId: STREAM, page: 0 }),
    );
  });
});

describe('карточка потока — запуск, завершение, архив', () => {
  test('«Запустить» — сначала подтверждение без вызова, с подтверждением поток идёт, экран тот же с новыми действиями', async () => {
    const kit = managed().kit();
    const screen = await open(kit, MENTOR);

    const asked = await screen.act({ action: 'activate', revision: 1, trace });

    expect(asked).toMatchObject({ kind: 'confirm' });
    expect(callsOf(kit, 'activateStream')).toEqual([]);

    const outcome = await screen.act({
      action: 'activate',
      confirmed: true,
      revision: 1,
      trace,
    });

    expect(outcome).toEqual({ kind: 'stayed', revision: 2 });
    expect(callsOf(kit, 'activateStream').map((call) => call.input)).toEqual([
      { streamId: STREAM },
    ]);
    expect(screen.view().data).toMatchObject({
      statusLabel: '🔵 Идёт обучение',
      isEnrolling: false,
    });
    expect(actionNames(screen)).toContain('complete');
    expect(actionNames(screen)).not.toContain('activate');
  });

  test('К-13. подтверждение «Запустить» называет все последствия для студентов: первый шаг и сообщение о старте', async () => {
    const screen = await open(managed().kit(), MENTOR);

    const asked = await screen.act({ action: 'activate', revision: 1, trace });

    expect(asked).toEqual({
      kind: 'confirm',
      label: '🚀 Запустить поток?',
      description:
        'Набор закроется, студенты получат первый шаг и сообщение, что поток начался. Вернуть поток в набор нельзя.',
    });
  });

  test('«Завершить» — сначала подтверждение без вызова, с подтверждением поток завершён', async () => {
    const kit = managed({
      status: 'active',
      isEnrolling: false,
      canActivate: false,
      canComplete: true,
    }).kit();
    const screen = await open(kit, MENTOR);

    const asked = await screen.act({ action: 'complete', revision: 1, trace });

    expect(asked).toMatchObject({ kind: 'confirm' });
    expect(callsOf(kit, 'completeStream')).toEqual([]);

    const done = await screen.act({
      action: 'complete',
      confirmed: true,
      revision: 1,
      trace,
    });

    expect(done).toEqual({ kind: 'stayed', revision: 2 });
    expect(callsOf(kit, 'completeStream').map((call) => call.input)).toEqual([
      { streamId: STREAM },
    ]);
    expect(screen.view().data).toMatchObject({
      statusLabel: '🟢 Завершён',
      canComplete: false,
      canArchive: true,
    });
  });

  test('«В архив» — сначала подтверждение без вызова, с подтверждением поток в архиве', async () => {
    const kit = managed({
      status: 'completed',
      isEnrolling: false,
      canActivate: false,
      canArchive: true,
    }).kit();
    const screen = await open(kit, MENTOR);

    const asked = await screen.act({ action: 'archive', revision: 1, trace });

    expect(asked).toMatchObject({ kind: 'confirm' });
    expect(callsOf(kit, 'archiveStream')).toEqual([]);

    const done = await screen.act({
      action: 'archive',
      confirmed: true,
      revision: 1,
      trace,
    });

    expect(done).toEqual({ kind: 'stayed', revision: 2 });
    expect(callsOf(kit, 'archiveStream').map((call) => call.input)).toEqual([
      { streamId: STREAM },
    ]);
    expect(screen.view().data).toMatchObject({
      statusLabel: '⚫ Архивирован',
      canArchive: false,
    });
    expect(actionNames(screen)).not.toContain('archive');
  });

  test('К-13. подтверждение «Завершить» — новый текст: поток закроется, перезапустить нельзя', async () => {
    const screen = await open(running().kit(), MENTOR);

    const asked = await screen.act({ action: 'complete', revision: 1, trace });

    expect(asked).toEqual({
      kind: 'confirm',
      label: '⚠️ Завершить поток?',
      description: 'Поток закроется. Перезапустить его нельзя.',
    });
  });
});

// «Завершить» по составу (SC-4, К-8, К-14): «кто мешает» — `completionBlockers`
// из `getStream` (только при `canComplete`), имена — словарь «студент → имя»
// одним `getUsersByIds` с ментором (решение П-3: и для отказа после нажатия).
// Тексты причины — `complete-blocked-text.test.ts`; здесь — проводка.
describe('карточка потока — «Завершить» по составу', () => {
  test('мешающих нет: «Завершить» доступна; ментор — своим чтением в один id, имена всех студентов потока — следующим', async () => {
    const kit = running({ withoutOutcome: [], requests: 0 }).kit();

    const screen = await open(kit, MENTOR);

    expect(actionOf(screen, 'complete')?.availability).toEqual({
      kind: 'available',
    });
    expect(callsOf(kit, 'getUsersByIds').map((call) => call.input)).toEqual([
      { userIds: [MENTOR] },
      { userIds: [0, 1, 2, 3].map(memberUserId) },
    ]);
  });

  // Ментор — своим чтением в один id, имена студентов — вторым, любой длины.
  // Отказ чтения имён ментора не снимает: причина по правилу «имя есть не у
  // всех — число».
  const big = (
    blockers: { withoutOutcome: string[]; requests: number },
    count = 205,
  ) => {
    const world = managed({
      status: 'active',
      isEnrolling: false,
      canActivate: false,
      canComplete: true,
      completionBlockers: blockers,
    }).withMembers(
      STREAM,
      Array.from({ length: count }, () => 'advanced'),
    );
    world.withMemberNames(
      Array.from({ length: count }, (_, i) => `Студент ${i}`),
    );
    return world;
  };

  test('205 студентов: ментор на карточке, имена — одним чтением; причина с именем из середины списка', async () => {
    const kit = big({
      withoutOutcome: [memberUserId(150)],
      requests: 0,
    }).kit();

    const screen = await open(kit, MENTOR);

    expect(screen.view().data).toHaveProperty('mentor');
    expect(
      callsOf(kit, 'getUsersByIds').map(
        (call) => (call.input as { userIds: string[] }).userIds.length,
      ),
    ).toEqual([1, 205]);
    expect(actionOf(screen, 'complete')?.availability).toEqual({
      kind: 'disabled',
      text: 'Поток пока не завершить. Нет итога: Студент 150. Поставь итог каждому — в «👥 Студенты».',
    });
  });

  test('отказ чтения имён: ментор на карточке, мешающие — без имён, причина числом', async () => {
    const world = big({
      withoutOutcome: [memberUserId(0), memberUserId(150)],
      requests: 0,
    });
    world.namesRefusedFor.add(memberUserId(150));

    const screen = await open(world.kit(), MENTOR);

    expect(screen.view().data).toHaveProperty('mentor');
    expect(actionOf(screen, 'complete')?.availability).toEqual({
      kind: 'disabled',
      text: 'Поток пока не завершить. Нет итога: 2 студента. Поставь итог каждому — в «👥 Студенты».',
    });
  });

  test('мешают: «Завершить» видна, но отключена — причина SC-4 с именами из профилей и числом заявок', async () => {
    const screen = await open(
      running({
        withoutOutcome: [memberUserId(0), memberUserId(1)],
        requests: 1,
      }).kit(),
      MENTOR,
    );

    expect(actionOf(screen, 'complete')?.availability).toEqual({
      kind: 'disabled',
      text: 'Поток пока не завершить. Нет итога: Мадина Оразова, Айдар Сейтказы. Ждёт решения: 1 заявка. Поставь итог каждому в «👥 Студенты» и реши по заявке в «📨 Заявки».',
    });
  });

  test('мешает студент без профиля — причина числом', async () => {
    const screen = await open(
      running(
        { withoutOutcome: [memberUserId(0), memberUserId(1)], requests: 0 },
        ['Мадина Оразова'],
      ).kit(),
      MENTOR,
    );

    expect(actionOf(screen, 'complete')?.availability).toEqual({
      kind: 'disabled',
      text: 'Поток пока не завершить. Нет итога: 2 студента. Поставь итог каждому — в «👥 Студенты».',
    });
  });

  test('без права управления (организатор, поток идёт): словарь не читается — getUsersByIds только с ментором, имён и состава в данных нет, «Завершить» скрыта', async () => {
    const world = new StreamsWorld()
      .withStream(
        streamOf(1, {
          status: 'active',
          isEnrolling: false,
          canEditDescription: true,
        }),
      )
      .withMembers(STREAM, ['active', 'advanced'])
      .withMemberNames(['Мадина Оразова', 'Айдар Сейтказы']);
    const kit = world.kit();

    const screen = await open(kit, VIEWER);

    expect(callsOf(kit, 'getUsersByIds').map((call) => call.input)).toEqual([
      { userIds: [MENTOR] },
    ]);
    expect(screen.view().data).not.toHaveProperty('memberNames');
    expect(screen.view().data).not.toHaveProperty('completionBlockers');
    expect(actionNames(screen)).not.toContain('complete');
  });

  // Итог есть у каждого — дальше держат дела полиса, их знает только polis.
  // Тексты — `reviews-awaited-text.test.ts`.
  const settled = () => running({ withoutOutcome: [], requests: 0 });
  const completeOf = async (kit: RuntimeKit) =>
    actionOf(await open(kit, MENTOR), 'complete')?.availability;

  test('держат отзывы: отключена — имена студента из состава и «ты» смотрящему', async () => {
    const kit = settled()
      .withCompletionHolds({
        held: true,
        reviews: { userIds: [memberUserId(2), MENTOR], until: '2026-12-30' },
      })
      .kit();

    expect(await completeOf(kit)).toEqual({
      kind: 'disabled',
      text: 'Завершить можно после отзывов. Ещё пишут: Тимур Ахметов, ты. Ждём не позже 30 декабря.',
    });
  });

  test('модератору ментор назван по имени', async () => {
    const kit = settled()
      .withCompletionHolds({ held: true, reviews: { userIds: [MENTOR] } })
      .kit();
    const screen = await open(kit, VIEWER);

    expect(actionOf(screen, 'complete')?.availability).toEqual({
      kind: 'disabled',
      text: `Завершить можно после отзывов. Ещё пишут: ${MENTOR_NAME}.`,
    });
  });

  test('держит другое — отключена, задача названа', async () => {
    const kit = settled()
      .withCompletionHolds({ held: true, tasks: ['Сдать отчёт в фонд'] })
      .kit();

    expect(await completeOf(kit)).toEqual({
      kind: 'disabled',
      text: 'Поток пока не завершить: в его полисе открыта задача «Сдать отчёт в фонд».',
    });
  });

  test('polis молчит — карточка открыта, «Завершить» доступна: откажет команда', async () => {
    const kit = settled().kit();
    kit.ucs.answer(
      GetCompletionHoldsUcDef,
      refuse(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' })),
    );

    expect(await completeOf(kit)).toEqual({ kind: 'available' });
  });

  test('есть без итога или завершить не вправе — polis не спрошен', async () => {
    const blocked = running({ withoutOutcome: [], requests: 1 }).kit();
    const viewer = new StreamsWorld().withStream(streamOf(1)).kit();
    await open(blocked, MENTOR);
    await open(viewer, VIEWER);

    expect(callsOf(blocked, 'getCompletionHolds')).toEqual([]);
    expect(callsOf(viewer, 'getCompletionHolds')).toEqual([]);
  });

  // Гонка: при показе мешающих не было, после «Да» завершение отказало.
  // Состав — свежий из отказа (`payload.pending`), имена — из словаря показа;
  // карточка перечитана и показывает отключённую кнопку.
  const race = async (
    pending: { userId: string; status: 'active' | 'requested' }[],
    fresh: { withoutOutcome: string[]; requests: number },
  ) => {
    const world = running({ withoutOutcome: [], requests: 0 });
    const kit = world.kit();
    const screen = await open(kit, MENTOR);
    world.withStream({
      ...(world.streams.get(STREAM) as NonNullable<
        ReturnType<typeof world.streams.get>
      >),
      completionBlockers: fresh,
    });
    kit.ucs.answer(
      CompleteStreamUcDef,
      refuse(StreamErrors.STUDENTS_IN_PROGRESS.make({ pending })),
    );
    const outcome = await screen.act({
      action: 'complete',
      confirmed: true,
      revision: 1,
      trace,
    });
    return { screen, outcome };
  };

  test('К-14, гонка «студента вернули»: заметка — причина с именем, как в SC-4; карточка перечитана, «Завершить» отключена', async () => {
    const back = memberUserId(3);

    const { screen, outcome } = await race(
      [{ userId: back, status: 'active' }],
      {
        withoutOutcome: [back],
        requests: 0,
      },
    );

    expect(outcome).toEqual({
      kind: 'stayed',
      revision: 2,
      note: 'Поток пока не завершить. Нет итога: Ержан Касымов. Поставь итог каждому — в «👥 Студенты».',
    });
    expect(actionOf(screen, 'complete')?.availability).toMatchObject({
      kind: 'disabled',
    });
  });

  // Все с итогом, а поток держат открытые дела: причину знает только завершение.
  test.each([
    {
      holds: 'отзывы',
      error: StreamErrors.REVIEWS_OPEN.make(),
      note: 'Поток пока не завершить: ещё открыты отзывы. Завершить можно, когда их напишут или окна закроются.',
    },
    {
      holds: 'другое дело',
      error: ProjectErrors.INSIDE_OPEN.make({ projects: [], polises: [] }),
      note: 'Поток пока не завершить: внутри ещё есть открытые цели или задачи.',
    },
  ])(
    'держит $holds — карточка на месте, заметка о нём',
    async ({ error, note }) => {
      const kit = running({ withoutOutcome: [], requests: 0 }).kit();
      const screen = await open(kit, MENTOR);
      kit.ucs.answer(CompleteStreamUcDef, refuse(error));

      const outcome = await screen.act({
        action: 'complete',
        confirmed: true,
        revision: 1,
        trace,
      });

      expect(outcome).toEqual({ kind: 'stayed', revision: 2, note });
    },
  );

  test('К-14, гонка «заявка»: заметка — образец SC-4 «только заявки»', async () => {
    const { outcome } = await race(
      [{ userId: NEWCOMER, status: 'requested' }],
      { withoutOutcome: [], requests: 1 },
    );

    expect(outcome).toEqual({
      kind: 'stayed',
      revision: 2,
      note: 'Поток пока не завершить. Ждёт решения: 1 заявка — реши по ней в «📨 Заявки».',
    });
  });

  test('К-14, край «заявку подали и приняли между показом и нажатием»: имени в словаре показа нет — число', async () => {
    const { outcome } = await race([{ userId: NEWCOMER, status: 'active' }], {
      withoutOutcome: [NEWCOMER],
      requests: 0,
    });

    expect(outcome).toEqual({
      kind: 'stayed',
      revision: 2,
      note: 'Поток пока не завершить. Нет итога: 1 студент. Поставь итог каждому — в «👥 Студенты».',
    });
  });
});

describe('карточка потока — «Покинуть учёбу»', () => {
  const learner = () => world().withActive(VIEWER, STREAM);

  test('сначала подтверждение, UC не вызван', async () => {
    const kit = learner().kit();
    const screen = await open(kit);

    const asked = await screen.act({ action: 'drop', revision: 1, trace });

    expect(asked).toMatchObject({ kind: 'confirm' });
    expect(callsOf(kit, 'dropStudent')).toEqual([]);
  });

  test('с подтверждением — dropStudent с потоком и id своей записи, переход на прощание «🚪 Ты покинул учёбу»', async () => {
    const kit = learner().kit();
    const screen = await open(kit);

    const done = await screen.act({
      action: 'drop',
      confirmed: true,
      revision: 1,
      trace,
    });

    expect(callsOf(kit, 'dropStudent').map((call) => call.input)).toEqual([
      { streamId: STREAM, studentId: STUDENT_RECORD },
    ]);
    expect(done).toEqual(movedTo('streamLeft', { streamId: STREAM }));
  });

  test('отказ STUDENT_NOT_STUDYING перехвачен: экран перечитан — записи нет, «Записаться» снова доступна', async () => {
    const world = learner();
    const kit = world.kit();
    kit.ucs.answer(DropStudentUcDef, refuse(StudentErrors.NOT_STUDYING.make()));
    const screen = await open(kit);
    world.active.delete(VIEWER);

    const outcome = await screen.act({
      action: 'drop',
      confirmed: true,
      revision: 1,
      trace,
    });

    expect(outcome).toEqual({ kind: 'stayed', revision: 2 });
    expect(actionNames(screen)).not.toContain('drop');
    expect(actionOf(screen, 'enroll')?.availability).toEqual({
      kind: 'available',
    });
    expect('activeStudentId' in (screen.view().data as object)).toBe(false);
  });
});

describe('карточка потока — ушедший и просьба вернуться', () => {
  // Своя ушедшая запись идущего или закрытого потока — поле `left`: как ушёл
  // (`abandonDetails.who`), прогресс «пройдено из» (`getStudentProgress`),
  // закрыт ли поток (`acceptsEntry` из `getStream`), своя просьба (ждёт,
  // прошлый отказ) — из `getStudentInStream`. Набор — без `left`: ушедший
  // записывается снова, у карточки — только признак `leftInEnrollment` (Ф3).
  const running = (extra: Parameters<typeof streamOf>[1] = {}) =>
    new StreamsWorld().withStream(
      streamOf(1, { status: 'active', isEnrolling: false, ...extra }),
    );

  const leftOf = (screen: Opened) =>
    (screen.view().data as { left?: unknown }).left;

  test('ушёл сам, поток идёт: left — self, прогресс 7 из 20, открыт; «Попроситься обратно» вместо «Записаться»', async () => {
    const screen = await open(
      running().withLeftRecord(STREAM, 'self').withOwnProgress(7, 20).kit(),
    );

    expect(leftOf(screen)).toEqual({
      how: 'self',
      progress: { completed: 7, total: 20 },
      closed: false,
    });
    expect(actionOf(screen, 'askReturn')?.availability).toEqual({
      kind: 'available',
    });
    expect(actionNames(screen)).not.toContain('enroll');
  });

  test.each([
    ['platform', 'lapsed'],
    ['mentor', 'other'],
  ] as const)('ушёл по %s: left.how — %s', async (leftBy, how) => {
    const screen = await open(
      running().withLeftRecord(STREAM, leftBy).withOwnProgress(7, 20).kit(),
    );

    expect(leftOf(screen)).toMatchObject({ how });
  });

  test('сведений об уходе нет: left.how — other', async () => {
    const screen = await open(
      running().withLeftRecord(STREAM).withOwnProgress(7, 20).kit(),
    );

    expect(leftOf(screen)).toMatchObject({ how: 'other' });
  });

  test('прогресс не прочитался: left без progress, кнопка есть', async () => {
    const screen = await open(running().withLeftRecord(STREAM, 'self').kit());

    expect(leftOf(screen)).toEqual({ how: 'self', closed: false });
    expect(actionNames(screen)).toContain('askReturn');
  });

  test('polis молчит о прогрессе — отказ, а не карточка без него', async () => {
    const kit = running().withLeftRecord(STREAM, 'self').kit();
    kit.ucs.answer(
      GetStudentProgressUcDef,
      refuse(CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' })),
    );

    expect((await open(kit)).view()).toMatchObject({
      status: 'refused',
      refusal: { code: 'SERVICE_UNAVAILABLE' },
    });
  });

  test('прогресс читается по своей записи', async () => {
    const kit = running()
      .withLeftRecord(STREAM, 'self')
      .withOwnProgress(7, 20)
      .kit();

    await open(kit);

    expect(
      callsOf(kit, 'getStudentProgress').map((call) => call.input),
    ).toEqual([{ studentId: STUDENT_RECORD }]);
  });

  test('просьба ждёт: left.pendingAt — дата подачи, «Попроситься обратно» скрыта', async () => {
    const screen = await open(
      running()
        .withLeftRecord(STREAM, 'platform', { pendingAt: RETURN_AT })
        .withOwnProgress(7, 20)
        .kit(),
    );

    expect(leftOf(screen)).toMatchObject({ pendingAt: RETURN_AT });
    expect(actionNames(screen)).not.toContain('askReturn');
    expect(actionNames(screen)).not.toContain('enroll');
  });

  test('прошлую просьбу отклонили: left.lastDecline — причина, кнопка снова есть', async () => {
    const screen = await open(
      running()
        .withLeftRecord(STREAM, 'self', {
          lastDecline: { at: RETURN_AT, reason: 'Поток ушёл вперёд' },
        })
        .withOwnProgress(7, 20)
        .kit(),
    );

    expect(leftOf(screen)).toEqual({
      how: 'self',
      progress: { completed: 7, total: 20 },
      closed: false,
      lastDecline: 'Поток ушёл вперёд',
    });
    expect(actionNames(screen)).toContain('askReturn');
  });

  test.each(['completed', 'archived'] as const)(
    'поток %s: left.closed, прогресс не читается, кнопки нет',
    async (status) => {
      const kit = running({ status })
        .withLeftRecord(STREAM, 'self')
        .withOwnProgress(7, 20)
        .kit();

      const screen = await open(kit);

      expect(leftOf(screen)).toEqual({ how: 'self', closed: true });
      expect(callsOf(kit, 'getStudentProgress')).toEqual([]);
      expect(actionNames(screen)).not.toContain('askReturn');
      expect(actionNames(screen)).not.toContain('enroll');
    },
  );

  test('поток в наборе: left нет, признак leftInEnrollment, «Записаться» как у новичка (SC-9)', async () => {
    const screen = await open(
      new StreamsWorld()
        .withStream(streamOf(1))
        .withLeftRecord(STREAM, 'self')
        .withOwnProgress(0, 20)
        .kit(),
    );

    expect(leftOf(screen)).toBeUndefined();
    expect(screen.view().data).toMatchObject({ leftInEnrollment: true });
    expect(actionOf(screen, 'enroll')?.availability).toEqual({
      kind: 'available',
    });
    expect(actionNames(screen)).not.toContain('askReturn');
  });

  test.each([
    ['записи нет', (world: StreamsWorld) => world],
    ['живая запись', (world: StreamsWorld) => world.withActive(VIEWER, STREAM)],
  ] as const)(
    'поток в наборе, %s: признака leftInEnrollment нет',
    async (_, seed) => {
      const screen = await open(
        seed(new StreamsWorld().withStream(streamOf(1))).kit(),
      );

      expect('leftInEnrollment' in (screen.view().data as object)).toBe(false);
    },
  );

  test('ушёл из идущего потока: признака leftInEnrollment нет, строки ухода — в left', async () => {
    const screen = await open(
      running().withLeftRecord(STREAM, 'self').withOwnProgress(7, 20).kit(),
    );

    expect('leftInEnrollment' in (screen.view().data as object)).toBe(false);
  });

  test('живая запись: left нет', async () => {
    const screen = await open(
      running().withActive(VIEWER, STREAM).withOwnProgress(7, 20).kit(),
    );

    expect(leftOf(screen)).toBeUndefined();
    expect(actionNames(screen)).not.toContain('askReturn');
  });

  test('«📨 Попроситься обратно» — переход на подтверждение этого потока', async () => {
    const screen = await open(
      running().withLeftRecord(STREAM, 'self').withOwnProgress(7, 20).kit(),
    );

    const outcome = await screen.act({
      action: 'askReturn',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual(
      movedTo('returnRequestConfirm', { streamId: STREAM }),
    );
  });
});

describe('карточка потока — «Что дальше?» выпускника', () => {
  test('завершённая запись этого потока: canChooseNext в данных, «🤔 Что дальше?» доступна', async () => {
    const screen = await open(world().withRecord(STREAM, 'advanced').kit());

    expect(screen.view().data).toMatchObject({ canChooseNext: true });
    expect(actionOf(screen, 'chooseNext')).toMatchObject({
      availability: { kind: 'available' },
    });
  });

  test.each(['active', 'abandoned', 'declined'] as const)(
    'запись %s: canChooseNext false — «🤔 Что дальше?» скрыта до завершения потока',
    async (status) => {
      const screen = await open(world().withRecord(STREAM, status).kit());

      expect(screen.view().data).toMatchObject({
        canChooseNext: false,
      });
      expect(actionNames(screen)).not.toContain('chooseNext');
    },
  );

  test('отказ чтения своей записи — как «записи нет»: карточка открыта, действия нет', async () => {
    const kit = world().withRecord(STREAM, 'advanced').kit();
    kit.ucs.answer(
      GetStudentInStreamUcDef,
      refuse(
        CoreErrors.ACCESS_DENIED.make({ rule: 'allowAll', denyMessage: 'Нет' }),
      ),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect(screen.view().data).toMatchObject({
      canChooseNext: false,
    });
    expect(actionNames(screen)).not.toContain('chooseNext');
  });

  test('«🤔 Что дальше?» — переход на «Что дальше?» этого потока', async () => {
    const screen = await open(world().withRecord(STREAM, 'advanced').kit());

    const outcome = await screen.act({
      action: 'chooseNext',
      revision: 1,
      trace,
    });

    expect(outcome).toEqual(movedTo('streamNext', { streamId: STREAM }));
  });
});

/** Поток набора, который правит человек: оба признака правки включены. */
const editable = (extra: Parameters<typeof streamOf>[1] = {}) =>
  new StreamsWorld().withStream(
    streamOf(1, {
      canEditDescription: true,
      canEditEnrollment: true,
      ...extra,
    }),
  );

/** Ответ query слова: слово из мира либо отказ (право читать слово тест не пересчитывает). */
const withKeyQuery = (
  world: StreamsWorld,
  refusal?: Parameters<typeof refuse>[0],
) => {
  const kit = world.kit();
  kit.ucs.answer(GetStreamEnrollmentKeyUcDef, (call) => {
    if (refusal !== undefined) return refuse(refusal);
    const key = world.keys.get((call.input as { streamId: string }).streamId);
    return ok(key === undefined ? {} : { enrollmentKey: key });
  });
  return kit;
};

const KEY = 'зимний-набор';

const INVITE = 'https://t.me/+schoolStudentsInvite';

/** Нет ли в данных карточки поля ссылки в группу. */
const hasInvite = (screen: Opened): boolean =>
  'groupInviteUrl' in (screen.view().data as object);

describe('карточка потока — «👥 Войти в группу»', () => {
  // Ссылку отдаёт `getGroupInvite` только тому, у кого есть основание;
  // карточка добавляет своё условие: кнопка — у своей живой записи этого потока.
  // Основания и ссылку школы экран не пересчитывает: во всех сценариях мир
  // отвечает ссылкой, а поле решает только запись человека.
  test('своя живая запись этого потока и ссылка пришла: groupInviteUrl в данных', async () => {
    const kit = world()
      .withGroupInvite(INVITE)
      .withRecord(STREAM, 'active')
      .withActive(VIEWER, STREAM)
      .kit();

    const screen = await open(kit);

    expect(screen.view().data).toMatchObject({ groupInviteUrl: INVITE });
    expect(callsOf(kit, 'getGroupInvite').map((call) => call.input)).toEqual([
      {},
    ]);
  });

  test('живая запись есть, ссылка не пришла: поля нет', async () => {
    const screen = await open(world().withActive(VIEWER, STREAM).kit());

    expect(hasInvite(screen)).toBe(false);
  });

  test('запись без живой (выпускник): кнопки нет даже при пришедшей ссылке', async () => {
    const screen = await open(
      world().withGroupInvite(INVITE).withRecord(STREAM, 'advanced').kit(),
    );

    expect(hasInvite(screen)).toBe(false);
    expect(JSON.stringify(screen.view())).not.toContain(INVITE);
  });

  test('гость без записи: кнопки нет даже при пришедшей ссылке', async () => {
    const screen = await open(world().withGroupInvite(INVITE).kit());

    expect(hasInvite(screen)).toBe(false);
    expect(JSON.stringify(screen.view())).not.toContain(INVITE);
  });
});

describe('карточка потока — слово потока', () => {
  test('вправе править, слово задано: слово в данных, query зван один раз с потоком', async () => {
    const kit = withKeyQuery(
      editable().withKeyedStream(1, KEY, {
        canEditDescription: true,
        canEditEnrollment: true,
      }),
    );

    const screen = await open(kit, MENTOR);

    expect(screen.view().data).toMatchObject({
      requiresEnrollmentKey: true,
      enrollmentKey: KEY,
    });
    expect(callsOf(kit, 'getStreamEnrollmentKey').map((c) => c.input)).toEqual([
      { streamId: STREAM },
    ]);
  });

  test('вправе править, слова нет: ключа в данных нет, признак false', async () => {
    const kit = withKeyQuery(editable());

    const screen = await open(kit, MENTOR);

    expect(screen.view().data).toMatchObject({ requiresEnrollmentKey: false });
    expect('enrollmentKey' in (screen.view().data as object)).toBe(false);
    expect(callsOf(kit, 'getStreamEnrollmentKey')).toHaveLength(1);
  });

  test('только описание правится (идущий поток): слово тоже читается', async () => {
    const world = editable({
      status: 'active',
      isEnrolling: false,
      canEditEnrollment: false,
    }).withKeyedStream(1, KEY, {
      status: 'active',
      isEnrolling: false,
      canEditDescription: true,
    });
    const screen = await open(withKeyQuery(world), MENTOR);

    expect(screen.view().data).toMatchObject({ enrollmentKey: KEY });
  });

  test('без права править: query не зван, в данных признак, а слова нет', async () => {
    const kit = withKeyQuery(new StreamsWorld().withKeyedStream(1, KEY));

    const screen = await open(kit);

    expect(callsOf(kit, 'getStreamEnrollmentKey')).toEqual([]);
    expect(screen.view().data).toMatchObject({ requiresEnrollmentKey: true });
    expect('enrollmentKey' in (screen.view().data as object)).toBe(false);
    expect(JSON.stringify(screen.view())).not.toContain(KEY);
  });

  test('отказ query у вправе править — не фатален: карточка открыта, слова нет', async () => {
    const world = editable().withKeyedStream(1, KEY, {
      canEditDescription: true,
      canEditEnrollment: true,
    });
    const kit = withKeyQuery(
      world,
      CoreErrors.ACCESS_DENIED.make({ rule: 'canEdit', denyMessage: 'Нет' }),
    );

    const screen = await open(kit, MENTOR);

    expect(screen.view().status).toBe('ready');
    expect('enrollmentKey' in (screen.view().data as object)).toBe(false);
  });
});

describe('карточка потока — «✏️ Изменить»', () => {
  test.each([
    ['правится только набор', { canEditDescription: false }],
    [
      'правится только описание',
      { status: 'active', isEnrolling: false, canEditEnrollment: false },
    ],
  ] as const)('%s: кнопка «✏️ Изменить»', async (_name, extra) => {
    const screen = await open(withKeyQuery(editable(extra)), MENTOR);

    expect(actionNames(screen)).toContain('edit');
  });

  test('организатор школы: правка есть, управления потоком (запуск, завершение, архив) нет', async () => {
    const world = editable({ canManage: false, canActivate: false });

    const screen = await open(withKeyQuery(world), MENTOR);

    expect(actionNames(screen)).toContain('edit');
    expect(actionNames(screen)).not.toContain('activate');
    expect(actionNames(screen)).not.toContain('myStreams');
  });

  test('«✏️ Изменить» — переход на правку этого потока', async () => {
    const screen = await open(withKeyQuery(editable()), MENTOR);

    expect(await screen.act({ action: 'edit', revision: 1, trace })).toEqual(
      movedTo('streamEdit', { streamId: STREAM }),
    );
  });
});

describe('карточка потока — «📨 Заявки»', () => {
  const requestOf = (i: number) => ({
    studentId: `00000000-0000-4000-8000-0000000e${String(i).padStart(4, '0')}`,
    userId: `00000000-0000-4000-8000-0000000a${String(i + 100).padStart(4, '0')}`,
    requestedAt: Date.UTC(2026, 9, 5, 9, i),
  });
  const many = (count: number) =>
    Array.from({ length: count }, (_, i) => requestOf(i + 1));

  /** Ментор потока: управляет и решает заявки (`canDecideRequests`). */
  const mentorWorld = (count: number) =>
    managed({ canDecideRequests: true }).withRequests(STREAM, many(count));

  const requestsCountOf = (screen: Opened) =>
    (screen.view().data as { requestsCount?: number }).requestsCount;

  test('ментор, заявок 3: в данных requestsCount 3, «Заявки» доступна, список читается один раз с потоком карточки', async () => {
    const kit = mentorWorld(3).kit();

    const screen = await open(kit, MENTOR);

    expect(requestsCountOf(screen)).toBe(3);
    expect(actionOf(screen, 'requests')?.availability).toEqual({
      kind: 'available',
    });
    expect(
      callsOf(kit, 'listEnrollmentRequests').map((call) => call.input),
    ).toEqual([{ streamId: STREAM }]);
  });

  test('ментор, заявок нет: requestsCount нет, кнопка скрыта', async () => {
    const screen = await open(mentorWorld(0).kit(), MENTOR);

    expect(requestsCountOf(screen)).toBeUndefined();
    expect(actionNames(screen)).not.toContain('requests');
  });

  test('модератор (canManage true, canDecideRequests false): список не читается, поля и кнопки нет', async () => {
    const kit = managed().withRequests(STREAM, many(2)).kit();

    const screen = await open(kit, MENTOR);

    expect(callsOf(kit, 'listEnrollmentRequests')).toEqual([]);
    expect(requestsCountOf(screen)).toBeUndefined();
    expect(actionNames(screen)).not.toContain('requests');
  });

  test('отказ чтения списка у ментора: поля и кнопки нет, карточка открыта', async () => {
    const kit = mentorWorld(3).kit();
    kit.ucs.answer(
      ListEnrollmentRequestsUcDef,
      refuse(
        CoreErrors.ACCESS_DENIED.make({
          rule: 'canDecideRequests',
          denyMessage: 'Нет',
        }),
      ),
    );

    const screen = await open(kit, MENTOR);

    expect(screen.view().status).toBe('ready');
    expect(requestsCountOf(screen)).toBeUndefined();
    expect(actionNames(screen)).not.toContain('requests');
  });

  test('«📨 Заявки» — переход на список заявок этого потока', async () => {
    const screen = await open(mentorWorld(2).kit(), MENTOR);

    expect(
      await screen.act({ action: 'requests', revision: 1, trace }),
    ).toEqual(movedTo('enrollmentRequests', { streamId: STREAM }));
  });
});

describe('карточка потока — двери без параметров', () => {
  test.each([
    ['myStreams', movedTo('mentorStreams', {})],
    ['mainMenu', { kind: 'exited', exit: 'mainMenu' }],
  ] as const)('дверь «%s» → экран', async (action, expected) => {
    const screen = await open(managed().kit(), MENTOR);

    expect(await screen.act({ action, revision: 1, trace })).toEqual(expected);
  });
});

describe('карточка потока — записи в polis', () => {
  test('«📒 Записи в polis» — только тому, кто решает заявки, то есть ментору потока', async () => {
    const mine = await open(managed({ canDecideRequests: true }).kit(), MENTOR);
    const other = await open(managed().kit(), MENTOR);

    expect(actionNames(mine)).toContain('records');
    expect(actionNames(other)).not.toContain('records');
  });

  test.each([
    ['учится', 'active', 'active', true],
    ['ушёл', 'active', 'abandoned', true],
    ['закончил', 'completed', 'advanced', true],
    ['ждёт решения по заявке', 'active', 'requested', false],
    ['поток ещё в наборе', 'enrollment', 'enrolled', false],
  ] as const)('«📒 Мои записи в polis»: %s', async (_, status, own, seen) => {
    const world = new StreamsWorld()
      .withStream(streamOf(1, { status, isEnrolling: status === 'enrollment' }))
      .withRecord(STREAM, own);

    const screen = await open(world.kit(), VIEWER);

    expect(actionNames(screen).includes('ownReports')).toBe(seen);
  });

  test('«Мои записи в polis» ведут студента на его экран, «Записи в polis» ментора — на экран потока', async () => {
    const own = new StreamsWorld()
      .withStream(streamOf(1, { status: 'active', isEnrolling: false }))
      .withRecord(STREAM, 'active');
    const mine = await open(own.kit(), VIEWER);
    const mentors = await open(
      managed({ canDecideRequests: true }).kit(),
      MENTOR,
    );

    expect(
      await mine.act({ action: 'ownReports', revision: 1, trace }),
    ).toEqual(movedTo('studentReports', { streamId: STREAM }));
    expect(
      await mentors.act({ action: 'records', revision: 1, trace }),
    ).toEqual(movedTo('streamRecords', { streamId: STREAM }));
  });
});
