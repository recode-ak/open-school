import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import {
  INVITE_AFTER_IDLE_MS,
  QuestionnaireEvents,
  QuestionnaireModuleDef,
  QuestionnairePoolSchema,
  RemindIdleQuestionnairesJobDef,
  StartQuestionnaireUcDef,
} from '@o-scl/domain/questionnaire/contract';
import { type OperationRef, SystemCaller } from 'dmg-core';
import { expectOk, testTrace } from 'dmg-core/testing';
import * as v from 'valibot';
import { createTestApp, type TestApp, worldAnchor } from './test-app';

const FROM: OperationRef = { kind: 'useCase', module: 'probe', name: 'probe' };

const pool = () =>
  v.parse(QuestionnairePoolSchema, {
    inviteText: 'Приглашаем пройти опрос',
    questions: [
      {
        question: 'Какой у тебя опыт?',
        questionCode: 'q1',
        type: 'choice',
        multiple: false,
        answers: [
          { answer: 'Новичок', answerCode: 'novice' },
          { answer: 'Средний', answerCode: 'mid' },
        ],
      },
    ],
  });

describe('createTestApp: порт часов', () => {
  let app: TestApp;
  let time = worldAnchor().getTime();

  beforeAll(async () => {
    app = await createTestApp('test-app-clock', undefined, {
      clock: () => time,
    });
  });

  afterAll(async () => {
    await app.cleanup();
  });

  test('Job remindIdleQuestionnaires после перевода часов на сутки даёт continueInvite', async () => {
    const respondent = await app.userByTelegramId(1007);
    const events: string[] = [];
    const unsubscribe = app.eventBus.subscribe(
      QuestionnaireEvents.continueInvite,
      async (envelope) => {
        events.push(envelope.name);
      },
    );

    expectOk(
      await app.apiApp.dispatch(
        QuestionnaireModuleDef,
        StartQuestionnaireUcDef.command({
          pool: pool(),
          ownerInfo: { courseId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd' },
        }),
        new SystemCaller(FROM, respondent),
        testTrace(),
      ),
    );

    expectOk(
      await app.runJob(QuestionnaireModuleDef, RemindIdleQuestionnairesJobDef),
    );
    await app.bus.delivered();
    expect(events).toEqual([]);

    time += INVITE_AFTER_IDLE_MS;
    expectOk(
      await app.runJob(QuestionnaireModuleDef, RemindIdleQuestionnairesJobDef),
    );
    await app.bus.delivered();
    unsubscribe();
    expect(events).toEqual([QuestionnaireEvents.continueInvite.name]);
  });
});
