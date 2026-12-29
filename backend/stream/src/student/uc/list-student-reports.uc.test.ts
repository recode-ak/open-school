import { beforeEach, describe, expect, it } from 'bun:test';
import {
  EraseStudentReportUcDef,
  ListStudentReportsUcDef,
  StreamModuleDef,
} from '@o-scl/domain/stream';
import { CoreErrors } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import { expectErr, expectOk, testUuid } from 'dmg-core/testing';
import { StudentReportId } from '../../student-report/student-report-id';
import { ReportsStub } from '../../study-day/reports-stub.fixture';
import { EraseStudentReportUc } from './erase-student-report.uc';
import { ListStudentReportsUc } from './list-student-reports.uc';
import {
  makeEnv,
  mentor,
  moderator,
  owner,
  REQ,
  STUDENT,
  stranger,
  studentState,
  USER,
} from './student-uc.fixture';

// Записи о днях студента и просьба стереть: только ему самому.

const DAY = '2026-12-29';
const GOAL = testUuid('goal');
const PROJECT = testUuid('project');
const REPORT = StudentReportId.of(STUDENT, GOAL, DAY);
const TEXT = '6 шагов урока «Функции», урок ещё не закончен.';
const asked = { studentId: STUDENT, goalId: GOAL, day: DAY };

let env: ReturnType<typeof makeEnv>;
let reports: ReportsStub;
let list: ListStudentReportsUc;
let erase: EraseStudentReportUc;

const records = async () =>
  expectOk(await list.handle({ studentId: STUDENT }, owner, REQ)).records;

beforeEach(() => {
  env = makeEnv(Date.UTC(2026, 11, 30, 5));
  reports = new ReportsStub();
  const deps = { ...env.deps, facades: new ModuleFacades([reports.facade]) };
  list = new ListStudentReportsUc(deps, StreamModuleDef);
  erase = new EraseStudentReportUc(deps, StreamModuleDef);
  // Ушедший смотрит и стирает так же
  env.seedStudents(
    studentState('abandoned', {
      goals: [
        {
          goalId: testUuid('top'),
          closed: true,
          projects: [{ projectId: PROJECT, goalId: GOAL, closed: true }],
        },
      ],
    }),
  );
  const words = { polisId: testUuid('polis'), day: DAY, erased: false };
  const about = { ...words, goalId: GOAL, personId: USER };
  reports.put(REPORT, { ...about, text: TEXT });
  // Другая запись того же человека — не этого потока
  reports.put(testUuid('alien'), { ...about, text: 'чужое' });
});

describe('listStudentReports', () => {
  it('свои записи этого потока: день, проект, слова', async () => {
    expect(await records()).toStrictEqual([
      {
        id: REPORT,
        goalId: GOAL,
        day: DAY,
        project: 'Учебный проект',
        state: 'shown',
        text: TEXT,
      },
    ]);
  });

  it('polis молчит — отказ «сервис недоступен»', async () => {
    reports.refuse(
      'listPersonReports',
      CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'reports' }),
    );

    const res = await list.handle({ studentId: STUDENT }, owner, REQ);

    expectErr(res, 'SERVICE_UNAVAILABLE');
  });
});

describe('eraseStudentReport', () => {
  it('отметка потеряна — заводится; в списке «ждёт стирания»; повтор не пишет', async () => {
    expectOk(await erase.handle(asked, owner, REQ));
    expectOk(await erase.handle(asked, owner, REQ));

    const mark = await env.studentReports.findById(REPORT);
    expect(mark?.view()).toMatchObject({
      projectId: PROJECT,
      report: { status: 'erasing', askedBy: USER },
    });
    expect(env.studentReports.saved).toHaveLength(1);
    expect(await records()).toMatchObject([{ state: 'erasing' }]);
    expect(reports.calls).not.toContain('eraseReport');
  });

  it('цель не из его учёбы — такой записи нет', async () => {
    const input = { ...asked, goalId: testUuid('alien-goal') };

    expectErr(
      await erase.handle(input, owner, REQ),
      'STUDENT_REPORT_NOT_FOUND',
    );
    expect(env.studentReports.saved).toStrictEqual([]);
  });
});

describe.each([
  [ListStudentReportsUcDef.name, () => list, { studentId: STUDENT }],
  [EraseStudentReportUcDef.name, () => erase, asked],
] as const)('%s — чужим отказ', (_, uc, input) => {
  it.each([
    ['другой студент', stranger],
    ['ментор потока', mentor],
    ['модератор', moderator],
  ])('%s — ACCESS_DENIED, polis не спрошен', async (__, caller) => {
    const res = await uc().handle(input as never, caller, REQ);

    expectErr(res, 'ACCESS_DENIED');
    expect(reports.calls).toStrictEqual([]);
    expect(env.studentReports.saved).toStrictEqual([]);
  });
});
