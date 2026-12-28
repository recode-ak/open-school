import { describe, expect, it } from 'bun:test';
import { expectErr, expectOk } from 'dmg-core/testing';
import { StreamAr, StreamView } from './stream.ar';
import { StreamErrors } from './stream.errors';
import {
  MENTOR,
  MODULE,
  OTHER_MENTOR,
  SCHOOL,
  START,
  STREAM,
  snapshot,
  stored,
  T0,
  T1,
} from './stream.fixture';
import type { StreamState } from './stream.state';

const AT = T1;
const LATER = AT + 60_000;
const REMOVE_AT = AT + 7 * 24 * 60 * 60 * 1000;
const TOPIC = '-100:1';
const PENDING = StreamErrors.POLIS_PENDING.code;

const of = (status: StreamState['status'], extra: Partial<StreamState> = {}) =>
  StreamAr.restore(stored(status, extra));

const input = {
  uuid: STREAM,
  schoolId: SCHOOL,
  number: 1,
  title: 'Поток JS-1',
  description: 'Основной поток курса JavaScript',
  mentorId: MENTOR,
  moduleId: MODULE,
  startDate: START,
  contentSnapshot: snapshot,
};

/** Каждый переход: откуда, чем заканчивается и что шлёт. */
const ACTIONS = [
  {
    op: 'activate',
    from: 'enrollment',
    finish: (ar: StreamAr) => ar.activate(OTHER_MENTOR, AT),
    to: { status: 'active', launchedAt: AT },
    event: 'stream.stream.launched',
  },
  {
    op: 'complete',
    from: 'active',
    finish: (ar: StreamAr) => ar.complete(OTHER_MENTOR, AT, REMOVE_AT),
    to: { status: 'completed', completedAt: AT },
    event: 'stream.stream.completed',
  },
] as const;

const begunOf = ({ op, from }: (typeof ACTIONS)[number]) => {
  const ar = of(from);
  expectOk(ar.begin(op, OTHER_MENTOR, AT));
  return ar;
};
const names = (ar: StreamAr): string[] =>
  ar.pullEvents().map(({ name }) => name);

describe('StreamAr: «начато»', () => {
  it.each([...ACTIONS])('$op: поток прежний, событий нет', (it) => {
    const before = of(it.from).view();
    const ar = begunOf(it);
    expect(ar.view()).toEqual({ ...before, updatedAt: AT, version: 1 });
    expect(names(ar)).toEqual([]);
    expect(ar.begun()).toEqual({
      action: it.op,
      at: AT,
      calledAt: AT,
      by: OTHER_MENTOR,
    });
  });

  it.each([...ACTIONS])(
    '$op: завершение снимает «начато» и шлёт событие один раз',
    (it) => {
      const ar = begunOf(it);
      ar.noteCall(LATER);
      expect(names(ar)).toEqual([]);
      expectOk(it.finish(ar));
      expect(ar.begun()).toBeUndefined();
      expect(ar.snapshot()).toMatchObject({ ...it.to, updatedAt: AT });
      expect(names(ar)).toEqual([it.event]);
      expect(it.finish(ar).ok).toBe(false);
      expect(names(ar)).toEqual([]);
    },
  );

  it.each([...ACTIONS])('$op: отмена возвращает прежний поток', (it) => {
    const ar = begunOf(it);
    ar.cancelBegun(LATER);
    const { updatedAt: _, version: _v, ...same } = stored(it.from);
    expect(ar.snapshot()).toMatchObject(same);
    expect(ar.begun()).toBeUndefined();
    expect(ar.isVoid()).toBe(false);
    expect(names(ar)).toEqual([]);
  });

  it.each([...ACTIONS])('$op: сняли без нажавшего — событие ему', (it) => {
    const ar = begunOf(it);
    ar.cancelBegun(LATER, 'Полис закрыт');
    expect(ar.pullEvents()).toMatchObject([
      {
        name: 'stream.stream.actionCancelled',
        payload: {
          streamId: ar.uuid,
          by: OTHER_MENTOR,
          action: it.op,
          streamTitle: ar.view().title,
          reason: 'Полис закрыт',
        },
      },
    ]);
  });

  it.each([...ACTIONS])(
    '$op: доведённое узнаётся по моменту, начатое и снятое — нет',
    (it) => {
      const [done, cancelled] = [begunOf(it), begunOf(it)];
      const begun = done.begun();
      if (begun === undefined) throw new Error('не начато');
      expect(done.hasDone(begun)).toBe(false);

      expectOk(it.finish(done));
      cancelled.cancelBegun(LATER);

      expect(done.hasDone(begun)).toBe(true);
      expect(done.hasDone({ ...begun, at: LATER })).toBe(false);
      expect(cancelled.hasDone(begun)).toBe(false);
    },
  );

  it('noteCall сдвигает только время вызова', () => {
    const ar = begunOf(ACTIONS[0]);
    ar.noteCall(LATER);
    expect(ar.begun()).toMatchObject({ at: AT, calledAt: LATER });
  });
});

