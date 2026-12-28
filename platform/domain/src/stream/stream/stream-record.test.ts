import { describe, expect, it } from 'bun:test';
import * as v from 'valibot';
import { MENTOR, OTHER_MENTOR, stored, T0, T1 } from './stream.fixture';
import type { StreamState } from './stream.state';
import { StreamRecord } from './stream-record';
import { type StreamPolis, StreamRecordState } from './stream-record.types';

const LAUNCHED = T0 + 1000;

const polis = (extra: Partial<StreamPolis> = {}): StreamPolis => ({
  leader: { personId: MENTOR },
  ...extra,
});
const enrolling = polis({ enrollmentOpen: true });
const running = polis();
const closed = polis({ closed: { at: T1 + 1500, basis: 'Проект завершён' } });

const read = (record: StreamRecordState, from?: StreamPolis): StreamState => {
  const it = new StreamRecord(record, from).read();
  if (it.state === undefined) throw new Error(`не прочитано: ${it.problem}`);
  return it.state;
};

describe('StreamRecord: туда и обратно', () => {
  const optional = {
    goal: 'Цель',
    enrollmentKey: 'слово',
    idleTermDays: 20,
    number: 7,
    topic: { handle: '-100:1', removeAt: T1 },
  };
  it.each([
    ['набор', stored('enrollment', optional), enrolling],
    ['идёт', stored('active', { launchedAt: LAUNCHED }), running],
    [
      'завершён',
      stored('completed', { launchedAt: LAUNCHED, completedAt: T1 }),
      closed,
    ],
    [
      'в архиве',
      stored('archived', { launchedAt: LAUNCHED, completedAt: T1 }),
      closed,
    ],
  ] satisfies (readonly [string, StreamState, StreamPolis])[])(
    '%s',
    (_, state, from) => {
      const record = StreamRecord.half(state);
      expect(v.parse(StreamRecordState, record)).toEqual(record);
      expect(new StreamRecord(record, from).read()).toEqual({ state });
    },
  );

  it('того, что хранит polis, в половине нет', () => {
    const record = StreamRecord.half(
      stored('completed', { launchedBy: MENTOR, completedBy: MENTOR }),
    );
    for (const key of ['status', 'mentorId', 'launchedBy', 'completedBy']) {
      expect(record).not.toHaveProperty(key);
      expect(Object.keys(StreamRecordState.entries)).not.toContain(key);
    }
  });
});

describe('StreamRecord: чья правда', () => {
  it('ментора называет polis: сменили там — сменился и в школе', () => {
    const record = StreamRecord.half(stored('active'));
    const from = polis({ leader: { personId: OTHER_MENTOR } });
    expect(read(record, from).mentorId).toBe(OTHER_MENTOR);
  });

  it('архив — отметка школы: важнее всего, что говорит polis', () => {
    const record = StreamRecord.half(stored('archived', { completedAt: T1 }));
    expect(read(record, enrolling).status).toBe('archived');
  });

  it('закрытый полис важнее открытого набора', () => {
    const record = StreamRecord.half(stored('completed', { completedAt: T1 }));
    const from = { ...closed, enrollmentOpen: true };
    expect(read(record, from).status).toBe('completed');
  });

  it('закрыли мимо школы — завершён днём polis, и это замечено', () => {
    const record = StreamRecord.half(stored('active'));
    const result = new StreamRecord(record, closed).read();
    expect(result.state).toMatchObject({
      status: 'completed',
      completedAt: T1 + 1500,
    });
    expect(result.problem).toBe('closed_in_polis');
  });

  it('архивный без дня завершения закрыла школа, а не polis', () => {
    const state = stored('archived');
    const record = StreamRecord.half(state);
    expect(new StreamRecord(record, closed).read()).toEqual({ state });
  });

  it('полиса нет — поток не отдаётся', () => {
    const record = StreamRecord.half(stored('active'));
    expect(new StreamRecord(record, undefined).read()).toEqual({
      problem: 'no_polis',
    });
  });
});

describe('StreamRecord: пока «начато», поток прежний', () => {
  const begun = { at: T1, calledAt: T1, by: OTHER_MENTOR };

  it('запуск: набор в polis уже закрыт, в школе ещё набор', () => {
    const state = stored('enrollment', {
      begun: { ...begun, action: 'activate' },
    });
    expect(new StreamRecord(StreamRecord.half(state), running).read()).toEqual({
      state,
    });
  });

  it('завершение: полис уже закрыт, в школе поток ещё идёт', () => {
    const state = stored('active', { begun: { ...begun, action: 'complete' } });
    expect(new StreamRecord(StreamRecord.half(state), closed).read()).toEqual({
      state,
    });
  });

  it.each([
    ['полиса ещё нет', undefined],
    ['полис есть, набор ещё не открыт', running],
    ['набор уже открыт', enrolling],
  ])('создание, %s: набор, ведёт тот, кто создаёт', (_, from) => {
    const state = stored('enrollment', {
      mentorId: OTHER_MENTOR,
      begun: { ...begun, action: 'create' },
    });
    expect(new StreamRecord(StreamRecord.half(state), from).read()).toEqual({
      state,
    });
  });
});

describe('StreamRecord.mark', () => {
  it('поля школы и время вызова начатого действия', () => {
    const state = stored('active', { version: 4 });
    const { uuid, schoolId, title } = state;
    const mark = { uuid, schoolId, title, version: 4 };
    expect(StreamRecord.mark(state)).toEqual(mark);
    const begun = {
      action: 'complete',
      at: T0,
      by: MENTOR,
      calledAt: T1,
    } as const;
    expect(StreamRecord.mark({ ...state, begun })).toEqual({
      ...mark,
      calledAt: T1,
    });
  });
});
