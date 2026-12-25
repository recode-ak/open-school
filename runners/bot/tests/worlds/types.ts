import type {
  CourseState,
  LessonState,
  ModuleState,
  StepState,
} from '@o-scl/domain/course/testing';
import type { MemberState } from '@o-scl/domain/member/testing';
import type {
  ReviewDirection,
  StudentOutcome,
} from '@o-scl/domain/peer-review/contract';
import type { QuestionnaireState } from '@o-scl/domain/questionnaire/testing';
import type { StreamStatus } from '@o-scl/domain/stream/contract';
import type {
  GroupParticipantState,
  StreamState,
  StudentState,
} from '@o-scl/domain/stream/testing';
import type { UserModuleDef } from '@o-scl/domain/user/contract';
import type { WishState } from '@o-scl/domain/wish/testing';
import type { StateOf } from 'dmg-core';

/**
 * Кампания в мире — state кампании, даты — `Timestamp` (мс UTC).
 */
export interface WorldCampaign {
  uuid: string;
  context: 'stream_fate';
  scopeId: string;
  subjectId: string;
  createdAt: number;
  updatedAt?: number;
  expiresAt: number;
  participants: string[];
  payload: { subjectOutcome: StudentOutcome; mentorId: string };
}

/**
 * Отзыв в мире — state отзыва, даты — `Timestamp` (мс UTC).
 */
export interface WorldReview {
  uuid: string;
  scopeId: string;
  campaignId: string;
  authorId: string;
  direction: ReviewDirection;
  authorOutcome?: StudentOutcome;
  recipientId: string;
  text: string;
  createdAt: number;
  updatedAt?: number;
}

/** Курс, модуль, урок, шаг, пользователь, участник в мире — state агрегата как есть. */
export type WorldCourse = CourseState;
export type WorldModule = ModuleState;
export type WorldLesson = LessonState;
export type WorldStep = StepState;
/** Запись человека — по договору `open-users`: своего типа состояния пакет не отдаёт. */
export type WorldUser = StateOf<(typeof UserModuleDef)['aggregates'][0]>;
export type WorldMember = MemberState;

/**
 * WorldState — центральный объект состояния мира.
 * Коллекции state-объектов агрегатов, нейтральные к хранилищу (plain-данные).
 */
export interface WorldState {
  users: WorldUser[];
  members: WorldMember[];
  /** Менторы школы мира (`mentors` определения), uuid; в файлы не пишутся. */
  schoolMentorIds: string[];
  streams: StreamState[];
  students: StudentState[];
  groupParticipants: GroupParticipantState[];
  courses: WorldCourse[];
  modules: WorldModule[];
  lessons: WorldLesson[];
  steps: WorldStep[];
  campaigns: WorldCampaign[];
  reviews: WorldReview[];
  wishes: WishState[];
  questionnaires: QuestionnaireState[];
}

/** Декларативное описание персоны */
export interface PersonDef {
  key: string;
  uuid?: string;
  name: string;
  telegramId: number;
  /** Модератор — роль записи участника. */
  moderator?: true;
  /** Автор контента — роль записи участника. */
  author?: true;
  registeredAt?: string;
  nick?: string;
  about?: string;
}

/** Декларативное описание шага */
export interface StepDef {
  key: string;
  uuid?: string;
  title?: string;
  description?: string;
  content?: string;
  theoryUrl?: string;
  code?: string;
  kind?: 'text' | 'code' | 'file';
}

/** Декларативное описание урока */
export interface LessonDef {
  key: string;
  uuid?: string;
  title: string;
  steps?: StepDef[];
}

/** Декларативное описание проекта */
export interface ProjectDef {
  key: string;
  uuid?: string;
  title: string;
  lessons?: LessonDef[];
}

/** Декларативное описание модуля */
export interface ModuleDef {
  key: string;
  uuid?: string;
  title: string;
  description?: string;
  projects?: ProjectDef[];
}

/** Декларативное описание этапа: заголовок и модуль, с которого он начинается */
export interface CoursePhaseDef {
  title: string;
  track?: string;
  fromModuleId: string;
}

