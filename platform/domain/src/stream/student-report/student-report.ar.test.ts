import { describe, expect, it } from 'bun:test';
import { expectOk, testUuid } from 'dmg-core/testing';
import { StudentReportAr } from './student-report.ar';

// Отметка о записи дня студента. Переходы статусов — у `ReportMark`, их держит
// `study-day.ar.test.ts`; здесь — своё: рождение и запрет записи после просьбы.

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

  it('просьба стереть: кто просил — запомнено, повтор ничего не меняет', () => {
    const ar = expectOk(StudentReportAr.create(place, T0));

    expect(expectOk(ar.askErase(USER, T0))).toBe('changed');
    expect(expectOk(ar.askErase(USER, T0))).toBe('unchanged');
    expect(expectOk(ar.settleReport('sent', T0))).toBe('unchanged');
    expect(ar.snapshot().report).toEqual({ status: 'erasing', askedBy: USER });

    expectOk(ar.settleReport('erased', T0));
    expect(ar.reportStatus()).toBe('erased');
  });
});
