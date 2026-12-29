import { describe, expect, it } from 'bun:test';
import { LocalZone } from '@o-scl/kernel';
import { testUuid } from 'dmg-core/testing';
import * as v from 'valibot';
import { SchoolDay } from './school-day';
import { StreamAr } from './stream/stream.ar';
import {
  MENTOR,
  STREAM,
  stored as streamStored,
} from './stream/stream.fixture';
import type { StreamState } from './stream/stream.state';
import type { PolisTask } from './stream-holds.types';
import { StreamTasks } from './stream-tasks';
import { StreamTaskRefs } from './stream-tasks.const';
import { StudentAr } from './student/student.ar';
import { stored } from './student/student.fixture';

// Когда пора запускать — `StreamAr.isStartDue`, кто мешает завершить —
// `StreamMembersDqs.completable`, что держит полис — `StreamHoldsDqs`: их ветки
// в их тестах.

const HOUR = 3_600_000;
const DAY_MS = 24 * HOUR;
const POLIS = testUuid(900);
const DAY = new SchoolDay(LocalZone.of('Asia/Oral'));
/** Старт 01.09.2026 в 19:00 школы; пора — в 09:00 того же дня. */
const START = Date.UTC(2026, 8, 1, 14);
const DUE = Date.UTC(2026, 8, 1, 4);
/** Последний исход. */
const ENDED = DUE + 60 * 24 * HOUR;

const rule = (
  status: StreamState['status'],
  extra: Partial<StreamState> = {},
) =>
  new StreamTasks(
    StreamAr.restore(streamStored(status, { startDate: START, ...extra })),
    { polisId: POLIS, day: DAY },
  );
const student = (n: number, completedAt: number) =>
  StudentAr.restore(
    stored('advanced', {
      uuid: testUuid(n),
      userId: testUuid(100 + n),
      completedAt,
    }),
  );
type TaskName = keyof typeof StreamTaskRefs;
/** Ожидаемое дело; `refs` — по схеме вида: ею их разбирает карточка. */
const task = (name: TaskName, text: string, since: number) => ({
  ...{ kind: `stream.${name}`, text, since },
  key: STREAM,
  refs: v.parse(StreamTaskRefs[name], { streamId: STREAM }),
  personIds: [MENTOR],
  polisId: POLIS,
});

describe('StreamTasks.startDue — «Запустить поток»', () => {
  const START_DUE = task('startDue', 'Запустить поток', DUE);

  it('пора — ментору, с мига «пора»', () => {
    expect(rule('enrollment').startDue(DUE + HOUR)).toEqual([START_DUE]);
  });

  it('не пора или поток уже идёт — дела нет', () => {
    expect(rule('enrollment').startDue(DUE - 1)).toEqual([]);
    expect(rule('active').startDue(DUE)).toEqual([]);
  });
});

describe('StreamTasks — чем команда меняет «Запустить поток»', () => {
  const KEY = { kind: 'stream.startDue', key: STREAM };
  const moved = (startDate: number, at: number) =>
    rule('enrollment', { startDate }).reschedule(
      rule('enrollment').startDue(at),
      at,
    );

  it('запустили — решено; раньше дня старта дела не было', () => {
    expect(rule('enrollment').launch(DUE)).toEqual([
      { ...KEY, outcome: 'done' },
    ]);
    expect(rule('enrollment').launch(DUE - 1)).toEqual([]);
  });

  it('перенесли на потом — отменено; время в тот же день — дело прежнее', () => {
    expect(moved(START + DAY_MS, DUE)).toEqual({
      closing: [{ ...KEY, outcome: 'cancelled' }],
      opening: [],
    });
    expect(moved(START + HOUR, DUE)).toEqual({ closing: [], opening: [] });
  });

  it('перенесли на сегодня — открыто тихо', () => {
    expect(moved(START - DAY_MS, DUE - HOUR)).toMatchObject({
      closing: [],
      opening: [{ ...KEY, since: DUE - DAY_MS, quiet: true }],
    });
  });
});

describe('StreamTasks.completable — «Завершить поток»', () => {
  const closed = (at: number, kind = 'peer-review.studentReview') =>
    ({
      text: 'Дело',
      closed: { at },
      app: { name: 'open-school', kind, key: 'о' },
    }) as const;
  const open: PolisTask = {
    text: 'Дело',
    app: { name: 'open-school', kind: 'peer-review.studentReview', key: 'о' },
  };
  const completable = (
    at: number,
    tasks: readonly PolisTask[] = [],
    students: readonly StudentAr[] = [
      student(1, ENDED - HOUR),
      student(2, ENDED),
    ],
  ) => rule('active').completable({ students, tasks }, at);

  it('час после последнего исхода прошёл, в полисе пусто — ментору, с последнего исхода', () => {
    expect(completable(ENDED + HOUR)).toEqual([
      task('completable', 'Завершить поток', ENDED),
    ]);
  });

  it('час ещё не прошёл — дела нет: окна отзывов могли не открыться', () => {
    expect(completable(ENDED + HOUR - 1)).toEqual([]);
  });

  it('последнее другое дело закрыто позже исхода — ждёт с его закрытия', () => {
    const tasks = [closed(ENDED + 5 * HOUR), closed(ENDED + 2 * HOUR)];

    expect(completable(ENDED + 6 * HOUR, tasks)).toMatchObject([
      { since: ENDED + 5 * HOUR },
    ]);
  });

  it('в полисе открыто другое дело — нет', () => {
    expect(completable(ENDED + DAY_MS, [open])).toEqual([]);
  });

  it('кто-то учится — нет', () => {
    const studying = StudentAr.restore(stored('active', { uuid: testUuid(3) }));

    expect(
      completable(ENDED + DAY_MS, [], [student(1, ENDED), studying]),
    ).toEqual([]);
  });

  it('начато действие потока или записи — нет: чем кончится, неизвестно', () => {
    const begun = {
      action: 'complete',
      ...{ by: MENTOR, at: ENDED, calledAt: ENDED },
    } as const;
    const reinstated = StudentAr.restore(
      stored('advanced', {
        completedAt: ENDED,
        begun: { ...begun, action: 'reinstate' },
      }),
    );

    expect(
      rule('active', { begun }).completable(
        { students: [student(1, ENDED)], tasks: [] },
        ENDED + DAY_MS,
      ),
    ).toEqual([]);
    expect(completable(ENDED + DAY_MS, [], [reinstated])).toEqual([]);
  });
});
