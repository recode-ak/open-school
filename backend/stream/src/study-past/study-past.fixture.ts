import { StreamAr, type StreamState, StudentAr } from '@o-scl/domain/stream';
import type { StudentState } from '@o-scl/domain/stream/testing';
import { testUuid } from 'dmg-core/testing';
import { DerivedPolisIds } from '../polis/derived-polis-ids';
import { C1, F1, H1, H2, PROGRAM } from '../polis/study-program.fixture';
import type { StudyPastSource } from './study-past.types';

/** Поток «Визитка → Магазин» и записи студентов, которых polis ещё не знает. */
export const on = (day: string, hour = 10) =>
  Date.parse(`${day}T${String(hour).padStart(2, '0')}:00:00Z`);
export const SCHOOL_POLIS = testUuid('полис школы');
export const MENTOR = testUuid('ментор');
export const ANNA = testUuid('анна');
export const STREAM = testUuid('поток');
export const RECORD = testUuid('запись анны');
export const STAY = {
  from: on('2026-06-01'),
  came: 'self' as const,
  periodId: testUuid('период'),
};
export const ids = new DerivedPolisIds(SCHOOL_POLIS, STREAM);

export const streamOf = (extra: Partial<StreamState> = {}) =>
  StreamAr.restore({
    uuid: STREAM,
    schoolId: testUuid('школа u7'),
    title: 'Поток',
    description: 'Прошлый',
    mentorId: MENTOR,
    moduleId: testUuid('модуль'),
    startDate: on('2026-06-01'),
    status: 'active',
    contentSnapshot: PROGRAM,
    createdAt: on('2026-05-20'),
    updatedAt: on('2026-07-01'),
    version: 3,
    ...extra,
  });

export const studentState = (
  status: StudentState['status'],
  steps: StudentState['steps'],
  extra: Partial<StudentState> = {},
): StudentState => ({
  uuid: RECORD,
  streamId: STREAM,
  userId: ANNA,
  enrolledAt: on('2026-05-25'),
  status,
  currentStepId: steps.at(-1)?.stepId ?? H1,
  steps,
  stays: [STAY],
  createdAt: on('2026-05-25'),
  updatedAt: on('2026-07-01'),
  version: 5,
  ...extra,
});
export const studentOf = (...args: Parameters<typeof studentState>) =>
  StudentAr.restore(studentState(...args));

export const done = (
  stepId: string,
  from: string,
  to: string,
): StudentState['steps'][number] => ({
  stepId,
  status: 'completed',
  issuedAt: on(from),
  completedAt: on(to),
});
export const given = (
  stepId: string,
  at: string,
): StudentState['steps'][number] => ({
  stepId,
  status: 'issued',
  issuedAt: on(at),
});

/** Шапка — 1–2 июня, подвал — 2–5, корзина — с 5 июня. */
export const HEADER_DONE = [
  done(H1, '2026-06-01', '2026-06-01'),
  done(H2, '2026-06-01', '2026-06-02'),
];
export const CARD_DONE = [...HEADER_DONE, done(F1, '2026-06-02', '2026-06-05')];
export const IN_CART = [...CARD_DONE, given(C1, '2026-06-05')];
export const ALL_DONE = [...CARD_DONE, done(C1, '2026-06-05', '2026-06-09')];

export const sourceOf = (
  extra: Partial<StudyPastSource> = {},
): StudyPastSource => ({
  schoolPolisId: SCHOOL_POLIS,
  streams: [streamOf()],
  students: [studentOf('active', IN_CART)],
  participants: new Map(),
  names: new Map([[ANNA, 'Айгерим']]),
  taken: new Map(),
  today: '2026-12-29',
  ...extra,
});
