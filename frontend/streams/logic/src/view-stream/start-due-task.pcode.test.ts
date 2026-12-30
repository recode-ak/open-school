import { describe, expect, test } from 'bun:test';
import {
  ActivateStreamUcDef,
  GetStreamMembersUcDef,
  GetStreamUcDef,
  STREAM_TASK_KINDS,
  StreamErrors,
} from '@o-scl/domain/stream/contract';
import { streamMembersOf } from '@o-scl/domain/stream/testing';
import { ServiceSilent } from '@o-scl/fe-app';
import { movedTo, TaskCaseHost } from '@o-scl/fe-app/testing';
import {
  LearningUiModuleDef,
  MentoringUiModuleDef,
  MyTasksScreenDef,
  PeerReviewUiModuleDef,
  StreamCardScreenDef,
} from '@o-scl/ui';
import { CoreErrors, type DomainError, ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { streamsCodes } from '../streams-codes';
import { COMMUNITY_URL } from '../streams-test-set.test-kit';
import {
  MENTOR,
  refuse,
  START,
  streamId,
  streamOf,
  subjectContext,
} from '../streams-world.test-kit';
import { StartDueTaskPlugCode } from './start-due-task.pcode';

// Задача ментора «пора запустить поток» в «На мне» (вклад потоков в место
// «вид задачи»): показ — по `getStream` (право запуска `canActivate` и признак
// «пора» `startDue` — домен, D-72) и числу записанных (`getStreamMembers`,
// записи «живые»). Задачи нет — поток нельзя запустить, ещё не пора, потока
// нет или `refs` не по схеме; прочий отказ чтения — дефект. День и время
// старта — по зоне школы: так же на экране и в «Новой задаче». «🚀 Запустить» —
// `activateStream` с подтверждением карточки потока; поток уже запущен —
// заметка отказа, экран «На мне» перечитан. «📋 К потоку» — карточка потока.
// Тексты карточки и «Новой задачи» держит снимок карточек бота.

const STREAM = streamId(1);
const TITLE = 'Поток 1';
const REFS = { streamId: STREAM } as const;
const SCHOOL_ZONE = 'Asia/Oral';

const trace = requestTrace('r-act');

/** Запись состава потока — как в выходе `getStreamMembers`. */
const member = (n: number, status: 'enrolled' | 'abandoned') => ({
  studentId: `00000000-0000-4000-8000-0000000e${String(n).padStart(4, '0')}`,
  userId: `00000000-0000-4000-8000-0000000c${String(n).padStart(4, '0')}`,
  status,
  neverStarted: true,
  inProgress: status === 'enrolled',
});

/**
 * Мир задачи: поток в наборе, ментор вправе запустить, «пора» сегодня; двое
 * записаны, один ушёл до старта. Запуск переводит поток в идущие — дальше
 * чтение потока отдаёт его без права запуска и признака «пора», как домен.
 */
const kitOf = (
  refs: Readonly<Record<string, string>> = REFS,
  startDue: 'today' | 'past' = 'today',
) => {
  const kit = new RuntimeKit(
    TaskCaseHost.codes(
      { kind: STREAM_TASK_KINDS.startDue, refs },
      streamsCodes({
        communityUrl: COMMUNITY_URL,
        schoolTimeZone: SCHOOL_ZONE,
      }),
      [PeerReviewUiModuleDef, LearningUiModuleDef, MentoringUiModuleDef],
    ),
  );
  let enrolling = true;
  kit.ucs.answer(GetStreamUcDef, () =>
    ok(
      enrolling
        ? streamOf(1, {
            title: TITLE,
            canManage: true,
            canActivate: true,
            startDue,
          })
        : streamOf(1, {
            title: TITLE,
            status: 'active',
            isEnrolling: false,
            canManage: true,
          }),
    ),
  );
  kit.ucs.answer(GetStreamMembersUcDef, () =>
    ok(
      streamMembersOf({
        mentorId: MENTOR,
        students: [
          member(1, 'enrolled'),
          member(2, 'enrolled'),
          member(3, 'abandoned'),
        ],
      }),
    ),
  );
  kit.ucs.answer(ActivateStreamUcDef, () => {
    enrolling = false;
    return ok({});
  });
  return kit;
};

const open = (kit: RuntimeKit) =>
  kit.runtime.open(
    MyTasksScreenDef.at({}),
    RuntimeKit.options(subjectContext(MENTOR)),
  );

type Opened = Awaited<ReturnType<typeof open>>;

const caseOf = (screen: Opened) => TaskCaseHost.caseOf(screen.view());

/** Сообщения сырых бросков кода экрана: отказ экрана — бросок вклада, не любой. */
const faultsOf = (kit: RuntimeKit) =>
  kit.faults.map(({ error }) => (error as Error).message);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc).map((call) => call.input);

