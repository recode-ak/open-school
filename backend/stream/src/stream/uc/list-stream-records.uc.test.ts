import { beforeEach, describe, expect, it } from 'bun:test';
import {
  EraseStreamRecordUcDef,
  ListStreamRecordsUcDef,
  StreamModuleDef,
} from '@o-scl/domain/stream';
import { CoreErrors } from 'dmg-core';
import { ModuleFacades } from 'dmg-core/app';
import { expectErr, expectOk } from 'dmg-core/testing';
import { DerivedPolisIds } from '../../polis/derived-polis-ids';
import {
  makeEnv,
  SCHOOL_POLIS,
  STREAM,
  streamOf,
} from '../../student/uc/student-uc.fixture';
import { ReportsStub } from '../../study-day/reports-stub.fixture';
import { StreamDayReportId } from '../../study-day/stream-day-report-id';
import { StudyDayId } from '../../study-day/study-day-id';
import { EraseStreamRecordUc } from './erase-stream-record.uc';
import { ListStreamRecordsUc } from './list-stream-records.uc';
import {
  mentor,
  moderator,
  otherMentor,
  REQ,
  student,
} from './stream-uc.fixture';

// Записи потока в polis и просьба стереть: только ментору этого потока.

const DAY = '2026-12-29';
const POLIS = new DerivedPolisIds(SCHOOL_POLIS, STREAM).polisId;
const REPORT = StreamDayReportId.of(STREAM, DAY);

let env: ReturnType<typeof makeEnv>;
let reports: ReportsStub;
let list: ListStreamRecordsUc;
let erase: EraseStreamRecordUc;

beforeEach(() => {
  env = makeEnv(Date.UTC(2026, 11, 30, 5));
  reports = new ReportsStub();
  const deps = { ...env.deps, facades: new ModuleFacades([reports.facade]) };
  list = new ListStreamRecordsUc(deps, StreamModuleDef);
  erase = new EraseStreamRecordUc(deps, StreamModuleDef);
  env.seedStreams(streamOf('active', { title: 'Основы JS' }));
  reports.put(REPORT, {
    polisId: POLIS,
    day: DAY,
    text: 'Занимались двое.',
    erased: false,
  });
});

const asked = { streamId: STREAM, day: DAY };

describe('listStreamRecords', () => {
  it('ментору потока — название и записи, свой итог можно стереть', async () => {
    const res = await list.handle({ streamId: STREAM }, mentor, REQ);

    expect(expectOk(res)).toMatchObject({
      title: 'Основы JS',
      records: [{ id: REPORT, day: DAY, state: 'shown', canErase: true }],
    });
  });

  it('polis молчит — отказ «сервис недоступен»', async () => {
    reports.refuse(
      'listReports',
      CoreErrors.SERVICE_UNAVAILABLE.make({ service: 'reports' }),
    );

    const res = await list.handle({ streamId: STREAM }, mentor, REQ);

    expectErr(res, 'SERVICE_UNAVAILABLE');
  });
});

describe('eraseStreamRecord', () => {
  it('отметка в дне, в списке запись «ждёт стирания»; повтор не пишет', async () => {
    expectOk(await erase.handle(asked, mentor, REQ));
    expectOk(await erase.handle(asked, mentor, REQ));

    const day = await env.studyDays.findById(StudyDayId.of(STREAM, DAY));
    expect(day?.reportStatus()).toBe('erasing');
    expect(env.studyDays.saved).toHaveLength(1);
    const res = expectOk(await list.handle({ streamId: STREAM }, mentor, REQ));
    expect(res.records[0]).toMatchObject({
      state: 'erasing',
      canErase: false,
    });
    expect(reports.calls).not.toContain('eraseReport');
  });
});

describe.each([
  [ListStreamRecordsUcDef.name, () => list, { streamId: STREAM }],
  [EraseStreamRecordUcDef.name, () => erase, asked],
] as const)('%s — чужим отказ', (_, uc, input) => {
  it.each([
    ['студент', student],
    ['ментор другого потока', otherMentor],
    ['модератор', moderator],
  ])('%s — ACCESS_DENIED, polis не спрошен', async (__, caller) => {
    const res = await uc().handle(input as never, caller, REQ);

    expectErr(res, 'ACCESS_DENIED');
    expect(reports.calls).toStrictEqual([]);
    expect(env.studyDays.saved).toStrictEqual([]);
  });
});
