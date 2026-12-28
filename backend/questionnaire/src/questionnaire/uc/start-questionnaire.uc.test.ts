import { beforeEach, describe, expect, it } from 'bun:test';
import { PolisErrors } from '@o-scl/domain/polis/contract';
import { QuestionnaireModuleDef } from '@o-scl/domain/questionnaire/contract';
import type { Caller } from 'dmg-core';
import { expectErr, expectOk } from 'dmg-core/testing';
import type { QuestionnaireUser } from '../../questionnaire.module';
import {
  COURSE,
  makeEnv,
  OWNER_INFO,
  pool,
  REQ,
  RESPONDENT,
  SCHOOL_POLIS,
  systemAlone,
  systemFor,
  T0,
} from './questionnaire-uc.fixture';
import { StartQuestionnaireUc } from './start-questionnaire.uc';

// Респондент — субъект вызова; событие started — из UoW агрегата, без `telegramId`.

let env: ReturnType<typeof makeEnv>;
const run = (
  caller: Caller<QuestionnaireUser> = systemFor(),
  input: unknown = { pool: pool(), ownerInfo: OWNER_INFO },
) =>
  new StartQuestionnaireUc(env.deps, QuestionnaireModuleDef).handle(
    input,
    caller,
    REQ,
  );

beforeEach(() => {
  env = makeEnv();
});

describe('StartQuestionnaireUc', () => {
  it('создаёт анкету in_progress за субъекта вызова, выход — её uuid, публикует started', async () => {
    const res = expectOk(await run());

    const saved = env.questionnaires.saved[0];
    expect(env.questionnaires.saved).toHaveLength(1);
    expect(saved).toMatchObject({
      kind: 'standard',
      respondentId: RESPONDENT,
      status: 'in_progress',
      currentQuestionCode: 'q1',
      ownerInfo: OWNER_INFO,
      questionPool: pool(),
      createdAt: T0,
      updatedAt: T0,
    });
    expect(res).toEqual({ questionnaireId: saved?.uuid ?? '' });
    expect(env.events()).toEqual([
      [
        'questionnaire.questionnaire.started',
        {
          questionnaireId: saved?.uuid,
          respondentId: RESPONDENT,
          kind: 'standard',
          ownerInfo: OWNER_INFO,
        },
      ],
    ]);
  });

  it('системный вызов без человека — ACCESS_DENIED, ничего не записано и не опубликовано', async () => {
    expectErr(await run(systemAlone), 'ACCESS_DENIED');
    expect(env.questionnaires.saved).toEqual([]);
    expect(env.ctx.published).toEqual([]);
  });
  it('до записи дело открыто в polis: тихо, с того же мига, под очередью', async () => {
    let written = -1;
    const { polis } = env;
    env.questionnaires.save = new Proxy(env.questionnaires.save, {
      apply: (save, self, args) => {
        written = polis.written.length;
        return Reflect.apply(save, self, args);
      },
    });

    const { questionnaireId } = expectOk(await run());

    expect(polis.written).toEqual([
      [
        'openAppTask',
        {
          kind: 'questionnaire.complete',
          key: questionnaireId,
          text: 'Закончить анкету',
          refs: { questionnaireId, courseId: COURSE },
          personIds: [RESPONDENT],
          polisId: SCHOOL_POLIS,
          since: T0,
          quiet: true,
        },
      ],
    ]);
    expect(written).toBe(1);
    expect(env.taskTurns.taken).toEqual(['tasks']);
  });

  it('polis молчит — анкета не начата: ни записи, ни события', async () => {
    env.polis.silence();

    expectErr(await run(), 'SERVICE_UNAVAILABLE');

    expect(env.questionnaires.saved).toEqual([]);
    expect(env.ctx.published).toEqual([]);
  });

  it('polis отказал — сбой школы: человеку без подробностей, в журнал с кодом', async () => {
    env.polis.refuse(PolisErrors.CLOSED.make());

    expectErr(await run(), 'SERVER_INTERNAL');

    expect(env.questionnaires.saved).toEqual([]);
    expect(env.ctx.logs).toContainEqual(
      expect.objectContaining({
        level: 'error',
        source: 'startQuestionnaire',
        message: 'polis не взял дело «Закончить анкету»: POLIS_CLOSED',
      }),
    );
  });
});
