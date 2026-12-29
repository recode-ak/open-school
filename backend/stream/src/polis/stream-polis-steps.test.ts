import { describe, expect, it } from 'bun:test';
import { PolisErrors } from '@o-scl/domain/polis/contract';
import { ProjectErrors } from '@o-scl/domain/projects/contract';
import type { StreamPolisStep } from '@o-scl/domain/stream';
import {
  CoreErrors,
  type DomainError,
  type OperationRef,
  SystemCaller,
} from 'dmg-core';
import { ModuleFacades, Trace } from 'dmg-core/app';
import { testUuid } from 'dmg-core/testing';
import { PolisStub } from './polis-stub.fixture';
import { StreamPolisSteps } from './stream-polis-steps';

// Что значит ответ polis на шаг: сделано, отказ или молчание. Какие шаги —
// `student-polis-steps.test.ts` домена.

const polisId = testUuid(1);
const personId = testUuid(2);
const periodId = testUuid(3);
const MENTOR = testUuid(4);
const projectId = testUuid(5);
const REF: OperationRef = { kind: 'job', module: 'stream', name: 'тест' };
const TRACE = Trace.forJob({ name: 'тест' });

const steps = {
  enterPolis: {
    name: 'enterPolis',
    by: MENTOR,
    input: { polisId, basis: 'Ведёт' },
  },
  joinPolis: { name: 'joinPolis', by: personId, input: { polisId, periodId } },
  addParticipant: {
    name: 'addParticipant',
    by: MENTOR,
    input: { polisId, personId, periodId },
  },
  leaveParticipation: {
    name: 'leaveParticipation',
    by: personId,
    input: { polisId, periodId },
  },
  endParticipation: {
    name: 'endParticipation',
    input: { polisId, personId, periodId, basis: 'Без занятий' },
  },
  setOutcome: {
    name: 'setOutcome',
    by: MENTOR,
    input: { polisId, personId, outcome: 'Пройден' },
  },
  foundPolis: {
    name: 'foundPolis',
    by: MENTOR,
    input: {
      polisId,
      parentId: testUuid(6),
      kind: 'project',
      name: 'Поток',
      leaderId: MENTOR,
      basis: 'Поток открыт в школе',
      ownerApp: 'open-school',
    },
  },
  createProject: {
    name: 'createProject',
    by: MENTOR,
    input: { projectId, polisId, name: 'Поток', result: 'Пройден модуль' },
  },
  openEnrollment: { name: 'openEnrollment', by: MENTOR, input: { polisId } },
  closeEnrollment: { name: 'closeEnrollment', by: MENTOR, input: { polisId } },
  completeProject: {
    name: 'completeProject',
    by: MENTOR,
    input: { projectId, words: 'Поток завершён' },
  },
  openAppTask: {
    name: 'openAppTask',
    input: {
      kind: 'study.lesson',
      key: 'урок',
      text: 'Урок «Вёрстка шапки»',
      refs: {},
      personIds: [personId],
      polisId,
    },
  },
  closeAppTask: {
    name: 'closeAppTask',
    input: { kind: 'study.lesson', key: 'урок', outcome: 'done' },
  },
  stopProject: {
    name: 'stopProject',
    input: { projectId, reason: 'Ушёл сам' },
  },
  addGoal: {
    name: 'addGoal',
    input: { goalId: testUuid(7), projectId, name: 'Лендинг', result: 'Готов' },
  },
  startGoal: { name: 'startGoal', input: { projectId } },
} satisfies Record<string, StreamPolisStep>;
/** Человек, от чьего имени сделан шаг. */
const by = (subjectId: string) => ({ kind: 'user' as const, subjectId });
type Name = keyof typeof steps;
/** Отказ с кодом: остальное шагам не важно. */
const refusal = ({ code }: { code: string }): DomainError =>
  ({ code, kind: 'conflict', label: 'Отказ' }) as DomainError;

/** Тот же код, но поля школе незнакомы: ядро отдаёт его внутри своего (D-181). */
const unknown = ({ code }: { code: string }) =>
  CoreErrors.SERVICE_REFUSED.make({ service: 'polis', code });

const perform = (polis: PolisStub, ...names: Name[]) =>
  performTo(undefined, polis, ...names);
