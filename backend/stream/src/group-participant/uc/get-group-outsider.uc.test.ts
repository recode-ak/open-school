import { beforeEach, describe, expect, it } from 'bun:test';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import type { Caller } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import type { StreamUser } from '../../stream.module';
import {
  LISTED,
  makeEnv,
  mentor,
  organizer,
  PARTICIPANT,
  participantState,
  REQ,
  T0,
  USER,
  withSchool,
} from '../group-participant-uc.fixture';
import { GetGroupOutsiderUc } from './get-group-outsider.uc';

// Участник без основания для карточки задачи: человек, момент входа и решение
// по нему. Ветки решения — `group-outsider-status.dqs.test.ts`; здесь —
// проводка одним сценарием, отказ по отсутствию записи и Policy.

let env: ReturnType<typeof makeEnv>;

const MISSING = '99999999-9999-4999-8999-999999999990';

const ask = (
  caller: Caller<StreamUser> = organizer,
  participantId = PARTICIPANT,
) =>
  new GetGroupOutsiderUc(withSchool(env), StreamModuleDef).handle(
    { participantId },
    caller,
    REQ,
  );

beforeEach(() => {
  env = makeEnv();
  env.seedStudents();
  env.participants.seed(participantState({ outsider: LISTED }));
});

describe('GetGroupOutsiderUc', () => {
  it('участник ждёт решения: userId, момент входа, статус listed', async () => {
    expect(expectOk(await ask())).toEqual({
      userId: USER,
      since: T0,
      status: 'listed',
    });
  });

  it('участника с таким id нет — GROUP_PARTICIPANT_NOT_FOUND { participantId }', async () => {
    const error = expectErr(
      await ask(organizer, MISSING),
      'GROUP_PARTICIPANT_NOT_FOUND',
    );

    expect(error.payload).toEqual({ participantId: MISSING });
  });

  it('ментор школы не вправе — ACCESS_DENIED; несуществующему участнику тоже ACCESS_DENIED: существование записи чужому не раскрывается', async () => {
    expectErr(await ask(mentor), 'ACCESS_DENIED');
    expectErr(await ask(mentor, MISSING), 'ACCESS_DENIED');
  });
});
