import { describe, expect, test } from 'bun:test';
import { ProjectErrors } from '@o-scl/domain/projects/contract';
import {
  CompleteStreamUcDef,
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
import { RuntimeKit, requestTrace } from 'dmg-ui/testing/fixtures';
import { streamsCodes } from '../streams-codes';
import { COMMUNITY_URL } from '../streams-test-set.test-kit';
import {
  MENTOR,
  refuse,
  streamId,
  streamOf,
  subjectContext,
} from '../streams-world.test-kit';

// Задача ментора «поток можно завершить» в «На мне» (вклад потоков в
// место «вид задачи»): показ — по `getStream` (право и поток идёт — `canComplete`,
// «кто мешает» пуст — `completionBlockers`, D-72) и числу студентов
// (`getStreamMembers`: записи без заявок, ушедшие — тоже). Задачи нет — нельзя
// завершить, мешают, потока нет или `refs` не по схеме; прочий отказ чтения
// потока — дефект. «✅ Завершить» — `completeStream` с подтверждением карточки
// потока; мешают снова, держат открытые дела или поток уже завершён — заметка отказа, «На мне»
// перечитаны. «📋 К потоку» — карточка потока. Тексты карточки и «Новой
// задачи» держит снимок карточек бота.

const STREAM = streamId(1);
const TITLE = 'Поток 1';
const REFS = { streamId: STREAM } as const;

const trace = requestTrace('r-act');

/** Запись состава потока — как в выходе `getStreamMembers`. */
const member = (n: number, status: 'advanced' | 'abandoned') => ({
  studentId: `00000000-0000-4000-8000-0000000e${String(n).padStart(4, '0')}`,
  userId: `00000000-0000-4000-8000-0000000c${String(n).padStart(4, '0')}`,
  status,
  neverStarted: false,
  inProgress: false,
});

/** Поток идёт, ментор вправе завершить; мешающих по умолчанию нет. */
const completable = (withoutOutcome: string[] = [], requests = 0) =>
  streamOf(1, {
    title: TITLE,
    status: 'active',
    isEnrolling: false,
    canManage: true,
    canComplete: true,
    completionBlockers: { withoutOutcome, requests },
  });

/**
 * Мир задачи: поток можно завершить; трое с итогом, один ушёл. Завершение
 * переводит поток в завершённые — дальше чтение отдаёт его без права
 * завершения и состава «кто мешает», как домен.
 */
const kitOf = (refs: Readonly<Record<string, string>> = REFS) => {
  const kit = new RuntimeKit(
    TaskCaseHost.codes(
      { kind: STREAM_TASK_KINDS.completable, refs },
      streamsCodes({
        communityUrl: COMMUNITY_URL,
        schoolTimeZone: 'Asia/Oral',
      }),
      [PeerReviewUiModuleDef, LearningUiModuleDef, MentoringUiModuleDef],
    ),
  );
  let running = true;
  kit.ucs.answer(GetStreamUcDef, () =>
    ok(
      running
        ? completable()
        : streamOf(1, {
            title: TITLE,
            status: 'completed',
            isEnrolling: false,
            canManage: true,
            canArchive: true,
          }),
    ),
  );
  kit.ucs.answer(GetStreamMembersUcDef, () =>
    ok(
      streamMembersOf({
        mentorId: MENTOR,
        students: [
          member(1, 'advanced'),
          member(2, 'advanced'),
          member(3, 'advanced'),
          member(4, 'abandoned'),
        ],
      }),
    ),
  );
  kit.ucs.answer(CompleteStreamUcDef, () => {
    running = false;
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

const faultsOf = (kit: RuntimeKit) =>
  kit.faults.map(({ error }) => (error as Error).message);

const callsOf = (kit: RuntimeKit, uc: string) =>
  kit.ucs.calls.filter((call) => call.uc === uc).map((call) => call.input);

const act = (
  screen: Opened,
  variant: 'complete' | 'toStream',
  extra: { confirmed?: boolean } = {},
) =>
  screen.act({
    action: `completableTask.${variant}`,
    revision: 1,
    trace,
    ...extra,
  });

describe('задача «поток можно завершить» в «На мне» — показ', () => {
  test('поток идёт, никто не мешает: данные — поток и число студентов с ушедшими; варианты «Завершить» и «К потоку»; строки «⏳ Ждёт» нет (take пуст — решение A, SC-5 шаг 2), о ком — нет', async () => {
    const kit = kitOf();

    const screen = await open(kit);

    expect(caseOf(screen)).toEqual({
      plug: 'completableTask',
      key: STREAM_TASK_KINDS.completable,
      variants: [
        { action: 'completableTask.complete' },
        { action: 'completableTask.toStream' },
      ],
      given: { refs: REFS },
      take: {},
      data: { streamId: STREAM, streamTitle: TITLE, students: 4 },
    });
    expect(callsOf(kit, 'getStream')).toEqual([{ streamId: STREAM }]);
    expect(callsOf(kit, 'getStreamMembers')).toEqual([{ streamId: STREAM }]);
  });

  test.each([
    {
      when: 'мешающие появились (вернули студента)',
      stream: completable([MENTOR]),
    },
    {
      when: 'мешающие появились (подана заявка)',
      stream: completable([], 1),
    },
    {
      when: 'права нет (ментора потока сменили, задача прежнего ещё открыта)',
      stream: streamOf(1, { status: 'active', isEnrolling: false }),
    },
    {
      when: 'поток уже завершён',
      stream: streamOf(1, {
        status: 'completed',
        isEnrolling: false,
        canManage: true,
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
      'completableTask: отказ чтения потока SERVER_INTERNAL',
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

  test('отказ чтения состава (сведения рядом с задачей, D-OS-19 п. 3) — карточка есть без числа студентов; броска нет', async () => {
    const kit = kitOf();
    kit.ucs.answer(
      GetStreamMembersUcDef,
      refuse(CoreErrors.SERVER_INTERNAL.make()),
    );

    const screen = await open(kit);

    expect(screen.view().status).toBe('ready');
    expect(faultsOf(kit)).toEqual([]);
    expect(caseOf(screen)?.data).toEqual({
      streamId: STREAM,
      streamTitle: TITLE,
    });
  });
});

describe('задача «поток можно завершить» в «На мне» — варианты', () => {
  test('«Завершить» — сначала подтверждение (то же, что у карточки потока), UC не вызван', async () => {
    const kit = kitOf();
    const screen = await open(kit);

    const asked = await act(screen, 'complete');

    const { confirm } = StreamCardScreenDef.actions.complete;
    expect(confirm).toBeDefined();
    expect<unknown>(asked).toEqual({ kind: 'confirm', ...confirm });
    expect(callsOf(kit, 'completeStream')).toEqual([]);
  });

  test('«Завершить» → «Да» — completeStream по потоку, заметка итога; задача ушла с экрана', async () => {
    const kit = kitOf();
    const screen = await open(kit);

    const outcome = await act(screen, 'complete', { confirmed: true });

    expect(callsOf(kit, 'completeStream')).toEqual([{ streamId: STREAM }]);
    expect(outcome).toEqual({
      kind: 'stayed',
      revision: 2,
      note: '🏁 Поток «Поток 1» завершён.',
    });
    expect(caseOf(screen)).toBeUndefined();
  });

  test.each<{ when: string; error: DomainError }>([
    {
      when: 'пока задача висела, вернули студента или подана заявка',
      error: StreamErrors.STUDENTS_IN_PROGRESS.make({
        pending: [{ userId: MENTOR, status: 'requested' }],
      }),
    },
    {
      when: 'поток уже завершён другим',
      error: StreamErrors.NOT_ACTIVE.make(),
    },
  ])(
    'устаревшая задача: $when — отказ пойман, заметка — текст отказа, экран «На мне» перечитан',
    async ({ error }) => {
      const kit = kitOf();
      const screen = await open(kit);
      kit.ucs.answer(GetStreamUcDef, () =>
        ok(streamOf(1, { status: 'completed', isEnrolling: false })),
      );
      kit.ucs.answer(CompleteStreamUcDef, refuse(error));

      const outcome = await act(screen, 'complete', { confirmed: true });

      expect(outcome).toEqual({
        kind: 'stayed',
        revision: 2,
        note: StreamErrors[
          error.code === StreamErrors.NOT_ACTIVE.code
            ? 'NOT_ACTIVE'
            : 'STUDENTS_IN_PROGRESS'
        ].label,
      });
      expect(caseOf(screen)).toBeUndefined();
    },
  );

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
    'поток держит $holds — заметка о нём, задача на месте',
    async ({ error, note }) => {
      const kit = kitOf();
      const screen = await open(kit);
      kit.ucs.answer(CompleteStreamUcDef, refuse(error));

      const outcome = await act(screen, 'complete', { confirmed: true });

      expect(outcome).toEqual({ kind: 'stayed', revision: 2, note });
      expect(caseOf(screen)).toBeDefined();
    },
  );

  test('«К потоку» — карточка этого потока, UC не вызван', async () => {
    const kit = kitOf();
    const screen = await open(kit);
    const before = kit.ucs.calls.length;

    const outcome = await act(screen, 'toStream');

    expect(outcome).toEqual(movedTo('streamCard', { streamId: STREAM }));
    expect(kit.ucs.calls).toHaveLength(before);
  });
});