const performTo = async (
  decisive: Name | undefined,
  polis: PolisStub,
  ...names: Name[]
) => {
  const facades = new ModuleFacades([polis.facade, polis.projects]);
  const caller = new SystemCaller(REF);
  return new StreamPolisSteps((def, input, by) =>
    facades.call(def, input, new SystemCaller(REF, by?.person()), TRACE),
  ).perform(
    names.map((name) => steps[name]),
    caller,
    { decisive },
  );
};

describe('StreamPolisSteps', () => {
  it('шаги идут по порядку, каждый — от своего человека', async () => {
    const polis = new PolisStub();

    expect(await perform(polis, 'enterPolis', 'setOutcome')).toEqual({
      kind: 'done',
    });
    expect(
      polis.facade.received.map(({ def, caller }) => [
        def.name,
        caller.person()?.toLog(),
      ]),
    ).toEqual([
      ['enterPolis', by(MENTOR)],
      ['setOutcome', by(MENTOR)],
    ]);
  });

  it('шаг без человека делает само приложение', async () => {
    const polis = new PolisStub();

    await perform(polis, 'endParticipation');

    expect(polis.facade.received[0]?.caller.person()).toBeUndefined();
  });

  it.each([
    ['enterPolis', PolisErrors.ORGANIZER_ALREADY],
    ['joinPolis', PolisErrors.PERIOD_ID_TAKEN],
    ['addParticipant', PolisErrors.PERIOD_ID_TAKEN],
    ['leaveParticipation', PolisErrors.PERIOD_ENDED],
    ['endParticipation', PolisErrors.PERIOD_ENDED],
    ['setOutcome', PolisErrors.OUTCOME_SAME],
    ['foundPolis', PolisErrors.ID_TAKEN],
    ['createProject', ProjectErrors.ID_TAKEN],
    ['addGoal', ProjectErrors.ID_TAKEN],
    ['startGoal', ProjectErrors.GOAL_WRONG_STATE],
    ['openEnrollment', PolisErrors.ENROLLMENT_OPEN],
    ['closeEnrollment', PolisErrors.ENROLLMENT_CLOSED],
  ] as const)(
    '%s: «уже так», и с незнакомыми полями — сделано',
    async (name, error) => {
      for (const refused of [refusal(error), unknown(error)]) {
        const polis = new PolisStub().refuse(name, refused);

        expect(await perform(polis, name)).toEqual({ kind: 'done' });
      }
    },
  );

  it.each([
    ['завершён — сделано', 'completed', 'done'],
    ['остановлен — отказ', 'stopped', 'refused'],
  ] as const)('completeProject: проект уже %s', async (_, state, kind) => {
    const error = ProjectErrors.CLOSED.make({ state });
    const polis = new PolisStub().refuse('completeProject', error);

    expect(await perform(polis, 'completeProject')).toMatchObject({ kind });
  });

  it.each([
    ['остановлен — сделано', 'stopped', 'done'],
    ['завершён — отказ', 'completed', 'refused'],
  ] as const)('stopProject: проект уже %s', async (_, state, kind) => {
    const error = ProjectErrors.CLOSED.make({ state });
    const polis = new PolisStub().refuse('stopProject', error);

    expect(await perform(polis, 'stopProject')).toMatchObject({ kind });
  });

  it.each(['completeProject', 'stopProject'] as const)(
    '%s: проект закрыт, а чем — незнакомо: отказ',
    async (name) => {
      const error = unknown(ProjectErrors.CLOSED);
      const polis = new PolisStub().refuse(name, error);

      expect(await perform(polis, name)).toMatchObject({ kind: 'refused' });
    },
  );

  it('задачи приложения и остановка — от имени приложения', async () => {
    const polis = new PolisStub();

    expect(
      await perform(polis, 'openAppTask', 'closeAppTask', 'stopProject'),
    ).toEqual({ kind: 'done' });
    expect(polis.written()).toEqual([
      'openAppTask',
      'closeAppTask',
      'stopProject',
    ]);
    expect(
      polis.projects.received.map(({ caller }) => caller.person()),
    ).toEqual([undefined, undefined, undefined]);
  });

  it.each(['openAppTask', 'closeAppTask'] as const)(
    '%s: повтор polis принимает сам, любой отказ — отказ',
    async (name) => {
      const error = ProjectErrors.ID_TAKEN.make({ projectId: testUuid(1) });
      const polis = new PolisStub().refuse(name, error);

      expect(await perform(polis, name)).toMatchObject({ kind: 'refused' });
    },
  );

  it('«уже так» чужого шага — отказ', async () => {
    const error = refusal(PolisErrors.PERIOD_ENDED);
    const polis = new PolisStub().refuse('joinPolis', error);

    expect(await perform(polis, 'joinPolis')).toEqual({
      kind: 'refused',
      step: 'joinPolis',
      isDecided: false,
      passed: [],
      error,
    });
  });

  it('отказ до решающего шага — следующие не идут', async () => {
    const error = refusal(PolisErrors.NOT_FOUND);
    const polis = new PolisStub().refuse('enterPolis', error);

    expect(await perform(polis, 'enterPolis', 'setOutcome')).toMatchObject({
      kind: 'refused',
      step: 'enterPolis',
    });
    expect(polis.written()).toEqual(['enterPolis']);
  });

  it.each([
    ['foundPolis', false],
    ['createProject', false],
    ['openEnrollment', true],
  ] as const)(
    'решает createProject, отказ на %s — действие уже записано: %p',
    async (name, isDecided) => {
      const polis = new PolisStub().refuse(
        name,
        refusal(PolisErrors.NOT_FOUND),
      );

      expect(
        await performTo(
          'createProject',
          polis,
          'foundPolis',
          'createProject',
          'openEnrollment',
        ),
      ).toMatchObject({ kind: 'refused', step: name, isDecided });
    },
  );

  it.each([
    ['не ответил', CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' })],
    ['сломался на ответе', CoreErrors.SERVER_INTERNAL.make()],
  ])('polis %s — молчание: записано ли, неизвестно', async (_, error) => {
    const polis = new PolisStub().refuse('joinPolis', error);

    expect(await perform(polis, 'joinPolis')).toEqual({
      kind: 'silent',
      step: 'joinPolis',
      isDecided: false,
      passed: [],
      error,
    });
  });

  it('polis не достучался до сервиса людей — отказ: ничего не записано', async () => {
    const error = CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'user' });
    const polis = new PolisStub().refuse('addParticipant', error);

    expect(await perform(polis, 'addParticipant')).toMatchObject({
      kind: 'refused',
      error,
    });
  });
});

