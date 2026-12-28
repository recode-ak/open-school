import { expect, test } from 'bun:test';
import { mockData } from './mock';
import type { Id, Moment, StudentRecord } from './mock.types';

const { now, people, modules, streams, records, requests } = mockData;
const { tasks, reviews, personPages } = mockData;

const DAY_MS = 24 * 60 * 60 * 1000;
const ms = (moment: Moment): number => Date.parse(moment);

/** Запись по ключу; нет — тест падает с именем ключа. */
function byId<T extends { readonly id: Id }>(list: readonly T[], id: Id): T {
  const found = list.find((it) => it.id === id);
  if (found === undefined) throw new Error(`Нет такого ключа: ${id}`);
  return found;
}

function programOf(record: StudentRecord) {
  const { moduleId } = byId(streams, record.streamId);
  const { projects } = byId(modules, moduleId);
  const lessons = projects.flatMap((it) => it.lessons);
  const stepIds = lessons.flatMap((it) => it.steps.map((step) => step.id));
  if (record.currentStepId !== null) {
    expect(stepIds).toContain(record.currentStepId);
  }
  const done =
    record.currentStepId === null
      ? stepIds.length
      : stepIds.indexOf(record.currentStepId);
  const passed = new Set(stepIds.slice(0, done));
  const isPassed = (lesson: (typeof lessons)[number]) =>
    lesson.steps.every((step) => passed.has(step.id));
  return { projects, lessons, stepIds, done, isPassed };
}

test('ссылки ведут на существующее, ключи не повторяются', () => {
  const steps = modules.flatMap((m) =>
    m.projects.flatMap((p) => p.lessons.flatMap((l) => l.steps)),
  );
  const sessions = records.flatMap((it) => it.sessions);
  const lists: (readonly { readonly id: Id }[])[] = [
    [people, modules, streams, records, requests].flat(),
    [tasks, reviews, personPages, sessions, steps].flat(),
  ];
  for (const list of lists) {
    expect(new Set(list.map((it) => it.id)).size).toBe(list.length);
  }
  for (const it of streams) {
    byId(modules, it.moduleId);
    byId(people, it.mentorId);
    if (it.captainId !== null) byId(people, it.captainId);
  }
  for (const it of [...records, ...requests]) {
    byId(people, it.personId);
    byId(streams, it.streamId);
  }
  for (const it of records) if (it.outcome) byId(people, it.outcome.byId);
  for (const it of tasks) {
    byId(people, it.assigneeId);
    if (it.kind === 'enrollment-request') byId(requests, it.requestId);
    else byId(records, it.recordId);
  }
  for (const it of reviews) {
    byId(people, it.authorId);
    byId(people, it.subjectId);
    byId(streams, it.streamId);
  }
  for (const page of personPages) {
    byId(people, page.personId);
    if (!page.school.received) continue;
    const { reviewIds, studies, lastStudiedAt } = page.school.value;
    const about = reviews.filter((it) => it.subjectId === page.personId);
    expect([...reviewIds].sort()).toEqual(about.map((it) => it.id).sort());
    const own = records.filter((it) => it.personId === page.personId);
    expect(own.map((it) => it.lastStudiedAt)).toContain(lastStudiedAt);
    if (!studies.received) continue;
    for (const { recordId, streamId, status } of studies.value) {
      expect(byId(own, recordId)).toMatchObject({ streamId, status });
    }
  }
});

test('моменты не позже now, кроме сроков впереди', () => {
  const visit = (value: unknown, key: string): void => {
    if (typeof value === 'string') {
      const isMoment = /^\d{4}-\d\d-\d\dT/.test(value);
      if (!isMoment || key === 'returnUntil') return;
      if (ms(value) > ms(now)) throw new Error(`${key}: ${value} позже now`);
    } else if (value !== null && typeof value === 'object') {
      for (const [name, it] of Object.entries(value)) visit(it, name);
    }
  };
  visit(mockData, '');
  for (const { status, startsOn, finishedOn } of streams) {
    const today = now.slice(0, 10);
    expect(startsOn > today).toBe(status === 'enrolling');
    expect(finishedOn !== null).toBe(status === 'finished');
    if (finishedOn !== null) expect(finishedOn <= today).toBe(true);
  }
});

test.each(records.map((it) => [it.id, it] as const))(
  'занятия и простой: %s',
  (_, record) => {
    const { stepIds, done } = programOf(record);
    const completed = record.sessions.flatMap((it) => it.completed);
    expect(completed.map((it) => it.stepId)).toEqual(
      stepIds.slice(done - completed.length, done),
    );

    const moments = record.sessions.flatMap((it) => [
      it.startedAt,
      ...it.completed.map((step) => step.at),
      ...(it.closed === null ? [] : [it.closed.at]),
    ]);
    expect(moments.map(ms)).toEqual(moments.map(ms).sort((a, b) => a - b));
    expect(record.lastStudiedAt).toBe(completed.at(-1)?.at ?? null);

    const { idle, lastStudiedAt } = record;
    if (idle === null || lastStudiedAt === null) return;
    const days = Math.floor((ms(now) - ms(lastStudiedAt)) / DAY_MS);
    expect(idle.days).toBe(days);
  },
);

test('числа polis сходятся с записями и программой', () => {
  for (const { personId, polis } of personPages) {
    if (!polis.received) continue;
    const own = records.filter((it) => it.personId === personId);
    expect(polis.value.memberships).toEqual(
      own
        .map((record) => {
          const { projects, lessons, isPassed } = programOf(record);
          const { startsOn } = byId(streams, record.streamId);
          return {
            startsOn,
            membership: {
              streamId: record.streamId,
              role: 'member' as const,
              goalsDone: projects.filter((it) => it.lessons.every(isPassed))
                .length,
              goalsTotal: projects.length,
              lessonsDone: lessons.filter(isPassed).length,
              lessonsTotal: lessons.length,
            },
          };
        })
        .sort((a, b) => (a.startsOn < b.startsOn ? -1 : 1))
        .map((it) => it.membership),
    );
  }
});
