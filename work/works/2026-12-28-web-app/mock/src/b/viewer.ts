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
  /** Ушёл из учёбы: место на дороге осталось за ним. */
  | { readonly kind: 'left'; readonly record: StudentRecord }
  | { readonly kind: 'guest' };

export const viewerOf = (personId: string): Viewer => {
  const stream = school.mentoredBy(personId);
  if (stream) return { kind: 'mentor', stream };
  const record = school.recordOf(personId);
  if (record) return { kind: 'student', record };
  const enrolled = school.enrolledOf(personId);
  if (enrolled) return { kind: 'enrolled', record: enrolled };
  const request = school.requestOf(personId);
  if (request?.state.status === 'requested') return { kind: 'applicant', request };
  const left = school.leftOf(personId);
  if (left) return { kind: 'left', record: left };
  return { kind: 'guest' };
};

/**
 * Учёба, у которой есть своя дорога: идёт сейчас или прервана. Ушедший из
 * набора ничего не проходил — дороги за ним нет.
 */
export const studyOfViewer = (viewer: Viewer): StudentRecord | null => {
  if (viewer.kind === 'student') return viewer.record;
  if (viewer.kind !== 'left') return null;
  return school.returnOf(viewer.record).kind === 'enroll-again' ? null : viewer.record;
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
  leave: 'course',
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

/** Все потоки школы — и тому, у кого на «Потоке» стоит свой. */
export const ALL_STREAMS: RoutePart = { screen: 'stream', itemId: 'all' };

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
    case 'left':
      return school.moduleOf(viewer.record);
    case 'applicant':
      return school.module(school.stream(viewer.request.streamId)?.moduleId ?? null);
    case 'guest':
      return null;
  }
};