describe('StreamPolisSteps: учёба', () => {
  const [AIGERIM, BOLAT] = [testUuid(21), testUuid(22)];
  const NAME_TAKEN = ProjectErrors.NAME_TAKEN.make({ name: 'Лендинг' });
  const FOREIGN = refusal(ProjectErrors.MANAGER_NOT_MEMBER);
  const study = (name: Name, studentId = AIGERIM): StreamPolisStep => ({
    ...steps[name],
    study: { studentId, links: { goals: [] } },
  });
  const run = (polis: PolisStub, ...list: StreamPolisStep[]) => {
    const facades = new ModuleFacades([polis.facade, polis.projects]);
    const caller = new SystemCaller(REF);
    return new StreamPolisSteps((def, input) =>
      facades.call(def, input, caller, TRACE),
    ).perform(list, caller, { decisive: 'leaveParticipation' });
  };
  /** Имена, под которыми цель пробовали завести. */
  const tried = (polis: PolisStub) =>
    polis.projects.received.map(
      ({ input }) => (input as { name: string }).name,
    );

  it.each(['createProject', 'addGoal'] as const)(
    '%s: имя занято — следующий номер, пока не свободно',
    async (name) => {
      const polis = new PolisStub()
        .refuseOnce(name, NAME_TAKEN)
        .refuseOnce(name, NAME_TAKEN);
      polis.study.create({
        projectId: steps.addGoal.input.goalId,
        polisId,
        name: 'Айгерим — учёба',
        result: 'Готово',
      });

      expect(await run(polis, study(name))).toEqual({ kind: 'done' });
      const own = steps[name].input.name;
      expect(tried(polis)).toEqual([own, `${own} (2)`, `${own} (3)`]);
    },
  );

  it('все номера заняты — шаг пропущен, а не перебирается вечно', async () => {
    const polis = new PolisStub().refuse('createProject', NAME_TAKEN);
    const step = study('createProject');

    expect(await run(polis, step)).toEqual({
      kind: 'done',
      skipped: [{ steps: [step], error: NAME_TAKEN }],
    });
    expect(tried(polis)).toHaveLength(50);
  });

  it('имя проекта потока не перебирают', async () => {
    const polis = new PolisStub().refuse('createProject', NAME_TAKEN);

    expect(await perform(polis, 'createProject')).toMatchObject({
      kind: 'refused',
    });
    expect(tried(polis)).toHaveLength(1);
  });

  it('отказ после решающего: остальное этого студента пропущено, прочее идёт', async () => {
    const polis = new PolisStub().refuseOnce('createProject', FOREIGN);
    const [first, second] = [study('createProject'), study('addGoal')];

    expect(
      await run(
        polis,
        steps.leaveParticipation,
        first,
        second,
        study('createProject', BOLAT),
        study('addGoal', BOLAT),
      ),
    ).toEqual({
      kind: 'done',
      skipped: [{ steps: [first, second], error: FOREIGN }],
    });
    expect(polis.written()).toEqual([
      'leaveParticipation',
      'createProject',
      'createProject',
      'addGoal',
    ]);
  });

  it('проект не начат — урок в нём всё равно открыт: пропущен один `startGoal`', async () => {
    const polis = new PolisStub().refuse('startGoal', FOREIGN);
    const start = study('startGoal');
    const outer = { projectId: steps.addGoal.input.goalId, polisId };
    polis.study.create({ ...outer, name: 'Учёба', result: 'Итог' });

    expect(
      await run(
        polis,
        steps.leaveParticipation,
        study('addGoal'),
        start,
        study('openAppTask'),
      ),
    ).toEqual({ kind: 'done', skipped: [{ steps: [start], error: FOREIGN }] });
    expect(polis.written()).toEqual([
      'leaveParticipation',
      'addGoal',
      'startGoal',
      'openAppTask',
    ]);
  });

  it('до решающего отказ учёбы — отказ действия', async () => {
    const polis = new PolisStub().refuse('createProject', FOREIGN);

    expect(
      await run(polis, study('createProject'), steps.leaveParticipation),
    ).toMatchObject({ kind: 'refused', isDecided: false });
  });

  it.each([
    ['молчит', CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'polis' })],
    [
      'занят другой записью',
      CoreErrors.VERSION_CONFLICT.make({ aggregate: 'project', uuid: polisId }),
    ],
  ])('polis %s — шаг не пропускают: его повторит разбор', async (_, error) => {
    const polis = new PolisStub().refuse('addGoal', error);

    expect(await run(polis, study('addGoal'))).toMatchObject({
      step: 'addGoal',
      isDecided: true,
    });
  });

  it.each([
    ['completeProject', 'stopped'],
    ['stopProject', 'completed'],
  ] as const)(
    '%s: цель уже закрыта иначе (%s) — сделано: закрывать нечего',
    async (name, state) => {
      const error = ProjectErrors.CLOSED.make({ state });
      const polis = new PolisStub().refuse(name, error);

      expect(await run(polis, study(name))).toEqual({ kind: 'done' });
    },
  );
});

