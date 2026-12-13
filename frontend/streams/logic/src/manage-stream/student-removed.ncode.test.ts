import { describe, expect, test } from 'bun:test';
import { GetStreamUcDef } from '@o-scl/domain/stream/contract';
import { StreamCardScreenDef } from '@o-scl/ui';
import { ok } from 'dmg-core';
import { ReadStub } from 'dmg-ui/testing';
import {
  CANDIDATE_RECORD,
  CANDIDATE_USER,
  streamId,
  streamOf,
} from '../streams-world.test-kit';
import { StudentRemovedNotificationCode } from './student-removed.ncode';

// Код уведомления студенту о снятии с учёбы: название потока читается от имени
// студента; причина из payload различает «снял ментор» и «за бездействие»
// (`byMentor`). Получателя и пропуск по причине решает
// `listAbandonmentRecipients`. Ссылка — карточка потока из payload.

const STREAM = streamId(1);

const payloadOf = (cause: 'inactivity' | 'by_mentor') => ({
  studentId: CANDIDATE_RECORD,
  userId: CANDIDATE_USER,
  streamId: STREAM,
  who: 'mentor' as const,
  cause,
});

const payload = payloadOf('inactivity');

const code = new StudentRemovedNotificationCode();

describe('studentRemoved — данные', () => {
  test.each([
    ['inactivity', false],
    ['by_mentor', true],
  ] as const)(
    'причина %s: byMentor выводится из payload.cause; название — из getStream по streamId, чтение одно',
    async (cause, byMentor) => {
      const stub = new ReadStub().answer(GetStreamUcDef, ok(streamOf(1)));

      const result = await code.load({
        payload: payloadOf(cause),
        read: stub.read,
        plugs: stub.plugs,
      });

      expect(result).toStrictEqual(ok({ streamTitle: 'Поток 1', byMentor }));
      expect(stub.calls).toEqual([
        { uc: 'getStream', input: { streamId: STREAM } },
      ]);
    },
  );
});

describe('studentRemoved — ссылка', () => {
  test('карточка потока из payload', () => {
    expect(
      code.links({ streamTitle: 'Поток 1', byMentor: false }, payload),
    ).toEqual([StreamCardScreenDef.at({ streamId: STREAM })]);
  });
});