const act = (
  screen: Opened,
  variant: 'activate' | 'toStream',
  extra: { confirmed?: boolean } = {},
) =>
  screen.act({
    action: `startDueTask.${variant}`,
    revision: 1,
    trace,
    ...extra,
  });

describe('задача «пора запустить» в «На мне» — показ', () => {
  test('поток в наборе, пора сегодня: данные — поток, старт по зоне школы, число записанных без ушедших; варианты «Запустить» и «К потоку»; ждёт со дня старта, о ком — нет', async () => {
    const kit = kitOf();

    const screen = await open(kit);

    expect(caseOf(screen)).toEqual({
      plug: 'startDueTask',
      key: STREAM_TASK_KINDS.startDue,
      variants: [
        { action: 'startDueTask.activate' },
        { action: 'startDueTask.toStream' },
      ],
      given: { refs: REFS },
      take: { since: START },
      data: {
        streamId: STREAM,
        streamTitle: TITLE,
        startDue: 'today',
        startDay: '1 окт.',
        startTime: '10:00',
        startAt: '01.10.2026 в 10:00 (UTC+5)',
        enrolled: 2,
        anyEnrolled: true,
        launchedTail: ' — студенты получили первый шаг и сообщение',
      },
    });
    expect(callsOf(kit, 'getStream')).toEqual([{ streamId: STREAM }]);
    expect(callsOf(kit, 'getStreamMembers')).toEqual([{ streamId: STREAM }]);
  });

  test('день старта прошёл — признак past в данных: заголовок «Старт … был …»', async () => {
    const screen = await open(kitOf(REFS, 'past'));

    expect(caseOf(screen)?.data).toMatchObject({ startDue: 'past' });
  });

  test('записанных нет — 0, признака «есть записанные» нет, итог запуска без «студенты получили…»', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetStreamMembersUcDef, () =>
      ok(
        streamMembersOf({
          mentorId: MENTOR,
          students: [member(3, 'abandoned')],
        }),
      ),
    );

    const screen = await open(kit);

    expect(caseOf(screen)?.data).toMatchObject({
      enrolled: 0,
      anyEnrolled: false,
      launchedTail: '',
    });
  });

  test.each([
    {
      when: 'поток нельзя запустить (не в наборе или нет права)',
      stream: streamOf(1, { status: 'active', isEnrolling: false }),
    },
    {
      when: 'вправе запустить, но ещё не пора',
      stream: streamOf(1, { canManage: true, canActivate: true }),
    },
    {
      when: 'пора, но права запуска нет (ментора потока сменили, задача прежнего ещё открыта)',
      stream: streamOf(1, {
        canManage: false,
        canActivate: false,
        startDue: 'today',
      }),
    },
  ])('$when — задачи нет: карточки нет, экран открыт', async ({ stream }) => {
    const kit = kitOf();
    kit.ucs.answer(GetStreamUcDef, () => ok(stream));

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect(caseOf(screen)).toBeUndefined();
    expect(callsOf(kit, 'getStreamMembers')).toEqual([]);
  });

  test.each<{ error: DomainError }>([
    { error: StreamErrors.NOT_FOUND.make({ streamId: STREAM }) },
    {
      error: CoreErrors.ACCESS_DENIED.make({
        rule: 'canManage',
        denyMessage: 'Запускает ментор потока',
      }),
    },
    { error: CoreErrors.UNAUTHORIZED.make({ callerKind: 'guest' }) },
  ])(
    'отказ чтения потока $error.code — задачи нет, экран открыт',
    async ({ error }) => {
      const kit = kitOf();
      kit.ucs.answer(GetStreamUcDef, refuse(error));

      const screen = await open(kit);

      expect(screen.view().status).toBe('ready');
      expect(caseOf(screen)).toBeUndefined();
    },
  );

  test('refs не по схеме вида — задачи нет, ничего не читают', async () => {
    const kit = kitOf({ streamId: 'не-uuid' });

    const screen = await open(kit);

    expect(caseOf(screen)).toBeUndefined();
    expect(kit.ucs.calls).toEqual([]);
  });

  test('прочий отказ чтения потока — дефект: экран задач отказывает целиком', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetStreamUcDef, refuse(CoreErrors.SERVER_INTERNAL.make()));

    const screen = await open(kit);

    expect(screen.view().status).toBe('refused');
    expect(faultsOf(kit)).toEqual([
      'startDueTask: отказ чтения потока SERVER_INTERNAL',
    ]);
  });

  test.each([GetStreamUcDef, GetStreamMembersUcDef])(
    'polis молчит, читая $name, — ServiceSilent с его отказом',
    async (uc) => {
      const kit = kitOf();
      const silent = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' });
      kit.ucs.answer(uc, refuse(silent));

      await open(kit);

      const [fault] = kit.faults.map(({ error }) => error);
      expect(fault).toBeInstanceOf(ServiceSilent);
      expect(fault).toMatchObject({ refusal: { code: silent.code } });
    },
  );

  test('отказ чтения состава (сведения рядом с задачей, D-OS-19 п. 3) — карточка есть без числа записанных: пояснение общее, итог запуска с хвостом; броска нет', async () => {
    const kit = kitOf();
    kit.ucs.answer(
      GetStreamMembersUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect(faultsOf(kit)).toEqual([]);
    const data = caseOf(screen)?.data;
    expect(data).toMatchObject({
      anyEnrolled: true,
      launchedTail: ' — студенты получили первый шаг и сообщение',
    });
    expect(data).not.toHaveProperty('enrolled');
  });

  test('хозяин места — уведомление: те же данные без контекста человека — день и время старта по зоне школы', async () => {
    const stub = new ReadStub()
      .answer(
        GetStreamUcDef,
        ok(
          streamOf(1, {
            canManage: true,
            canActivate: true,
            startDue: 'today',
          }),
        ),
      )
      .answer(
        GetStreamMembersUcDef,
        ok(streamMembersOf({ mentorId: MENTOR, students: [] })),
      );

    const loaded = await new StartDueTaskPlugCode(SCHOOL_ZONE).load({
      host: 'notification',
      given: { refs: REFS },
      read: stub.read,
    });

    expect(loaded?.data).toMatchObject({
      startDay: '1 окт.',
      startTime: '10:00',
    });
  });
});