describe('StreamAr: пока «начато», других перемен нет', () => {
  it('отказ самого перехода приходит до «начато»', () => {
    const running = of('active');
    expectErr(running.begin('activate', MENTOR, AT), 'STREAM_NOT_ENROLLING');
    const enrolling = of('enrollment');
    expectErr(enrolling.begin('complete', MENTOR, AT), 'STREAM_NOT_ACTIVE');
    expect(running.version + enrolling.version).toBe(0);
  });

  it.each([...ACTIONS])('$op: второе начало — отказ, первое цело', (it) => {
    const ar = begunOf(it);
    expectErr(ar.begin('activate', MENTOR, LATER), PENDING);
    expectErr(ar.begin('complete', MENTOR, LATER), PENDING);
    expect(ar.begun()).toMatchObject({ action: it.op, at: AT });
  });

  it('правка и контент начатого потока — ошибка кода', () => {
    const ar = begunOf(ACTIONS[0]);
    expect(() => ar.edit({ title: 'Другое' }, LATER)).toThrow('начато');
    expect(() => ar.replaceContent([], LATER)).toThrow('начато');
  });

  it.each<[string, Partial<StreamState>, (ar: StreamAr) => unknown, string[]]>([
    [
      'привязка',
      {},
      (ar) => ar.attachTopic(TOPIC, LATER),
      ['stream.stream.topicAttached'],
    ],
    [
      'снятие привязки',
      { topic: { handle: TOPIC } },
      (ar) => ar.releaseTopic(LATER),
      [],
    ],
    [
      'напоминание',
      { topic: { handle: TOPIC, removeAt: LATER + 1 } },
      (ar) => ar.announceTopicRemoval(LATER),
      ['stream.stream.topicRemovalAnnounced'],
    ],
    [
      'удаление',
      { topic: { handle: TOPIC } },
      (ar) => ar.markTopicRemoved(LATER),
      ['stream.stream.topicRemoved'],
    ],
  ])('тема, %s: polis о ней не знает — меняется, «начато» цело', (...it) => {
    const [, extra, change, events] = it;
    const free = of('active', extra);
    const ar = of('active', extra);
    expectOk(ar.begin('complete', MENTOR, AT));
    const begun = ar.begun();
    change(free);
    change(ar);
    expect(ar.begun()).toEqual(begun);
    const { begun: _, version, ...rest } = ar.snapshot();
    expect({ ...rest, version: version - 1 }).toEqual(free.snapshot());
    expect(names(ar)).toEqual(events);
  });

  it('завершить начатое другим моментом нельзя', () => {
    const [launch, completion] = ACTIONS;
    expect(() => begunOf(launch).activate(MENTOR, LATER)).toThrow('начато');
    expect(() =>
      begunOf(completion).complete(MENTOR, LATER, REMOVE_AT),
    ).toThrow('начато');
  });

  it('недоступный прежнему потоку переход — обычный отказ', () => {
    for (const it of ACTIONS) {
      expectErr(begunOf(it).archive(LATER), 'STREAM_NOT_COMPLETED');
    }
  });
});

describe('StreamAr: новый поток, которого ждёт polis', () => {
  const creating = () => expectOk(StreamAr.createBegun(input, T0));

  it('рождается без события, виден только разбору', () => {
    const ar = creating();
    expect(names(ar)).toEqual([]);
    expect(ar.isUnconfirmed()).toBe(true);
    expect(ar.isVoid()).toBe(false);
    expect(ar.begun()).toEqual({
      action: 'create',
      at: T0,
      calledAt: T0,
      by: MENTOR,
    });
  });

  it('запустить его до подтверждения нельзя', () => {
    expectErr(creating().begin('activate', MENTOR, T0), PENDING);
    expect(() => creating().activate(MENTOR, T0)).toThrow('начато');
  });

  it('подтверждён — такой же, как созданный сразу, событие одно', () => {
    const ar = creating();
    ar.noteCall(LATER);
    ar.confirmCreate();
    expect(ar.isUnconfirmed()).toBe(false);
    expect(ar.view()).toEqual({
      ...expectOk(StreamAr.create(input, T0)).view(),
      version: 2,
    });
    expect(ar.pullEvents()).toEqual(
      expectOk(StreamAr.create(input, T0)).pullEvents(),
    );
    expect(() => ar.confirmCreate()).toThrow('подтверждать нечего');
  });

  it('созданным считается только подтверждённый', () => {
    const ar = creating();
    const begun = ar.begun();
    if (begun === undefined) throw new Error('не начато');
    expect(ar.hasDone(begun)).toBe(false);
    ar.confirmCreate();
    expect(ar.hasDone(begun)).toBe(true);
    expect(ar.hasDone({ ...begun, at: LATER })).toBe(false);
  });

  it('отвергнутый пуст: событий нет, подтвердить нельзя', () => {
    const ar = creating();
    ar.cancelBegun(LATER);
    expect(ar.isVoid()).toBe(true);
    expect(ar.isUnconfirmed()).toBe(true);
    expect(() => ar.confirmCreate()).toThrow('подтверждать нечего');
    expect(names(ar)).toEqual([]);
  });

  it('обычный поток не ждёт и не пуст', () => {
    expect(of('active').isUnconfirmed()).toBe(false);
    expect(of('active').isVoid()).toBe(false);
  });
});

describe('StreamView: «начато» наружу не выходит', () => {
  it('ни в виде, ни в его схеме, ни в карточке', () => {
    const ar = begunOf(ACTIONS[0]);
    expect(ar.view()).not.toHaveProperty('begun');
    expect(ar.card()).not.toHaveProperty('begun');
    expect(Object.keys(StreamView.entries)).not.toContain('begun');
  });
});
