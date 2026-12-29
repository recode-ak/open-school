import { describe, expect, it } from 'bun:test';
import { TaskTurnsFake } from '@o-scl/domain/projects/testing';
import {
  ListStreamsUcDef,
  RemoveStreamTopicsJobDef,
} from '@o-scl/domain/stream/contract';
import { ok } from 'dmg-core';
import { ModuleFacades, Trace } from 'dmg-core/app';
import {
  AwaitingBus,
  expectOk,
  testAppContext,
  testTrace,
  testUuid,
  useTempDir,
} from 'dmg-core/testing';
import { GroupSetupSlot } from './group-setup/group-setup.slot';
import {
  EnrollmentAttemptJsonRepo,
  GroupParticipantJsonRepo,
  GroupReviewJsonRepo,
  GroupSetupJsonRepo,
  StreamJsonRepo,
  StreamNumeratorJsonRepo,
  StudentJsonRepo,
  StudentReportJsonRepo,
  StudyDayJsonRepo,
} from './infra';
import { created } from './stream/stream-topics-uc.fixture';
import {
  mentor,
  SCHOOL,
  SCHOOL_ZONE,
  STREAM,
  state,
  T0,
} from './stream/uc/stream-uc.fixture';
import { createStreamModule } from './stream.module';
import { StreamTopicsFake } from './topics/stream-topics.fake';
import { HANDLE } from './topics/stream-topics.fixture';
import { StreamTopicsSlot } from './topics/stream-topics.slot';

// Smoke модуля (D-127): модуль собран на настоящих json-репозиториях во
// временном каталоге и пишет на диск — одна команда через `dispatch`, одна
// доставка события через `subscribe`, один `runJob`. Сценарии UC — в их тестах.
// Порт тем — фейк: за ним бот, не код модуля.

const dir = useTempDir('stream-module-');
const DAY = 24 * 60 * 60 * 1000;
const DUE = T0 + 30 * DAY;

/** Файлы репозиториев — как в живом корне данных: по файлу на агрегат. */
const file = (name: string) => dir().file(`${name}.json`);

function makeModule(now = T0) {
  const bus = new AwaitingBus();
  const { app } = testAppContext({ at: now });
  const port = new StreamTopicsFake();
  port.createOutcome = () => ok(HANDLE);
  const topics = new StreamTopicsSlot();
  topics.bind(port);
  const module = createStreamModule({
    app: { ...app, bus },
    facades: new ModuleFacades(),
    streams: new StreamJsonRepo(file('streams')),
    students: new StudentJsonRepo(file('students')),
    participants: new GroupParticipantJsonRepo(file('participants')),
    attempts: new EnrollmentAttemptJsonRepo(file('attempts')),
    groupReviews: new GroupReviewJsonRepo(file('group-reviews')),
    streamNumerators: new StreamNumeratorJsonRepo(file('numerators')),
    studyDays: new StudyDayJsonRepo(file('study-days')),
    studentReports: new StudentReportJsonRepo({
      projectDays: file('student-reports'),
      studentGoals: file('student-goal-reports'),
    }),
    groupSetups: new GroupSetupJsonRepo(file('group-setups')),
    schoolId: SCHOOL,
    polis: { id: testUuid(9), namePrefix: 'u7-school' },
    school: {
      organizerIds: () => [],
      rolesOf: () => [],
      groupInviteUrl: () => undefined,
    },
    schoolZone: SCHOOL_ZONE,
    topicLifetimeDays: 7,
    alumniReviewMonths: 6,
    streamNumberBase: 9,
    topics,
    groupSetup: new GroupSetupSlot(),
    taskTurns: new TaskTurnsFake(),
  });
  return { module, bus, port };
}

/** Потоки, уже лежащие на диске к началу теста. */
const seed = (...rows: unknown[]) =>
  Bun.write(file('streams'), JSON.stringify(rows));

/** Поток с диска — новым экземпляром репозитория, а не тем, что у модуля. */
const fromDisk = (streamId: string) =>
  new StreamJsonRepo(file('streams')).findById(streamId);

describe('createStreamModule', () => {
  it('dispatch: listStreams ментором читает потоки с диска', async () => {
    await seed(
      state('enrollment'),
      state('completed', { uuid: crypto.randomUUID() }),
    );
    const { module } = makeModule();

    const streams = expectOk(
      await module.dispatch(
        ListStreamsUcDef.command({ mentorId: mentor.subject().uuid }),
        mentor,
        testTrace(),
      ),
    );

    expect(streams.map((s) => s.status).sort()).toEqual([
      'completed',
      'enrollment',
    ]);
  });

  it('subscribe: stream.created на шине — тема создана, ссылка записана в поток на диске', async () => {
    await seed(state('enrollment'));
    const { module, bus, port } = makeModule();
    const off = module.subscribe();

    bus.publish(created());
    await bus.delivered();
    off();

    expect(port.calls).toHaveLength(1);
    expect((await fromDisk(STREAM))?.topicPlace()?.topic).toBe(HANDLE);
  });

  it('runJob: тема, чей срок наступил, удалена — факт записан в поток на диске', async () => {
    await seed(
      state('completed', { topic: { handle: HANDLE, removeAt: T0 + DAY } }),
    );
    const { module, port } = makeModule(DUE);

    const report = await module.runJob(
      RemoveStreamTopicsJobDef,
      Trace.forJob(RemoveStreamTopicsJobDef),
    );

    expect(expectOk(report)).toEqual({ processed: 1, failed: 0 });
    expect(port.calls).toEqual([{ op: 'remove', topic: HANDLE }]);
    expect((await fromDisk(STREAM))?.isTopicRemoved()).toBe(true);
  });
});