/** Декларативное описание курса */
export interface CourseDef {
  key: string;
  uuid?: string;
  title: string;
  description: string;
  authorKey: string;
  modules?: ModuleDef[];
  /** Программа курса: id модулей по порядку; по умолчанию — модули `modules`. */
  moduleIds?: string[];
  /** Этапы программы; по умолчанию — один этап с первого модуля. */
  phases?: CoursePhaseDef[];
}

/** Декларативное описание потока */
export interface StreamDef {
  key: string;
  uuid?: string;
  schoolId?: string;
  title: string;
  description: string;
  courseKey: string;
  moduleKey?: string;
  moduleId?: string;
  mentorKey: string;
  status: StreamStatus | `${StreamStatus}`;
  startedAt?: string;
  /**
   * Тема потока в группе студентов: ссылка `<chat_id>:<thread_id>` и
   * срок удаления (относительное время, как `startedAt`). Тему в Bot API тест
   * создаёт сам — ссылка должна совпасть с ней.
   */
  topic?: { handle: string; removeAt?: string };
  goal?: string;
  result?: string;
  enrollmentKey?: string;
  contentSnapshot?: unknown[];
}

/** Запись о прохождении шага студентом */
export interface StudentStepDef {
  stepKey?: string;
  stepId?: string;
  status: 'issued' | 'completed';
  issuedAt?: string;
  completedAt?: string;
}

/** Декларативное описание студента */
export interface StudentDef {
  key: string;
  uuid?: string;
  personKey: string;
  streamKey: string;
  enrolledAt: string;
  status:
    | 'requested'
    | 'enrolled'
    | 'active'
    | 'abandoned'
    | 'advanced'
    | 'not_advanced';
  currentStepKey?: string;
  currentStepId?: string;
  steps?: StudentStepDef[];
  /** Момент завершения модуля (относительное время): выпускник «старше» срока пересмотра. */
  completedAt?: string;
}

/**
 * Декларативное описание участника группы студентов: запись на человека, в
 * ней заявка на вход и вход без основания (даты — относительное время).
 */
export interface GroupParticipantDef {
  key: string;
  personKey: string;
  request?: {
    status: 'pending' | 'approved' | 'declined';
    by?: 'basis' | 'organizer';
    requestedAt: string;
    decidedAt?: string;
  };
  outsider?: { since: string; excludedAt?: string; keptAt?: string };
}

/** Декларативное описание кампании отзывов */
export interface CampaignDef {
  key: string;
  uuid?: string;
  context: 'stream_fate';
  streamKey: string;
  subjectPersonKey: string;
  mentorPersonKey: string;
  subjectOutcome: StudentOutcome;
  createdAt: string;
  expiresAt: string;
  participants?: string[];
}

/** Декларативное описание отзыва */
export interface ReviewDef {
  key: string;
  uuid?: string;
  campaignKey: string;
  authorPersonKey: string;
  recipientPersonKey: string;
  direction: ReviewDirection;
  authorOutcome?: StudentOutcome;
  text: string;
  createdAt?: string;
}

/** Манифест материализованного мира */
export interface WorldManifest {
  name: string;
  hash: string;
  generatedAt: string;
  sourceHash?: string;
}

/** Полная декларация тестового мира */
export interface WorldDefinition {
  name?: string;
  description?: string;
  anchorDate?: Date;
  persons?: PersonDef[];
  /** Ключи людей — менторы школы мира; владельцы потоков добавляются сами. */
  mentors?: string[];
  /** Ключи людей — организаторы школы мира. */
  organizers?: string[];
  courses?: CourseDef[];
  streams?: StreamDef[];
  students?: StudentDef[];
  groupParticipants?: GroupParticipantDef[];
  campaigns?: CampaignDef[];
  reviews?: ReviewDef[];
  wishes?: WishState[];
  questionnaires?: QuestionnaireState[];
}

/** Зарегистрированный мир с готовой функцией сборки состояния */
export interface RegisteredWorld extends WorldDefinition {
  buildState(): WorldState;
}
