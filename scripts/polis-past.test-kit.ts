import { DATA_FILES, U7_SCHOOL_ID } from '@o-scl/assembly';
import type { StreamState, StudentState } from '@o-scl/domain/stream/testing';
import { testUuid } from 'dmg-core/testing';
import { type CompaniesSource, company } from 'open-polis/connect';
import { NUR_UUID } from './_app';

// Школа до переноса и polis, который о её потоках ещё не знает: завершённый
// поток с выпускником и ушедшим и поток, который идёт.

export const on = (day: string) => Date.parse(`${day}T10:00:00Z`);
export const AT = on('2026-12-27');
export const PARENT = testUuid('polis:U7 School');
export const MENTOR = testUuid('person:ментор');
export const ANNA = testUuid('person:анна');
export const BORIS = testUuid('person:борис');
export const MODULE = testUuid('module');
export const STEP = testUuid('step');
export const [PAST, RUNNING] = [testUuid('поток 1'), testUuid('поток 2')] as [
  string,
  string,
];
export const URL = 'http://polis.test';
export const LIVE = ['--polis', URL, '--school', PARENT];
export const LEFT_RECORD = testUuid('запись борис');

export const stream = (
  uuid: string,
  n: number,
  status: StreamState['status'],
): Partial<StreamState> => ({
  uuid,
  schoolId: U7_SCHOOL_ID,
  title: `Алгоритмика - ${n}`,
  description: 'Прошлый',
  mentorId: MENTOR,
  moduleId: MODULE,
  startDate: on('2026-06-05'),
  status,
  contentSnapshot: [],
  createdAt: on('2026-06-01'),
  updatedAt: on('2026-07-01'),
});
export const student = (
  uuid: string,
  streamId: string,
  userId: string,
  status: StudentState['status'],
  extra: Partial<StudentState> = {},
): Partial<StudentState> => ({
  uuid,
  streamId,
  userId,
  enrolledAt: on('2026-06-02'),
  status,
  currentStepId: STEP,
  steps: [{ stepId: STEP, status: 'issued', issuedAt: on('2026-06-05') }],
  createdAt: on('2026-06-02'),
  updatedAt: on('2026-12-06'),
  ...extra,
});
export const FILES: Record<string, unknown> = {
  [DATA_FILES.user]: [NUR_UUID, MENTOR, ANNA, BORIS].map((uuid, i) => ({
    uuid,
    name: `Человек ${i}`,
    telegramId: i + 1,
    createdAt: AT,
  })),
  [DATA_FILES.member]: [
    { uuid: NUR_UUID, roles: ['MODERATOR'], createdAt: AT },
  ],
  [DATA_FILES.module]: [
    {
      uuid: MODULE,
      title: 'Алгоритмика: ядро',
      description: 'Основы',
      authorId: MENTOR,
      status: 'published',
      projects: [],
      createdAt: AT,
    },
  ],
  [DATA_FILES.stream]: [
    stream(RUNNING, 2, 'active'),
    stream(PAST, 1, 'completed'),
  ],
  [DATA_FILES.student]: [
    student(testUuid('запись анна'), PAST, ANNA, 'advanced', {
      completedAt: on('2026-06-30'),
    }),
    student(LEFT_RECORD, PAST, BORIS, 'abandoned', {
      abandonDetails: { who: 'mentor', cause: 'by_mentor' },
    }),
    student(testUuid('запись бориса 2'), RUNNING, BORIS, 'active'),
  ],
};

/** U7 School и люди, которых знает сервис людей; память — на один тест. */
export const companies = (): CompaniesSource => ({
  app: 'open-school',
  companies: [
    company({
      polisId: PARENT,
      name: 'U7 School',
      ownerApp: 'open-school',
      leader: { personId: NUR_UUID, name: 'Нур' },
    }),
    // Студенты и ментор в U7 School не состоят, но сервис людей их знает.
    company({
      polisId: testUuid('polis:люди'),
      name: 'Люди',
      leader: { personId: MENTOR, name: 'Ментор' },
      members: [
        { personId: ANNA, name: 'Анна', voice: false },
        { personId: BORIS, name: 'Борис', voice: false },
      ],
    }),
  ],
});
