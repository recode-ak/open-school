import { beforeEach, describe, expect, it } from 'bun:test';
import { StreamModuleDef } from '@o-scl/domain/stream/contract';
import { expectOk } from 'dmg-core/testing';
import { AcceptGroupLeaveUc } from './accept-group-leave.uc';
import {
  BEGUN,
  makeEnv,
  type mentor,
  OTHER_STREAM,
  REQ,
  STREAM,
  STUDENT,
  streamOf,
  studentState,
  system,
  USER,
} from './student-uc.fixture';

// Уход из группы студентов: факт о студенте — событие на каждой его живой
// записи в потоках школы, статус записи не меняется (уход из группы — не уход
// с потока). Не студент и выбывший — пустой успех, без событий; что считается
// живой записью и школой записи — в тесте `SchoolStudentDqs`.

const OTHER_STUDENT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const OTHER_SCHOOL = 'a0000000-0000-4000-8000-0000000000ff';

let env: ReturnType<typeof makeEnv>;

const ask = (userId = USER, caller: typeof system | typeof mentor = system) =>
  new AcceptGroupLeaveUc(env.deps, StreamModuleDef).handle(
    { userId },
    caller,
    REQ,
  );

const events = () =>
  env.ctx.published.map((event) => [event.name, event.payload]);

beforeEach(() => {
  env = makeEnv();
  env.seedStreams(streamOf('active'));
});

describe('AcceptGroupLeaveUc', () => {
  it('две живые записи в двух потоках школы: событие leftGroup по каждой, статусы прежние, версия 1', async () => {
    env.seedStreams(
      streamOf('active'),
      streamOf('active', { uuid: OTHER_STREAM }),
    );
    env.seedStudents(
      studentState('active'),
      studentState('enrolled', { uuid: OTHER_STUDENT, streamId: OTHER_STREAM }),
    );

    expect(expectOk(await ask())).toEqual({});

    expect(events()).toEqual([
      [
        'stream.student.leftGroup',
        { streamId: STREAM, studentId: STUDENT, userId: USER },
      ],
      [
        'stream.student.leftGroup',
        { streamId: OTHER_STREAM, studentId: OTHER_STUDENT, userId: USER },
      ],
    ]);
    const first = env.students.restoredOrThrow(STUDENT).view();
    const second = env.students.restoredOrThrow(OTHER_STUDENT).view();
    expect([first.status, first.version]).toEqual(['active', 1]);
    expect([second.status, second.version]).toEqual(['enrolled', 1]);
  });

  it('одна запись начата — событие только по другой, начатая не тронута', async () => {
    env.seedStreams(
      streamOf('active'),
      streamOf('active', { uuid: OTHER_STREAM }),
    );
    env.seedStudents(
      studentState('active', { begun: BEGUN }),
      studentState('enrolled', { uuid: OTHER_STUDENT, streamId: OTHER_STREAM }),
    );

    expect(expectOk(await ask())).toEqual({});

    expect(events()).toEqual([
      [
        'stream.student.leftGroup',
        { streamId: OTHER_STREAM, studentId: OTHER_STUDENT, userId: USER },
      ],
    ]);
  });

  it('живая запись в потоке другой школы — событий нет, запись не сохранена', async () => {
    env.seedStreams(
      streamOf('active', { uuid: OTHER_STREAM, schoolId: OTHER_SCHOOL }),
    );
    env.seedStudents(studentState('active', { streamId: OTHER_STREAM }));

    expect(expectOk(await ask())).toEqual({});

    expect(events()).toEqual([]);
    expect(env.students.saved).toEqual([]);
  });
});
