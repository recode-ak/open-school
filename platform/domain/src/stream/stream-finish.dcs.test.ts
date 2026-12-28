import { describe, expect, it } from 'bun:test';
import { expectOk } from 'dmg-core/testing';
import { StreamAr } from './stream/stream.ar';
import { MENTOR, STEP_1, stored } from './stream/stream.fixture';
import { StreamFinishDcs } from './stream-finish.dcs';
import { StudentAr } from './student/student.ar';
import {
  DAY,
  issued,
  stored as studentStored,
  T0,
} from './student/student.fixture';

// Каким методом завершается каждое начатое действие потока. Что метод меняет —
// `stream.ar.test.ts` и `stream-launch.dcs.test.ts`; здесь — выбор метода,
// момент и автор из «начатого».

const AT = T0 + DAY;
const REMOVE_AT = AT + 7 * DAY;
const begun = (action: 'create' | 'activate' | 'complete') => ({
  begun: { action, at: AT, by: MENTOR, calledAt: AT + 5 },
});
const finish = (stream: StreamAr, students: readonly StudentAr[] = []) => {
  const changed = new StreamFinishDcs(stream, students).finish(REMOVE_AT);
  return { changed, events: stream.pullEvents().map((event) => event.name) };
};

describe('StreamFinishDcs.finish', () => {
  it('создан — виден в наборе', () => {
    const stream = StreamAr.restore(stored('enrollment', begun('create')));

    expect(finish(stream).events).toEqual(['stream.stream.created']);
    expect(stream.isUnconfirmed()).toBe(false);
    expect(stream.snapshot()).toMatchObject({ updatedAt: AT });
  });

  it('запущен — студенты начинают моментом нажатия и возвращаются на запись', () => {
    const stream = StreamAr.restore(stored('enrollment', begun('activate')));
    const student = StudentAr.restore(studentStored('enrolled'));

    const { changed, events } = finish(stream, [student]);

    expect(changed).toEqual([student]);
    expect(student.snapshot().steps).toEqual([issued(STEP_1, AT)]);
    expect(events).toEqual(['stream.stream.launched']);
    expect(stream.snapshot()).toMatchObject({
      status: 'active',
      launchedAt: AT,
      launchedBy: MENTOR,
    });
    expect(stream.begun()).toBeUndefined();
  });

  it('завершён — тема живёт до срока, студенты не меняются', () => {
    const stream = StreamAr.restore(
      stored('active', { ...begun('complete'), topic: { handle: '-1:2' } }),
    );
    const student = StudentAr.restore(studentStored('enrolled'));

    const { changed, events } = finish(stream, [student]);

    expect(changed).toEqual([]);
    expect(events).toEqual(['stream.stream.completed']);
    expect(stream.snapshot()).toMatchObject({
      status: 'completed',
      completedAt: AT,
      completedBy: MENTOR,
      topic: { removeAt: REMOVE_AT },
    });
    expect(stream.begun()).toBeUndefined();
  });

  it('ничего не начато — ошибка кода', () => {
    const stream = StreamAr.restore(stored('active'));
    expect(() => finish(stream)).toThrow('завершать нечего');
  });

  it('начинали тем же методом — завершается и настоящее «начато»', () => {
    const stream = StreamAr.restore(stored('active'));
    expectOk(stream.begin('complete', MENTOR, AT));

    expect(finish(stream).events).toEqual(['stream.stream.completed']);
  });
});
