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
