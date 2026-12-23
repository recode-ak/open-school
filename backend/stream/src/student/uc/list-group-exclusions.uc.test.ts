import { beforeEach, describe, expect, it } from 'bun:test';
import type { SchoolRole } from '@o-scl/domain/member/contract';
import {
  STUDENT_GROUP_KEY,
  StreamModuleDef,
} from '@o-scl/domain/stream/contract';
import { expectOk } from 'dmg-core/testing';
import {
  approvedBy,
  makeEnv,
  participantState,
} from '../../group-participant/group-participant-uc.fixture';
import { ListGroupExclusionsUc } from './list-group-exclusions.uc';
import {
  type mentor,
  REQ,
  STUDENT,
  studentState,
  system,
  T0,
  USER,
} from './student-uc.fixture';

// Кого исключить из группы студентов — query по событию `student.abandoned`
// (потребитель — реакция сообщества `studentExclusion`, D-UI-59). Вызывается
// без субъекта, поэтому читает текущее состояние: цель — из записи студента,
// вернувшегося не исключает, роли школы спрашивает у порта `school` по
// пользователю записи, запись участника группы — по id человека (решение
// организатора о принятой заявке — основание). Ветки оснований — в тестах
// `GroupBasesDqs`.

const OTHER_STUDENT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

let env: ReturnType<typeof makeEnv>;

type RolesOf = (userId: string) => readonly SchoolRole[];

const ask = (
  studentId = STUDENT,
  caller: typeof system | typeof mentor = system,
  rolesOf: RolesOf = () => [],
) => {
  const school = {
    organizerIds: () => [],
    rolesOf,
    groupInviteUrl: () => undefined,
  };
  return new ListGroupExclusionsUc(
    { ...env.deps, school },
    StreamModuleDef,
  ).handle({ studentId }, caller, REQ);
};

beforeEach(() => {
  env = makeEnv();
});

describe('ListGroupExclusionsUc', () => {
  it('запись выбыла — цель берётся из записи, ничего не записано', async () => {
    env.seedStudents(studentState('abandoned'));

    expect(expectOk(await ask())).toEqual([
      { community: STUDENT_GROUP_KEY, person: USER },
    ]);
    expect(env.students.saved).toEqual([]);
  });

  it('пользователь снова учится (другая живая запись) — пусто', async () => {
    env.seedStudents(
      studentState('abandoned'),
      studentState('enrolled', { uuid: OTHER_STUDENT }),
    );

    expect(expectOk(await ask())).toEqual([]);
  });

  it('записи нет — пусто, не ошибка', async () => {
    env.seedStudents();

    expect(expectOk(await ask())).toEqual([]);
  });

  it('роль школы у пользователя записи — пусто; роли спрашиваются по userId записи, а не по id записи', async () => {
    env.seedStudents(studentState('abandoned'));
    const asked: string[] = [];

    const res = await ask(STUDENT, system, (userId) => {
      asked.push(userId);
      return userId === USER ? ['ORGANIZER'] : [];
    });

    expect(expectOk(res)).toEqual([]);
    expect(asked).toEqual([USER]);
  });

  it('запись участника учитывается: заявку принял организатор — пусто, остаётся и после ухода с потока', async () => {
    env.seedStudents(studentState('abandoned'));
    env.participants.seed(
      participantState({ request: approvedBy('organizer') }),
    );

    expect(expectOk(await ask())).toEqual([]);
  });

  it('запись убрана организатором при пересмотре выпускников — исключение: выпуск основания больше не держит', async () => {
    env.seedStudents(
      studentState('advanced', {
        completionDetails: { nextPreference: 'wants_next' },
        alumniReview: { decision: 'removed', at: T0 },
      }),
    );

    expect(expectOk(await ask())).toEqual([
      { community: STUDENT_GROUP_KEY, person: USER },
    ]);
  });
});
