import { describe, expect, it } from 'bun:test';
import { expectOk, testUuid } from 'dmg-core/testing';
import { StudentReportAr } from './student-report.ar';

// Отметка о записи дня студента. Переходы статусов — у `ReportMark`, их держит
// `study-day.ar.test.ts`; здесь — своё: рождение и та же отметка из файла.

const T0 = Date.UTC(2026, 11, 29, 19);
const USER = testUuid('user');
const place = {
  uuid: testUuid('report'),
  studentId: testUuid('student'),
  streamId: testUuid('stream'),
  projectId: testUuid('project'),
  goalId: testUuid('goal'),
  day: '2026-12-29',
  kind: 'projectDay',
} as const;
const { projectId: _, ...studentPlace } = {
  ...place,
  kind: 'studentDay',
} as const;
/** Отметка из файла: с этим родом или без него. */
const kept = (kind?: string) => {
  const { kind: _kind, ...row } = expectOk(
    StudentReportAr.create(place, T0),
  ).snapshot();
  return StudentReportAr.restore({ ...row, ...(kind && { kind }) });
};

describe('StudentReportAr', () => {
  it('начатая запись ждёт polis и помнит цель', () => {
    const ar = expectOk(StudentReportAr.create(place, T0));

    expect(ar.reportStatus()).toBe('pending');
    expect(ar.isAwaitingPolis()).toBe(true);
    expect(ar.snapshot()).toMatchObject(place);

    expect(expectOk(ar.settleReport('sent', T0))).toBe('changed');
    expect(ar.isAwaitingPolis()).toBe(false);
  });

  it('день в цели студента — без учебного проекта', () => {
    const ar = expectOk(StudentReportAr.create(studentPlace, T0));

    expect(ar.kind()).toBe('studentDay');
    expect(ar.isAwaitingPolis()).toBe(true);
    expect(ar.snapshot()).toMatchObject(studentPlace);
    expect(ar.snapshot()).not.toHaveProperty('projectId');
  });

  it.each([
    ['projectWeek', { ...place, kind: 'projectWeek' }],
    ['studentWeek', { ...studentPlace, kind: 'studentWeek' }],
  ] as const)('неделя — та же отметка своего рода: %s', (kind, week) => {
    const ar = expectOk(StudentReportAr.create(week, T0));

    expect(ar.kind()).toBe(kind);
    expect(ar.isAwaitingPolis()).toBe(true);
    expect(ar.snapshot()).toMatchObject(week);
  });

  it('дни и недели ведут разные задания: каждое узнаёт свои', () => {
    const kinds = ['projectDay', 'studentDay', 'projectWeek', 'studentWeek'];
    const periods = kinds.map((it) => kept(it).period());

    expect(periods).toEqual(['day', 'day', 'week', 'week']);
    expect(kept().period()).toBe('day');
    expect(kept('studentMonth').period()).toBeUndefined();
  });

  it('без рода — день в цели проекта, начатый прежней версией', () => {
    expect(kept().kind()).toBe('projectDay');
    expect(kept().isFromEarlierVersion()).toBe(true);
    expect(kept('projectDay').isFromEarlierVersion()).toBe(false);
  });

  it('незнакомый род из файла новой версии — не наше дело: не ждёт', () => {
    expect(kept('studentMonth').kind()).toBeUndefined();
    expect(kept('studentMonth').isAwaitingPolis()).toBe(false);
    expect(kept('studentMonth').isFromEarlierVersion()).toBe(false);
  });

  it('просьба стереть из файла v0.39.0: ждёт, ответ о записи её не затирает, кончается стёртой', () => {
    const ar = StudentReportAr.restore({
      ...expectOk(StudentReportAr.create(place, T0)).snapshot(),
      report: { status: 'erasing', askedBy: USER },
      version: 2,
    });

    expect(ar.isAwaitingPolis()).toBe(true);
    expect(expectOk(ar.settleReport('sent', T0))).toBe('unchanged');
    expectOk(ar.settleReport('erased', T0));

    expect(ar.snapshot().report).toEqual({ status: 'erased', askedBy: USER });
  });
});
