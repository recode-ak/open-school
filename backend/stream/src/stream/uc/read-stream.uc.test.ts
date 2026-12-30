import { beforeEach, describe, expect, it } from 'bun:test';
import type { StreamState } from '@o-scl/domain/stream';
import {
  type ListStreamsUcDef,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import type { Caller } from 'dmg-core';
import type { ParsedInputOf } from 'dmg-core/app';
import { expectErr, expectOk } from 'dmg-core/testing';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import type { StreamUser } from '../../stream.module';
import { GetStreamUc } from './get-stream.uc';
import { GetStreamMembersUc } from './get-stream-members.uc';
import { GetStreamPresenceUc } from './get-stream-presence.uc';
import { ListStreamCardsUc } from './list-stream-cards.uc';
import { ListStreamsUc } from './list-streams.uc';
import {
  anonymous,
  MENTOR_ID,
  MODULE,
  makeEnv,
  mentor,
  REQ,
  SCHOOL,
  START,
  STREAM,
  state,
  student,
  system,
  T0,
} from './stream-uc.fixture';

// Перенос `get-stream-uc`, `list-streams-uc`, `stream-in-proc-facade` (getMembers),
// `get-stream-members.uc`: чтение открыто всем (allowAll), включая гостя;
// ключ записи в ответ не попадает.

let env: ReturnType<typeof makeEnv>;
beforeEach(() => {
  env = makeEnv();
});

const U1 = '11111111-1111-4111-8111-111111111111';
const U2 = '22222222-2222-4222-8222-222222222222';
const U3 = '33333333-3333-4333-8333-333333333334';
const polisOf = (streamId: string) =>
  new DerivedPolisIds(env.deps.polis.id, streamId).polisId;

describe('GetStreamUc', () => {
  const uc = () => new GetStreamUc(env.deps, StreamModuleDef);
  beforeEach(() =>
    env.streams.seed(state('active', { title: 'Тестовый поток' })),
  );

  it('возвращает поток по streamId (даты — числа)', async () => {
    const view = expectOk(
      await uc().handle({ streamId: STREAM }, student, REQ),
    );

    expect(view).toMatchObject({
      uuid: STREAM,
      title: 'Тестовый поток',
      status: 'active',
      mentorId: MENTOR_ID,
      schoolId: SCHOOL,
      polisId: polisOf(STREAM),
    });
    expect(typeof view.startDate).toBe('number');
  });

  it('нет потока — STREAM_NOT_FOUND { streamId }', async () => {
    const other = '99999999-9999-4999-8999-999999999999';

    const error = expectErr(
      await uc().handle({ streamId: other }, student, REQ),
      'STREAM_NOT_FOUND',
    );

    expect(error.payload).toEqual({ streamId: other });
  });

  it('кодовое слово не отдаётся: requiresEnrollmentKey вместо enrollmentKey (С1)', async () => {
    env.streams.seed(state('active', { enrollmentKey: 'секрет' }));

    const view = expectOk(
      await uc().handle({ streamId: STREAM }, student, REQ),
    );

    expect('enrollmentKey' in view).toBe(false);
    expect(view.requiresEnrollmentKey).toBe(true);
  });
});

describe('GetStreamUc — слово не отдаётся и управляющему', () => {
  const uc = () => new GetStreamUc(env.deps, StreamModuleDef);
  beforeEach(() =>
    env.streams.seed(state('enrollment', { enrollmentKey: 'секрет' })),
  );

  it('ментор потока: ключа нет, есть признак requiresEnrollmentKey', async () => {
    const view = expectOk(await uc().handle({ streamId: STREAM }, mentor, REQ));

    expect('enrollmentKey' in view).toBe(false);
    expect(view.requiresEnrollmentKey).toBe(true);
    expect(JSON.stringify(view)).not.toContain('секрет');
  });
});

// Тема потока в карточке: `topicRemovalDay` — день удаления темы по
// зоне школы нужен уведомлениям о завершении; их читает и система (D-UI-143).
describe('GetStreamUc — день удаления темы', () => {
  const uc = () => new GetStreamUc(env.deps, StreamModuleDef);
  const input = { streamId: STREAM };
  /** Начало 2026-06-08 по школе (Asia/Oral, UTC+5): 19:00 UTC накануне. */
  const REMOVE_AT = Date.UTC(2026, 5, 7, 19);

  it('тема жива, срок записан — день школы, а не UTC', async () => {
    env.streams.seed(
      state('completed', {
        completedAt: T0,
        topic: { handle: '-1001234567890:42', removeAt: REMOVE_AT },
      }),
    );

    expect(
      expectOk(await uc().handle(input, mentor, REQ)).topicRemovalDay,
    ).toBe('2026-06-08');
  });

  it('темы нет (или её удалили) — поля нет вовсе', async () => {
    env.streams.seed(state('active', { topicRemovedAt: T0 }));

    const view = expectOk(await uc().handle(input, mentor, REQ));

    expect('topicRemovalDay' in view).toBe(false);
  });
});

describe('ListStreamsUc', () => {
  const uc = () => new ListStreamsUc(env.deps, StreamModuleDef);

  type FilterCase = [
    title: string,
    input: ParsedInputOf<typeof ListStreamsUcDef>,
    caller: Caller<StreamUser>,
    seeded: StreamState[],
    filter: object,
    statuses: StreamState['status'][],
  ];

  const filterCases: FilterCase[] = [
    [
      'фильтр status, mentorId, schoolId уходит в репозиторий как есть',
      { status: 'active', mentorId: MENTOR_ID, schoolId: SCHOOL },
      student,
      [state('active')],
      { status: 'active', mentorId: MENTOR_ID, schoolId: SCHOOL },
      ['active'],
    ],
    [
      'только schoolId — фильтр { schoolId }',
      { schoolId: SCHOOL },
      student,
      [state('enrollment')],
      { schoolId: SCHOOL },
      ['enrollment'],
    ],
    [
      'без фильтра — все потоки',
      {},
      anonymous,
      [state('enrollment'), state('archived', { uuid: U1 })],
      {},
      ['enrollment', 'archived'],
    ],
  ];

  it.each(filterCases)(
    '%s',
    async (_, input, caller, seeded, filter, statuses) => {
      env.answerWith(...seeded);

      const list = expectOk(await uc().handle(input, caller, REQ));

      expect(env.asked.filter).toEqual(filter);
      expect(list.map((s) => s.status)).toEqual(statuses);
      expect(list[0]?.schoolId).toBe(SCHOOL);
      expect(list.map((s) => s.polisId)).toEqual(
        seeded.map(({ uuid }) => polisOf(uuid)),
      );
    },
  );
});

describe('ListStreamCardsUc', () => {
  const uc = () => new ListStreamCardsUc(env.deps, StreamModuleDef);

  it('карточка — без программы, описания и кодового слова; гостю открыто', async () => {
    env.answerWith(
      state('completed', { completedAt: T0, enrollmentKey: 'секрет' }),
      state('enrollment', { uuid: U1 }),
    );

    const [done, open] = expectOk(await uc().handle({}, anonymous, REQ));

    const card = {
      title: 'Поток JS-1',
      moduleId: MODULE,
      mentorId: MENTOR_ID,
      schoolId: SCHOOL,
      startDate: START,
    };
    expect(done).toEqual({
      ...card,
      uuid: STREAM,
      status: 'completed',
      completedAt: T0,
    });
    expect(open).toStrictEqual({ ...card, uuid: U1, status: 'enrollment' });
  });

  it('фильтр уходит в репозиторий как есть', async () => {
    env.answerWith(state('active'));
    const filter = {
      status: 'active',
      mentorId: MENTOR_ID,
      schoolId: SCHOOL,
    } as const;

    expectOk(await uc().handle(filter, student, REQ));

    expect(env.asked.filter).toEqual(filter);
  });
});

describe('GetStreamMembersUc', () => {
  const uc = () => new GetStreamMembersUc(env.deps, StreamModuleDef);

  it('нет потока — Ok(undefined), не ошибка', async () => {
    expect(
      expectOk(await uc().handle({ streamId: STREAM }, system, REQ)),
    ).toBeUndefined();
  });
});

describe('GetStreamPresenceUc', () => {
  const uc = () => new GetStreamPresenceUc(env.deps, StreamModuleDef);

  it('поток есть — exists: true', async () => {
    env.streams.seed(state('active'));

    expect(
      expectOk(await uc().handle({ streamId: STREAM }, system, REQ)),
    ).toEqual({
      exists: true,
    });
  });

  it('потока нет — exists: false без ошибки', async () => {
    expect(
      expectOk(await uc().handle({ streamId: STREAM }, system, REQ)),
    ).toEqual({
      exists: false,
    });
  });
});