describe('StreamPolisSteps: дела людей', () => {
  const REFUSED = refusal(ProjectErrors.MANAGER_NOT_MEMBER);
  const task = (key: string): StreamPolisStep => ({
    name: 'closeAppTask',
    input: { kind: 'stream.outcomeDue', key, outcome: 'done' },
    task: true,
  });
  const run = (polis: PolisStub, ...list: StreamPolisStep[]) => {
    const facades = new ModuleFacades([polis.projects]);
    const caller = new SystemCaller(REF);
    return new StreamPolisSteps((def, input) =>
      facades.call(def, input, caller, TRACE),
    ).perform(list, caller, { decisive: 'closeAppTask' });
  };

  it('polis отказал — пропущено одно это дело, а не все', async () => {
    const polis = new PolisStub().refuseOnce('closeAppTask', REFUSED);

    expect(await run(polis, task('1'), task('2'))).toEqual({
      kind: 'done',
      skipped: [{ steps: [task('1')], error: REFUSED }],
    });
    expect(polis.written()).toHaveLength(2);
  });

  it('решающим не бывает: до него отказ — отказ действия, после — нет', async () => {
    const polis = new PolisStub().refuse('closeAppTask', REFUSED);

    expect(await run(polis, task('1'), steps.closeAppTask)).toMatchObject({
      kind: 'refused',
      isDecided: false,
    });
  });
});
