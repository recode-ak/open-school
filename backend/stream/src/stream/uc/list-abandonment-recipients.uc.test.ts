import { beforeEach, describe, expect, it } from 'bun:test';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import { expectOk } from 'dmg-core/testing';
import { ListAbandonmentRecipientsUc } from './list-abandonment-recipients.uc';
import { MENTOR_ID, makeEnv, REQ, state, system } from './stream-uc.fixture';

// Кого известить об уходе студента: правило пропуска — в домене
// (`AbandonmentRecipientsDqs`, его тест — там же), UC только находит поток и
// отдаёт ответ; здесь — один сквозной случай и отказы.

const S = (n: number) =>
  `0b6f2c1e-8a4d-4f3b-9c2e-${String(n).padStart(12, '0')}`;
const USER = '5e3d1c2b-7a6f-4e8d-b9c0-a1f2e3d4c5b6';

type Who = 'self' | 'mentor' | 'platform';
type Cause = 'voluntary' | 'inactivity' | 'by_mentor';

let env: ReturnType<typeof makeEnv>;
const ask = (
  input: { streamId?: string; who: Who; cause: Cause },
  caller = system,
) =>
  new ListAbandonmentRecipientsUc(env.deps, StreamModuleDef).handle(
    { streamId: S(1), userId: USER, ...input },
    caller,
    REQ,
  );

beforeEach(() => {
  env = makeEnv();
  env.streams.seed(state('active', { uuid: S(1), mentorId: MENTOR_ID }));
});

describe('ListAbandonmentRecipientsUc', () => {
  it('self + voluntary — адресат ментор потока', async () => {
    expect(expectOk(await ask({ who: 'self', cause: 'voluntary' }))).toEqual([
      { mentorId: MENTOR_ID },
    ]);
  });

  it('П-1: platform + inactivity — студент и ментор потока, поле адресата по сообщению', async () => {
    expect(
      expectOk(await ask({ who: 'platform', cause: 'inactivity' })),
    ).toEqual([{ userId: USER }, { lapseMentorId: MENTOR_ID }]);
  });

  it('потока нет — пусто, даже когда по таблице адресат был бы ментор', async () => {
    expect(
      expectOk(await ask({ streamId: S(2), who: 'self', cause: 'voluntary' })),
    ).toEqual([]);
  });
});
