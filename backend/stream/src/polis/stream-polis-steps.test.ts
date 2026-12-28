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
    decisive,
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

  it('completeProject: проект закрыт, а завершён ли — незнакомо: отказ', async () => {
    const polis = new PolisStub().refuse(
      'completeProject',
      unknown(ProjectErrors.CLOSED),
    );

    expect(await perform(polis, 'completeProject')).toMatchObject({
      kind: 'refused',
    });
  });

  it('«уже так» чужого шага — отказ', async () => {
    const error = refusal(PolisErrors.PERIOD_ENDED);
    const polis = new PolisStub().refuse('joinPolis', error);

    expect(await perform(polis, 'joinPolis')).toEqual({
      kind: 'refused',
      step: 'joinPolis',
      isDecided: false,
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
