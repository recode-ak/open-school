/** Кто смотрит: от этого зависит, что для него «здесь» и куда ведут места. */
import type {
  EnrollmentRequest,
  Lesson,
  ModuleInfo,
  Stream,
  StudentRecord,
} from '../../data/mock.types.ts';
import type { RoutePart, Screen } from '../shared/route.ts';
import { school } from '../shared/school.svelte.ts';

export type Viewer =
  | { readonly kind: 'mentor'; readonly stream: Stream }
  | { readonly kind: 'student'; readonly record: StudentRecord }
  /** Записан в набор: поток ещё не начался. */
  | { readonly kind: 'enrolled'; readonly record: StudentRecord }
  /** Попросился в идущий поток, решает ментор. */
  | { readonly kind: 'applicant'; readonly request: EnrollmentRequest }
  | { readonly kind: 'guest' };

export const viewerOf = (personId: string): Viewer => {
  const stream = school.mentoredBy(personId);
  if (stream) return { kind: 'mentor', stream };
  const record = school.recordOf(personId);
  if (record) return { kind: 'student', record };
  const enrolled = school.recordsOf(personId).find(({ status }) => status === 'enrolled');
  if (enrolled) return { kind: 'enrolled', record: enrolled };
  const request = school.requestOf(personId);
  if (request?.state.status === 'requested') return { kind: 'applicant', request };
  return { kind: 'guest' };
};

/** Места приложения — они же вкладки. */
export type Place = 'stream' | 'course' | 'people' | 'tasks';

/** С чего начинает: ментор — с потока, остальные — с дороги. */
export const homeOf = (viewer: Viewer): Place =>
  viewer.kind === 'mentor' ? 'stream' : 'course';

/** Гостя ни о чём не спросят: задач у него быть не может. */
export const placesOf = (viewer: Viewer): readonly Place[] =>
  viewer.kind === 'guest'
    ? ['stream', 'course', 'people']
    : ['stream', 'course', 'people', 'tasks'];

export const placeTitles: Readonly<Record<Place, string>> = {
  stream: 'Поток',
  course: 'Программа',
  people: 'Люди',
  tasks: 'Задачи',
};

const PLACE_OF: Partial<Record<Screen, Place>> = {
  stream: 'stream',
  student: 'stream',
  progress: 'stream',
  enroll: 'stream',
  course: 'course',
  lesson: 'course',
  read: 'course',
  summary: 'course',
  pause: 'course',
  people: 'people',
  person: 'people',
  users: 'people',
  tasks: 'tasks',
};

/** Место, где стоит экран: оно и отмечено в меню. */
export const placeOf = (screen: Screen, viewer: Viewer): Place =>
  PLACE_OF[screen] ?? homeOf(viewer);

/** Адрес места: домашнее — `now`, с него же начинают заново. */
export const placePart = (place: Place, viewer: Viewer): RoutePart => ({
  screen: place === homeOf(viewer) ? 'now' : place,
});

/** Урок: свой — с отметками, остальным — почитать. */
export const lessonPart = (viewer: Viewer, lesson: Lesson, stepId?: string): RoutePart => {
  const id = stepId ?? lesson.steps[0]?.id ?? null;
  return viewer.kind === 'student'
    ? { screen: 'lesson', stepId: id }
    : { screen: 'read', itemId: id };
};

/** Урок по дороге отзывается в адресе проектом: «Назад» закроет его. */
export const projectPart = (viewer: Viewer, projectId: string | null): RoutePart =>
  projectId === null
    ? placePart('course', viewer)
    : { screen: 'course', itemId: projectId };

export const moduleOfViewer = (viewer: Viewer): ModuleInfo | null => {
  switch (viewer.kind) {
    case 'mentor':
      return school.module(viewer.stream.moduleId);
    case 'student':
    case 'enrolled':
      return school.moduleOf(viewer.record);
    case 'applicant':
      return school.module(school.stream(viewer.request.streamId)?.moduleId ?? null);
    case 'guest':
      return null;
  }
};