describe('задача «пора запустить» в «На мне» — варианты', () => {
  test('«Запустить» — сначала подтверждение (то же, что у карточки потока), UC не вызван', async () => {
    const kit = kitOf();
    const screen = await open(kit);

    const asked = await act(screen, 'activate');

    const { confirm } = StreamCardScreenDef.actions.activate;
    expect(confirm).toBeDefined();
    expect<unknown>(asked).toEqual({ kind: 'confirm', ...confirm });
    expect(callsOf(kit, 'activateStream')).toEqual([]);
  });

  test('«Запустить» → «Да» — activateStream по потоку, заметка итога; задача ушла с экрана', async () => {
    const kit = kitOf();
    const screen = await open(kit);

    const outcome = await act(screen, 'activate', { confirmed: true });

    expect(callsOf(kit, 'activateStream')).toEqual([{ streamId: STREAM }]);
    expect(outcome).toEqual({
      kind: 'stayed',
      revision: 2,
      note: '🚀 Поток «Поток 1» запущен — студенты получили первый шаг и сообщение.',
    });
    expect(caseOf(screen)).toBeUndefined();
  });

  test('записанных нет — заметка итога без «студенты получили…»', async () => {
    const kit = kitOf();
    kit.ucs.answer(GetStreamMembersUcDef, () =>
      ok(streamMembersOf({ mentorId: MENTOR, students: [] })),
    );
    const screen = await open(kit);

    const outcome = await act(screen, 'activate', { confirmed: true });

    expect(outcome).toMatchObject({ note: '🚀 Поток «Поток 1» запущен.' });
  });

  test('поток уже запущен другим (устаревшая задача) — отказ NOT_ENROLLING пойман: заметка — текст отказа, экран «На мне» перечитан, задачи нет', async () => {
    const kit = kitOf();
    const screen = await open(kit);
    kit.ucs.answer(GetStreamUcDef, () =>
      ok(streamOf(1, { status: 'active', isEnrolling: false })),
    );
    kit.ucs.answer(
      ActivateStreamUcDef,
      refuse(StreamErrors.NOT_ENROLLING.make()),
    );

    const outcome = await act(screen, 'activate', { confirmed: true });

    expect(outcome).toEqual({
      kind: 'stayed',
      revision: 2,
      note: StreamErrors.NOT_ENROLLING.label,
    });
    expect(caseOf(screen)).toBeUndefined();
  });

  test('«К потоку» — карточка этого потока, UC не вызван', async () => {
    const kit = kitOf();
    const screen = await open(kit);
    const before = kit.ucs.calls.length;

    const outcome = await act(screen, 'toStream');

    expect(outcome).toEqual(movedTo('streamCard', { streamId: STREAM }));
    expect(kit.ucs.calls).toHaveLength(before);
  });
});
