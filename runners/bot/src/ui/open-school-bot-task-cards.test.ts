import { describe, expect, test } from 'bun:test';
import { TEST_SCHOOL } from '@o-scl/assembly';
import { OpenSchoolAppDef } from '@o-scl/domain';
import { GetCourseUcDef } from '@o-scl/domain/course/contract';
import { ListClosedChannelsUcDef } from '@o-scl/domain/member/contract';
import {
  GetMyCampaignsUcDef,
  GetWindowMissUcDef,
  ListWindowMissersUcDef,
  type MyCampaignCard,
  PEER_REVIEW_TASK_KINDS,
} from '@o-scl/domain/peer-review/contract';
import {
  OpenAppTaskUcDef,
  SyncAppTasksUcDef,
} from '@o-scl/domain/projects/contract';
import {
  GetMyAnswerUcDef,
  OpenRoundUcDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  GetGroupJoinRequestUcDef,
  GetGroupOutsiderUcDef,
  GetStreamMembersUcDef,
  GetStreamUcDef,
  GetStudentIdleUcDef,
  GetStudentProgressUcDef,
  GetStudentWaitUcDef,
  ListCaseWaitersUcDef,
  ListEnrollmentRequestsUcDef,
  STREAM_TASK_KINDS,
  type StreamWithRights,
} from '@o-scl/domain/stream/contract';
import { NO_PAUSE } from '@o-scl/domain/stream/testing';
import { ListMyTasksUcDef, TaskMarkEvents } from '@o-scl/domain/task/contract';
import { GetUsersByIdsUcDef, type UserView } from '@o-scl/domain/user/contract';
import {
  COURSE_QUESTIONNAIRE_TASK_KINDS,
  COURSE_ROUND_PART,
  GetRequestQuestionnaireUcDef,
} from '@o-scl/domain/wish/contract';
import { MyTasksScreenDef, OpenSchoolUiSetDef } from '@o-scl/ui';
import { type AnyUseCaseDef, type OutputOf, ok, UserCaller } from 'dmg-core';
import { InProcEventBus } from 'dmg-core/app';
import { MemoryLogger } from 'dmg-core/testing';
import { type DeliveredNotification, UiNotifier } from 'dmg-ui/server';
import { MemoryUiObserver } from 'dmg-ui/testing';
import { RuntimeKit } from 'dmg-ui/testing/fixtures';
import { envelopeOf } from '../../tests/helpers/envelope-of';
import { TelegramSnapshotRenderer } from '../../tests/helpers/telegram-snapshot-renderer';
import { waitUntil } from '../../tests/helpers/wait-until';
import { OPEN_SCHOOL_BOT_LOCALE } from './open-school-bot.const';
import { OpenSchoolBotUiAppDef } from './open-school-bot.ui-app';
import { OpenSchoolBotCodes } from './open-school-bot-codes';
import { OpenSchoolBotViews } from './open-school-bot-views';

// Снимки карточки каждого вида задачи «📋 На мне»: настоящий код экрана
// задач и код вклада вида в наборе бота, подставлен только домен (ответы UC);
// печать — как в Telegram (`TelegramSnapshotRenderer`): текст целиком и ряды
// кнопок. Изменение вёрстки карточки вклада видно в diff этого снимка.
// Случаи вида: «всё заполнено» и, где строка показа может опустеть после
// подстановки или вариант бывает скрыт, — «минимум»; ветки текстов Def
// вклада — каждая хотя бы одним случаем. Ветки показа («задачи
// нет», отказы чтений, решения) держат тесты кода вкладов
// `*-task.pcode.test.ts`; вёрстку сервиса на условной задаче (листание, «✉️»,
// «Ждёт» сегодня) — снимок превью `myTasks`. Полнота: у каждого вклада места
// «вид задачи» набора есть случай. Часы заморожены: «⏳ Ждёт» считает дни от
// «сейчас».
// «📋 Новая задача» тех же случаев — настоящий уведомитель приложения бота
// (`UiNotifier`) на событии открытия задачи: вклад грузится хозяином
// «уведомление» (данные бывают другими, чем на экране), строка — `notice`
// вклада; примеры `newCase` в превью — только условный вклад. Анкета
// (`wish.questionnaire`) на живом пути «Новой задачи» не даёт — задача о
// собственном действии (Е-8, `tasks.e2e.test.ts`); её снимок — запасная
// строка «что случилось» на случай, если вклад станет громким.

/** «Сейчас» снимков: 15.12.2026 09:00 UTC. */
const NOW = Date.UTC(2026, 11, 15, 9);
const DAY = 86_400_000;

/** Часы карточек и уведомителя: стоят на `NOW`, случай сводки переводит на свой миг. */
let time = NOW;
const clock = () => time;

const MENTOR = '00000000-0000-4000-8000-0000000a0002';
const STUDENT = '00000000-0000-4000-8000-0000000a0003';
const STUDENT_RECORD = '00000000-0000-4000-8000-0000000e0001';
const STREAM = '00000000-0000-4000-8000-0000000b0001';
const STREAM_TITLE = 'Fullstack JavaScript — осень';
const TASK = '00000000-0000-4000-8000-0000000f0001';

/**
 * Ответ чтения мира: форма — выход UC (`OutputOf`), сверяет `tsc`: подставной
 * порт ответ схемой не проверяет, лишнее или пропущенное поле иначе молча
 * меняет карточку.
 */
const reply = <U extends AnyUseCaseDef>(
  kit: RuntimeKit,
  uc: U,
  value: OutputOf<U>,
): void => {
  kit.ucs.answer(uc, () => ok(value));
};

const personOf = (uuid: string, name: string, nick?: string): UserView => ({
  uuid,
  name,
  telegramId: 100_000_001,
  ...(nick === undefined ? {} : { nick }),
  createdAt: NOW - 90 * DAY,
});

/**
 * Люди мира отвечают двумя чтениями, как домен: люди с никами —
 * `getUsersByIds`; личка бота открыта у всех — `listClosedChannels` пуст.
 */
const replyPeople = (kit: RuntimeKit, people: readonly UserView[]): void => {
  reply(kit, GetUsersByIdsUcDef, { users: [...people], unavailable: [] });
  reply(kit, ListClosedChannelsUcDef, { userIds: [] });
};

/** Идущий поток мира: так его отдаёт `getStream`. */
const STREAM_VIEW: StreamWithRights = {
  uuid: STREAM,
  schoolId: '00000000-0000-4000-8000-0000000a0201',
  mentorId: MENTOR,
  moduleId: '00000000-0000-4000-8000-0000000a0101',
  title: STREAM_TITLE,
  description: 'Поток модуля',
  startDate: NOW - 60 * DAY,
  status: 'active',
  contentSnapshot: [],
  requiresEnrollmentKey: false,
  idleTermDays: 30,
  canManage: false,
  canActivate: false,
  canComplete: false,
  canReinstate: false,
  canDecideRequests: false,
  canArchive: false,
  canEditDescription: false,
  canEditEnrollment: false,
  isEnrolling: true,
  acceptsEntry: true,
  createdAt: NOW - 90 * DAY,
  updatedAt: NOW - 90 * DAY,
  version: 1,
};

/**
 * Кто смотрит «На мне»: права субъекта не читают ни экран задач, ни
 * вклады — роли школы только для полноты контекста.
 */
const subjectOf = (uuid: string) => ({
  subject: {
    uuid,
    hasRole: () => false,
    isSchoolMentor: () => uuid === MENTOR,
    isSchoolOrganizer: () => false,
    isModerator: () => false,
  },
});

/** Случай снимка: задача вида `kind` у `viewer`, ответы чтений вклада — `answer`. */
type CardCase = {
  readonly kind: string;
  readonly name: string;
  readonly viewer: string;
  readonly refs: Readonly<Record<string, string>>;
  readonly answer: (kit: RuntimeKit) => void;
};

// — заявка в идущий поток (ментор) —

const REQUEST = '00000000-0000-4000-8000-0000000e0777';
const APPLICANT = '00000000-0000-4000-8000-0000000a0777';
const REQUESTED_AT = NOW - 3 * DAY;
const REQUEST_REFS = {
  studentId: REQUEST,
  userId: APPLICANT,
  streamId: STREAM,
} as const;

/** Заявка ждёт в списке потока; поток идёт; профиль подавшего с ником. */
const answerRequest = (kit: RuntimeKit) => {
  reply(kit, ListEnrollmentRequestsUcDef, {
    requests: [
      { studentId: REQUEST, userId: APPLICANT, requestedAt: REQUESTED_AT },
    ],
  });
  reply(kit, GetStreamUcDef, STREAM_VIEW);
  replyPeople(kit, [personOf(APPLICANT, 'Бауыржан Ахметов', 'baur_a')]);
};

// — просьба вернуться (ментор) —

const RETURNER = '00000000-0000-4000-8000-0000000a0779';
const RETURN_RECORD = '00000000-0000-4000-8000-0000000e0779';
const RETURN_REFS = {
  studentId: RETURN_RECORD,
  userId: RETURNER,
  streamId: STREAM,
} as const;

/** Просьба: как ушёл, ник, прошлый отказ и прогресс (нет — расчётов нет). */
type ReturnSeed = {
  readonly who: 'self' | 'mentor' | 'platform';
  readonly nick?: string;
  readonly lastDecline?: { readonly at: number; readonly reason: string };
  readonly progress?: boolean;
};

/**
 * Просьба ждёт в списке потока: ушёл 12 нояб., подана 13 дек.; поток идёт;
 * запись ушедшая — `getStudentProgress` (прогресс 7 из 20 или без расчётов).
 */
const answerReturn =
  ({ who, nick, lastDecline, progress = true }: ReturnSeed) =>
  (kit: RuntimeKit) => {
    reply(kit, ListEnrollmentRequestsUcDef, {
      requests: [
        {
          studentId: RETURN_RECORD,
          userId: RETURNER,
          requestedAt: NOW - 2 * DAY,
          return: {
            leftAt: Date.UTC(2026, 10, 12, 5),
            ...(lastDecline === undefined ? {} : { lastDecline }),
          },
        },
      ],
    });
    reply(kit, GetStreamUcDef, STREAM_VIEW);
    replyPeople(kit, [personOf(RETURNER, 'Тимур Ахметов', nick)]);
    reply(kit, GetStudentProgressUcDef, {
      student: {
        uuid: RETURN_RECORD,
        streamId: STREAM,
        userId: RETURNER,
        enrolledAt: NOW - 90 * DAY,
        status: 'abandoned',
        currentStepId: '00000000-0000-4000-8000-0000000e0002',
        steps: [],
        createdAt: NOW - 90 * DAY,
        updatedAt: NOW - 2 * DAY,
        version: 3,
        abandonDetails: {
          who,
          cause:
            who === 'self'
              ? 'voluntary'
              : who === 'platform'
                ? 'inactivity'
                : 'by_mentor',
        },
        outcome: { category: 'abandoned', signs: [] },
        inProgress: false,
        enrolled: false,
        neverStarted: false,
        passed: false,
        session: {},
      },
      ...(progress
        ? {
            progress: {
              module: { completed: 7, total: 20, percent: 35 },
              projects: { completed: 1, total: 4, percent: 25 },
              awaitsOutcome: false,
              standing: 'on_track',
              card: {
                moduleProgress: { completed: 7, total: 20, percent: 35 },
                medianTimeMinutes: null,
                stepTimeBands: [],
                hoursSinceLastActivity: 0,
                inactiveDays: 0,
                lagLevel: 'on_track',
                idleFromStudy: false,
                sessions: { count: 0, closed: 0, unclosed: 0 },
              },
              pause: NO_PAUSE,
              tree: { projects: [] },
            },
          }
        : {}),
    });
  };

// — учёба стоит (студент) —

const STUDY_REFS = {
  studentId: STUDENT_RECORD,
  userId: STUDENT,
  streamId: STREAM,
} as const;

/** Простой своей записи — ответ `getStudentIdle`: 5-й день, ментор не знает, шаг есть. */
const idleOf = (
  extra: Partial<OutputOf<typeof GetStudentIdleUcDef>> = {},
): OutputOf<typeof GetStudentIdleUcDef> => ({
  studentId: STUDENT_RECORD,
  userId: STUDENT,
  streamId: STREAM,
  days: 5,
  stalled: true,
  idle: false,
  studentNoticedAt: NOW - DAY,
  progress: { completed: 2, total: 6 },
  pause: NO_PAUSE,
  next: {
    projectId: '00000000-0000-4000-8000-0000000c0011',
    lessonId: '00000000-0000-4000-8000-0000000c0012',
    stepId: '00000000-0000-4000-8000-0000000c0013',
    lessonTitle: 'Слои',
    lessonIndex: 2,
  },
  ...extra,
});

/**
 * Простой задачи конца паузы, остаток 23 из 30: `extend` — пауза по 14 дек.
 * кончилась сроком, сегодня (15 дек.) день после; `new` — пауза по 12 дек.,
 * день после прошёл.
 */
const pauseEndedOf = (
  offer: 'new' | 'extend',
  extra: Partial<OutputOf<typeof GetStudentIdleUcDef>> = {},
): OutputOf<typeof GetStudentIdleUcDef> => {
  const day = offer === 'extend' ? 14 : 12;
  return idleOf({
    days: 3,
    pauseInIdleLastDay: `2026-12-${day}`,
    mentorLearnsAt: Date.UTC(2026, 11, day + 2, 19),
    lapse: {
      warnAt: Date.UTC(2027, 0, 9, 19),
      warned: false,
      mentorAt: Date.UTC(2027, 0, 11, 19),
      recordAt: Date.UTC(2027, 0, 13, 19),
    },
    pause: {
      last: {
        lastDay: `2026-12-${day}`,
        until: Date.UTC(2026, 11, day, 19),
        endedAt: Date.UTC(2026, 11, day, 19),
        endedBy: 'term',
      },
      count: 1,
      days: 7,
      termDays: 30,
      leftDays: 23,
      offer,
    },
    ...extra,
  });
};

// — заявка в группу и участник без основания (организатор) —

const ORGANIZER = '00000000-0000-4000-8000-0000000a0001';
const PARTICIPANT = '00000000-0000-4000-8000-0000000d0001';
const GROUP_USER = '00000000-0000-4000-8000-0000000a0888';
const GROUP_REFS = { participantId: PARTICIPANT, userId: GROUP_USER } as const;

// — не занимается (ментор) —

/**
 * Простой записи у ментора — ответ `getStudentIdle` без шага и отметки
 * студента: задача ждёт с отметки ментору (`idleCase` домена — отметка есть,
 * «Напомнить позже» нет или его срок вышел и отметка новее решения).
 */
const menteeIdleOf = (
  extra: Partial<OutputOf<typeof GetStudentIdleUcDef>>,
): OutputOf<typeof GetStudentIdleUcDef> => ({
  studentId: STUDENT_RECORD,
  userId: STUDENT,
  streamId: STREAM,
  days: 7,
  stalled: true,
  idle: true,
  progress: { completed: 2, total: 6 },
  pause: NO_PAUSE,
  ...extra,
});

/**
 * Простой после паузы по 11 дек.: 3 дня до неё и 2 после, задача студента
 * «Пауза закончилась» — с 12 дек., ментору — сегодня; паузы в потоке — одна.
 */
const AFTER_PAUSE_IDLE: Partial<OutputOf<typeof GetStudentIdleUcDef>> = {
  days: 5,
  studentNoticedAt: NOW - 3 * DAY,
  mentorNoticedAt: NOW,
  pauseInIdleLastDay: '2026-12-11',
  pause: { ...NO_PAUSE, count: 1, days: 7, leftDays: 23 },
  lapse: {
    warned: false,
    warnAt: NOW + 25 * DAY,
    mentorAt: NOW + 27 * DAY,
    recordAt: NOW + 29 * DAY,
  },
};

// — итог ждёт (ментор) —

const OUTCOME_REFS = {
  studentId: STUDENT_RECORD,
  userId: STUDENT,
  streamId: STREAM,
} as const;

// — пора запустить поток (ментор) —

const START_DUE_REFS = { streamId: STREAM } as const;
/** Старт сегодня в 19:00 по школе (UTC+5): «сейчас» — 14:00 школы. */
const START_TODAY = Date.UTC(2026, 11, 15, 14);

/** Записанные потока — как в выходе `getStreamMembers`: `count` зачисленных. */
const enrolledOf = (count: number) =>
  Array.from({ length: count }, (_, n) => ({
    studentId: `00000000-0000-4000-8000-0000000e1${String(n).padStart(3, '0')}`,
    userId: `00000000-0000-4000-8000-0000000a1${String(n).padStart(3, '0')}`,
    status: 'enrolled' as const,
    neverStarted: true,
    inProgress: true,
  }));

/** Поток в наборе, ментор вправе запустить, «пора»; записано `count`. */
const answerStartDue =
  (startDue: 'today' | 'past', startDate: number, count: number) =>
  (kit: RuntimeKit) => {
    reply(kit, GetStreamUcDef, {
      ...STREAM_VIEW,
      status: 'enrollment',
      startDate,
      canManage: true,
      canActivate: true,
      startDue,
    });
    reply(kit, GetStreamMembersUcDef, {
      mentorId: MENTOR,
      students: enrolledOf(count),
    });
  };

// — поток можно завершить (ментор) —

/** Студенты идущего потока — как в выходе `getStreamMembers`: у всех итог. */
const settledOf = (count: number) =>
  Array.from({ length: count }, (_, n) => ({
    studentId: `00000000-0000-4000-8000-0000000e2${String(n).padStart(3, '0')}`,
    userId: `00000000-0000-4000-8000-0000000a2${String(n).padStart(3, '0')}`,
    status: 'advanced' as const,
    neverStarted: false,
    inProgress: false,
  }));

/** Поток идёт, ментор вправе завершить, никто не мешает; студентов — `count`. */
const answerCompletable = (count: number) => (kit: RuntimeKit) => {
  reply(kit, GetStreamUcDef, {
    ...STREAM_VIEW,
    isEnrolling: false,
    canManage: true,
    canComplete: true,
    completionBlockers: { withoutOutcome: [], requests: 0 },
  });
  reply(kit, GetStreamMembersUcDef, {
    mentorId: MENTOR,
    students: settledOf(count),
  });
};

// — отзывы после потока (ментор о подопечном, студент о себе) —

const CAMPAIGN = '00000000-0000-4000-8000-0000000d0101';
const REVIEW_REFS = {
  campaignId: CAMPAIGN,
  streamId: STREAM,
  subjectId: STUDENT,
} as const;

/** Окно отзывов потока: роль `myRole`, написано `done` из `total`; хвост судьбы — `fate`. */
const campaignOf = (
  myRole: 'mentor' | 'subject',
  progress: { done: number; total: number },
  fate: Partial<MyCampaignCard> = {},
): MyCampaignCard => ({
  campaignId: CAMPAIGN,
  context: 'stream_fate',
  scopeId: STREAM,
  subjectId: STUDENT,
  myRole,
  expiresAt: NOW + 5 * DAY,
  subjectOutcome: 'completed_passed',
  daysLeft: 5,
  progress,
  ...fate,
});

/** Окончания учёбы, кроме «модуль пройден» и окна до снимка: случаи обеих задач отзывов. */
const FATE_ENDINGS: readonly {
  readonly name: string;
  readonly fate: Partial<MyCampaignCard>;
}[] = [
  {
    name: 'модуль пройден, но не освоен',
    fate: { moduleOutcome: 'not_advanced' },
  },
  { name: 'модуль не пройден', fate: { moduleOutcome: 'unfinished' } },
  { name: 'покинул учёбу сам', fate: { leftBy: 'self' } },
  { name: 'перестал учиться', fate: { leftBy: 'stopped' } },
];

// — начатая анкета (респондент) —

const QUESTIONNAIRE = '00000000-0000-4000-8000-000000000043';
const ROUND = '00000000-0000-4000-8000-000000000044';
const COURSE = '00000000-0000-4000-8000-0000000c0001';

/** Анкета в работе: из десяти вопросов отвечены семь. */
const answerQuestionnaire = (kit: RuntimeKit): void => {
  const steps = Array.from({ length: 10 }, (_, i) => ({
    ...{ part: COURSE_ROUND_PART, question: `q${i + 1}` },
    ...(i < 7
      ? { state: 'answered' as const, said: { words: 'Ответ' } }
      : { state: 'empty' as const }),
  }));
  reply(kit, GetMyAnswerUcDef, {
    askedId: QUESTIONNAIRE,
    round: {
      ...{ roundId: ROUND, app: 'open-school', polisId: TEST_SCHOOL.polis.id },
      occasion: { kind: 'courseWish', key: COURSE, label: 'Анкета курса' },
      openedAt: NOW - 3 * DAY,
    },
    sheet: { code: 'course', parts: [] },
    answer: { state: 'started', left: 3, picked: {}, steps },
  });
};

/** Код вклада читает название; остальное — полный выход UC. */
const answerCourse = (kit: RuntimeKit): void => {
  reply(kit, GetCourseUcDef, {
    uuid: COURSE,
    title: 'Fullstack JavaScript',
    description: 'Курс школы',
    authorId: MENTOR,
    status: 'published',
    moduleIds: [],
    stages: [],
    createdAt: NOW - 30 * DAY,
    updatedAt: NOW - 30 * DAY,
    version: 1,
  });
};

const CASES: readonly CardCase[] = [
  {
    kind: STREAM_TASK_KINDS.enrollmentRequest,
    name: 'с анкетой',
    viewer: MENTOR,
    refs: REQUEST_REFS,
    answer: (kit) => {
      answerRequest(kit);
      reply(kit, GetRequestQuestionnaireUcDef, {
        userId: APPLICANT,
        questionnaire: {
          questionnaireId: '00000000-0000-4000-8000-000000000042',
          courseId: '00000000-0000-4000-8000-0000000c0001',
          completedAt: REQUESTED_AT - 60_000,
          answers: [{ question: 'Какой у тебя опыт?', choices: ['Новичок'] }],
        },
      });
    },
  },
  {
    kind: STREAM_TASK_KINDS.enrollmentRequest,
    name: 'ответы анкеты сняты',
    viewer: MENTOR,
    refs: REQUEST_REFS,
    answer: (kit) => {
      answerRequest(kit);
      reply(kit, GetRequestQuestionnaireUcDef, {
        userId: APPLICANT,
        questionnaire: {
          questionnaireId: '00000000-0000-4000-8000-000000000042',
          courseId: '00000000-0000-4000-8000-0000000c0001',
          completedAt: REQUESTED_AT - 60_000,
          ...{ answers: [], erasedAt: REQUESTED_AT },
        },
      });
    },
  },
  {
    kind: STREAM_TASK_KINDS.enrollmentRequest,
    name: 'минимум: без анкеты',
    viewer: MENTOR,
    refs: REQUEST_REFS,
    answer: (kit) => {
      answerRequest(kit);
      reply(kit, GetRequestQuestionnaireUcDef, { userId: APPLICANT });
    },
  },
  {
    kind: STREAM_TASK_KINDS.returnRequest,
    name: 'перестал учиться, ник и прогресс',
    viewer: MENTOR,
    refs: RETURN_REFS,
    answer: answerReturn({ who: 'platform', nick: 'timur_a' }),
  },
  {
    kind: STREAM_TASK_KINDS.returnRequest,
    name: 'ушёл сам, прошлую просьбу отклонил',
    viewer: MENTOR,
    refs: RETURN_REFS,
    answer: answerReturn({
      who: 'self',
      nick: 'timur_a',
      lastDecline: {
        at: Date.UTC(2026, 11, 3, 5),
        reason: 'Поток ушёл далеко вперёд — приходи в весенний.',
      },
    }),
  },
  {
    kind: STREAM_TASK_KINDS.returnRequest,
    name: 'минимум: старая запись «снят ментором», без ника и прогресса',
    viewer: MENTOR,
    refs: RETURN_REFS,
    answer: answerReturn({ who: 'mentor', progress: false }),
  },
  {
    kind: STREAM_TASK_KINDS.studyStalled,
    name: 'ментор ещё не знает, следующий шаг есть',
    viewer: STUDENT,
    refs: STUDY_REFS,
    answer: (kit) => {
      // Пауза не бралась (остаток 30 из 30); прогноз — как у задачи ментора.
      reply(
        kit,
        GetStudentIdleUcDef,
        idleOf({
          lapse: {
            warnAt: Date.UTC(2027, 0, 9, 19),
            warned: false,
            mentorAt: Date.UTC(2027, 0, 11, 19),
            recordAt: Date.UTC(2027, 0, 13, 19),
          },
        }),
      );
      reply(kit, GetStreamUcDef, STREAM_VIEW);
    },
  },
  {
    kind: STREAM_TASK_KINDS.studyStalled,
    name: 'минимум: ментор знает, шага нет',
    viewer: STUDENT,
    refs: STUDY_REFS,
    answer: (kit) => {
      reply(
        kit,
        GetStudentIdleUcDef,
        // Паузы в потоке не осталось — варианта «⏸ Пауза» нет; прогноза нет.
        idleOf({
          days: 7,
          mentorNoticedAt: NOW - DAY,
          next: undefined,
          pause: {
            ...NO_PAUSE,
            count: 2,
            days: 30,
            leftDays: 0,
            offer: 'none',
            noneReason: 'no_left',
          },
        }),
      );
      reply(kit, GetStreamUcDef, STREAM_VIEW);
    },
  },
  {
    kind: STREAM_TASK_KINDS.studyStalled,
    name: 'не начинал: записан до запуска, поток идёт 2 дн. (SC-8)',
    viewer: STUDENT,
    refs: STUDY_REFS,
    answer: (kit) => {
      // Запуск 1 дек. 19:00 UTC, обход 3 дек. 04:00 (09:00 по школе) — полных
      // суток простоя 1, от запуска вверх — 2.
      reply(kit, GetStudentIdleUcDef, idleOf({ days: 1, notStartedDays: 2 }));
      reply(kit, GetStreamUcDef, STREAM_VIEW);
    },
  },
  {
    kind: STREAM_TASK_KINDS.studyStalled,
    name: 'конец паузы: день после, ментор узнает датой, следующий шаг есть',
    viewer: STUDENT,
    refs: STUDY_REFS,
    answer: (kit) => {
      reply(kit, GetStudentIdleUcDef, pauseEndedOf('extend'));
      reply(kit, GetStreamUcDef, STREAM_VIEW);
    },
  },
  {
    kind: STREAM_TASK_KINDS.studyStalled,
    name: 'конец паузы, назавтра: новая пауза, ментор знает, после предупреждения, шага нет',
    viewer: STUDENT,
    refs: STUDY_REFS,
    answer: (kit) => {
      reply(
        kit,
        GetStudentIdleUcDef,
        // Пауза взята после предупреждения: новое — в день после (13 дек.),
        // ментору — через 2 дня (15 дек.), запись — через 4 (17 дек.).
        pauseEndedOf('new', {
          mentorNoticedAt: Date.UTC(2026, 11, 14, 19),
          next: undefined,
          lapse: {
            warnAt: Date.UTC(2026, 11, 12, 19),
            warned: true,
            mentorAt: Date.UTC(2026, 11, 14, 19),
            recordAt: Date.UTC(2026, 11, 16, 19),
          },
        }),
      );
      reply(kit, GetStreamUcDef, STREAM_VIEW);
    },
  },
  {
    kind: STREAM_TASK_KINDS.studyStalled,
    name: 'конец паузы: паузы в потоке не осталось, дня ментору нет',
    viewer: STUDENT,
    refs: STUDY_REFS,
    answer: (kit) => {
      // Ветки пояснения и строки о менторе, которых нет в других случаях:
      // `offer: none` у конца паузы и прогноза задачи ментору нет.
      reply(
        kit,
        GetStudentIdleUcDef,
        pauseEndedOf('new', {
          mentorLearnsAt: undefined,
          pause: {
            count: 3,
            days: 30,
            termDays: 30,
            leftDays: 0,
            offer: 'none',
            noneReason: 'no_left',
          },
        }),
      );
      reply(kit, GetStreamUcDef, STREAM_VIEW);
    },
  },
  {
    kind: STREAM_TASK_KINDS.groupJoinRequest,
    name: 'с именем подавшего',
    viewer: ORGANIZER,
    refs: GROUP_REFS,
    answer: (kit) => {
      reply(kit, GetGroupJoinRequestUcDef, {
        userId: GROUP_USER,
        status: 'pending',
        requestedAt: NOW - 2 * DAY,
      });
      replyPeople(kit, [personOf(GROUP_USER, 'Айгерим Серикова', 'aigerim_s')]);
    },
  },
  {
    kind: STREAM_TASK_KINDS.groupOutsider,
    name: 'с именем участника и входом в группу',
    viewer: ORGANIZER,
    refs: GROUP_REFS,
    answer: (kit) => {
      reply(kit, GetGroupOutsiderUcDef, {
        userId: GROUP_USER,
        status: 'listed',
        since: NOW - 10 * DAY,
      });
      replyPeople(kit, [personOf(GROUP_USER, 'Айгерим Серикова', 'aigerim_s')]);
    },
  },
  {
    kind: STREAM_TASK_KINDS.studentIdle,
    name: 'всё заполнено: срок «Напомнить позже» вышел, обход сообщил снова, прогноз',
    viewer: MENTOR,
    refs: STUDY_REFS,
    answer: (kit) => {
      reply(
        kit,
        GetStudentIdleUcDef,
        menteeIdleOf({
          days: 14,
          studentNoticedAt: NOW - 9 * DAY,
          mentorNoticedAt: NOW - DAY,
          keep: { at: NOW - 7 * DAY, until: NOW - 2 * DAY },
          lapse: {
            warned: false,
            // Как `lapseOutlook` домена: предупреждение — простой дойдёт до
            // срока потока (30 дн.), запись — через 2 + 2 дня после него.
            warnAt: NOW + 16 * DAY,
            mentorAt: NOW + 18 * DAY,
            recordAt: NOW + 20 * DAY,
          },
        }),
      );
      reply(kit, GetStreamUcDef, STREAM_VIEW);
      replyPeople(kit, [personOf(STUDENT, 'Мадина Оразова', 'madina_o')]);
    },
  },
  {
    kind: STREAM_TASK_KINDS.studentIdle,
    name: 'минимум: нет отметки студента, «Напомнить позже» и прогноза',
    viewer: MENTOR,
    refs: STUDY_REFS,
    answer: (kit) => {
      reply(
        kit,
        GetStudentIdleUcDef,
        menteeIdleOf({ days: 8, mentorNoticedAt: NOW - DAY }),
      );
      reply(kit, GetStreamUcDef, STREAM_VIEW);
      replyPeople(kit, [personOf(STUDENT, 'Мадина Оразова', 'madina_o')]);
    },
  },
  {
    kind: STREAM_TASK_KINDS.studentIdle,
    name: 'после паузы: была пауза, паузы в потоке, задача студента «Пауза закончилась», прогноз',
    viewer: MENTOR,
    refs: STUDY_REFS,
    answer: (kit) => {
      reply(kit, GetStudentIdleUcDef, menteeIdleOf(AFTER_PAUSE_IDLE));
      reply(kit, GetStreamUcDef, STREAM_VIEW);
      replyPeople(kit, [personOf(STUDENT, 'Мадина Оразова', 'madina_o')]);
    },
  },
  {
    kind: STREAM_TASK_KINDS.studentIdle,
    name: 'после паузы, напоминание: срок «Напомнить позже» вышел',
    viewer: MENTOR,
    refs: STUDY_REFS,
    answer: (kit) => {
      reply(
        kit,
        GetStudentIdleUcDef,
        // Задача ментору — 14 дек. (2 дня после паузы), «Напомнить позже» на день
        // тем же днём, напоминание — обход 15 дек.
        menteeIdleOf({
          ...AFTER_PAUSE_IDLE,
          days: 6,
          mentorNoticedAt: Date.UTC(2026, 11, 14, 19),
          keep: {
            at: Date.UTC(2026, 11, 14, 5),
            until: Date.UTC(2026, 11, 14, 19),
          },
        }),
      );
      reply(kit, GetStreamUcDef, STREAM_VIEW);
      replyPeople(kit, [personOf(STUDENT, 'Мадина Оразова', 'madina_o')]);
    },
  },
  {
    kind: STREAM_TASK_KINDS.studentIdle,
    name: 'паузы в потоке не осталось: вместо совета о паузе — срок потока',
    viewer: MENTOR,
    refs: STUDY_REFS,
    answer: (kit) => {
      reply(
        kit,
        GetStudentIdleUcDef,
        menteeIdleOf({
          mentorNoticedAt: NOW - DAY,
          pause: {
            ...NO_PAUSE,
            count: 3,
            days: 30,
            leftDays: 0,
            offer: 'none',
            noneReason: 'no_left',
          },
        }),
      );
      reply(kit, GetStreamUcDef, STREAM_VIEW);
      replyPeople(kit, [personOf(STUDENT, 'Мадина Оразова', 'madina_o')]);
    },
  },
  {
    kind: STREAM_TASK_KINDS.studentIdle,
    name: 'после предупреждения; паузу взять нельзя не из-за остатка — совета о паузе нет',
    viewer: MENTOR,
    refs: STUDY_REFS,
    answer: (kit) => {
      reply(
        kit,
        GetStudentIdleUcDef,
        menteeIdleOf({
          mentorNoticedAt: NOW - DAY,
          pause: { ...NO_PAUSE, offer: 'none', noneReason: 'session' },
          lapse: {
            warned: true,
            warnAt: NOW - DAY,
            mentorAt: NOW + DAY,
            recordAt: NOW + 3 * DAY,
          },
        }),
      );
      reply(kit, GetStreamUcDef, STREAM_VIEW);
      replyPeople(kit, [personOf(STUDENT, 'Мадина Оразова', 'madina_o')]);
    },
  },
  {
    kind: STREAM_TASK_KINDS.outcomeDue,
    name: 'ждёт итога с позднего шага',
    viewer: MENTOR,
    refs: OUTCOME_REFS,
    answer: (kit) => {
      // Код вклада читает запись и признак «ждёт итога»; остальное — полный
      // выход UC нейтральными значениями (стаб сверяет схему, D-UI-204).
      reply(kit, GetStudentProgressUcDef, {
        student: {
          uuid: STUDENT_RECORD,
          streamId: STREAM,
          userId: STUDENT,
          enrolledAt: NOW - 30 * DAY,
          status: 'active',
          currentStepId: '00000000-0000-4000-8000-0000000e0002',
          steps: [],
          createdAt: NOW - 30 * DAY,
          updatedAt: NOW - 2 * DAY,
          version: 1,
          outcome: { category: 'in_progress', signs: [] },
          inProgress: true,
          enrolled: false,
          neverStarted: false,
          passed: false,
          session: {},
        },
        progress: {
          module: { completed: 3, total: 3, percent: 100 },
          projects: { completed: 1, total: 1, percent: 100 },
          awaitsOutcome: true,
          awaitsOutcomeSince: NOW - 2 * DAY,
          standing: 'awaiting_outcome',
          card: {
            moduleProgress: { completed: 3, total: 3, percent: 100 },
            medianTimeMinutes: null,
            stepTimeBands: [],
            hoursSinceLastActivity: 0,
            inactiveDays: 0,
            lagLevel: 'on_track',
            idleFromStudy: false,
            sessions: { count: 0, closed: 0, unclosed: 0 },
          },
          pause: { ...NO_PAUSE, offer: 'none', noneReason: 'awaits_outcome' },
          tree: { projects: [] },
        },
      });
      reply(kit, GetStreamUcDef, STREAM_VIEW);
      replyPeople(kit, [personOf(STUDENT, 'Мадина Оразова', 'madina_o')]);
    },
  },
  {
    kind: STREAM_TASK_KINDS.startDue,
    name: 'сегодня старт, записаны',
    viewer: MENTOR,
    refs: START_DUE_REFS,
    answer: answerStartDue('today', START_TODAY, 8),
  },
  {
    kind: STREAM_TASK_KINDS.startDue,
    name: 'записанных нет',
    viewer: MENTOR,
    refs: START_DUE_REFS,
    answer: answerStartDue('today', START_TODAY, 0),
  },
  {
    kind: STREAM_TASK_KINDS.startDue,
    name: 'день старта прошёл',
    viewer: MENTOR,
    refs: START_DUE_REFS,
    answer: answerStartDue('past', START_TODAY - DAY, 8),
  },
  {
    kind: STREAM_TASK_KINDS.completable,
    name: 'никто больше не учится',
    viewer: MENTOR,
    refs: { streamId: STREAM },
    answer: answerCompletable(8),
  },
  {
    kind: PEER_REVIEW_TASK_KINDS.mentorReview,
    name: 'модуль пройден',
    viewer: MENTOR,
    refs: REVIEW_REFS,
    answer: (kit) => {
      reply(kit, GetMyCampaignsUcDef, [
        campaignOf(
          'mentor',
          { done: 0, total: 1 },
          { moduleOutcome: 'advanced' },
        ),
      ]);
      reply(kit, GetStreamUcDef, STREAM_VIEW);
      replyPeople(kit, [personOf(STUDENT, 'Мадина Оразова', 'madina_o')]);
    },
  },
  {
    kind: PEER_REVIEW_TASK_KINDS.mentorReview,
    name: 'минимум: окно до снимка судьбы, без хвоста',
    viewer: MENTOR,
    refs: REVIEW_REFS,
    answer: (kit) => {
      reply(kit, GetMyCampaignsUcDef, [
        campaignOf('mentor', { done: 0, total: 1 }),
      ]);
      reply(kit, GetStreamUcDef, STREAM_VIEW);
      replyPeople(kit, [personOf(STUDENT, 'Мадина Оразова', 'madina_o')]);
    },
  },
  {
    kind: PEER_REVIEW_TASK_KINDS.subjectReviews,
    name: 'модуль пройден, писать ментору и соученикам',
    viewer: STUDENT,
    refs: REVIEW_REFS,
    answer: (kit) => {
      reply(kit, GetMyCampaignsUcDef, [
        campaignOf(
          'subject',
          { done: 0, total: 3 },
          { moduleOutcome: 'advanced' },
        ),
      ]);
      reply(kit, GetStreamUcDef, STREAM_VIEW);
    },
  },
  {
    kind: PEER_REVIEW_TASK_KINDS.subjectReviews,
    name: 'минимум: окно до снимка судьбы, писать только ментору',
    viewer: STUDENT,
    refs: REVIEW_REFS,
    answer: (kit) => {
      reply(kit, GetMyCampaignsUcDef, [
        campaignOf('subject', { done: 0, total: 1 }),
      ]);
      reply(kit, GetStreamUcDef, STREAM_VIEW);
    },
  },
  // Прочие окончания учёбы — ветки первой строки обеих задач отзывов.
  ...FATE_ENDINGS.flatMap(({ name, fate }): CardCase[] => [
    {
      kind: PEER_REVIEW_TASK_KINDS.mentorReview,
      name,
      viewer: MENTOR,
      refs: REVIEW_REFS,
      answer: (kit) => {
        reply(kit, GetMyCampaignsUcDef, [
          campaignOf('mentor', { done: 0, total: 1 }, fate),
        ]);
        reply(kit, GetStreamUcDef, STREAM_VIEW);
        replyPeople(kit, [personOf(STUDENT, 'Мадина Оразова', 'madina_o')]);
      },
    },
    {
      kind: PEER_REVIEW_TASK_KINDS.subjectReviews,
      name,
      viewer: STUDENT,
      refs: REVIEW_REFS,
      answer: (kit) => {
        reply(kit, GetMyCampaignsUcDef, [
          campaignOf('subject', { done: 0, total: 1 }, fate),
        ]);
        reply(kit, GetStreamUcDef, STREAM_VIEW);
      },
    },
  ]),
  {
    kind: COURSE_QUESTIONNAIRE_TASK_KINDS.questionnaire,
    name: 'с курсом',
    viewer: STUDENT,
    refs: { roundId: ROUND, askedId: QUESTIONNAIRE, courseId: COURSE },
    answer: (kit) => {
      answerQuestionnaire(kit);
      answerCourse(kit);
    },
  },
  {
    kind: COURSE_QUESTIONNAIRE_TASK_KINDS.moved,
    name: 'с курсом',
    viewer: STUDENT,
    refs: { questionnaireId: QUESTIONNAIRE, courseId: COURSE },
    answer: (kit) => {
      answerQuestionnaire(kit);
      answerCourse(kit);
    },
  },
  {
    kind: COURSE_QUESTIONNAIRE_TASK_KINDS.moved,
    name: 'минимум: без курса',
    viewer: STUDENT,
    refs: { questionnaireId: QUESTIONNAIRE },
    answer: answerQuestionnaire,
  },
];

const renderer = new TelegramSnapshotRenderer(OpenSchoolBotViews.ofSet());

/**
 * Ключ задачи у владельца — один id (`refs` первым полем), как в домене: адрес
 * «На мне» в ссылке «Новой задачи» держит ключ до 100 знаков.
 */
const keyOf = (card: CardCase): string => Object.values(card.refs)[0] ?? '';

/** Карточка случая: «На мне» с одной задачей вида — текст и ряды, как в Telegram. */
const cardOf = async (card: CardCase): Promise<string> => {
  const kit = new RuntimeKit(OpenSchoolBotCodes.ofSet(TEST_SCHOOL, clock));
  reply(kit, ListMyTasksUcDef, {
    total: 1,
    page: 0,
    task: {
      taskId: TASK,
      kind: card.kind,
      key: keyOf(card),
      refs: { ...card.refs },
      openedAt: NOW - 3 * DAY,
    },
  });
  card.answer(kit);
  const screen = await kit.runtime.open(
    MyTasksScreenDef.at({}),
    RuntimeKit.options({
      ...subjectOf(card.viewer),
      timeZone: TEST_SCHOOL.timeZone,
    }),
  );
  expect(kit.faults).toEqual([]);
  return renderer.screen(screen.view());
};

/** Доставленное: получатель и печать — как в Telegram. */
type Delivered = { readonly recipient: string; readonly text: string };

/**
 * Уведомления на события: уведомитель приложения бота на коде набора, чтения
 * и получатели — ответы `kit`; ждёт, пока `done` по числу доставленных не
 * скажет «всё». Отказ или ошибка в логе уведомителя — провал.
 */
const deliveriesOn = async (
  kit: RuntimeKit,
  envelopes: readonly ReturnType<typeof envelopeOf>[],
  done: (count: number) => boolean | Promise<boolean>,
): Promise<Delivered[]> => {
  const logger = new MemoryLogger();
  const bus = new InProcEventBus(logger);
  const delivered: DeliveredNotification[] = [];
  const notifier = new UiNotifier({
    app: OpenSchoolBotUiAppDef,
    codes: OpenSchoolBotCodes.of(TEST_SCHOOL, clock),
    dispatch: {
      dispatch: ({ module, uc, input }) =>
        kit.ucs.call({
          module: module.name,
          uc: uc.name,
          input,
          eventId: 'event-1',
        }),
    },
    callers: {
      resolve: async (uuid) => ok(new UserCaller(subjectOf(uuid).subject)),
    },
    people: {
      place: async () => ({
        locale: OPEN_SCHOOL_BOT_LOCALE,
        timeZone: TEST_SCHOOL.timeZone,
      }),
    },
    delivery: {
      deliver: async (notification) => {
        delivered.push(notification);
      },
    },
    places: { deliver: async () => {} },
    observer: new MemoryUiObserver(),
    context: { bus, logger },
  });
  const stop = notifier.start();
  try {
    for (const envelope of envelopes) bus.publish(envelope);
    await waitUntil(
      async () => (await done(delivered.length)) || logger.records.length > 0,
    );
  } finally {
    stop();
  }
  expect(logger.records).toEqual([]);
  return delivered.map((note) => ({
    recipient: note.recipient,
    text: renderer.notification({
      notification: note.notification,
      data: note.data,
      actions: note.actions.map((action) => action.name),
      links: note.links,
      outlinks: note.outlinks ?? [],
    }),
  }));
};

/** Единственное уведомление на событие; не доставлено — провал. */
const deliveredOn = async (
  kit: RuntimeKit,
  envelope: ReturnType<typeof envelopeOf>,
): Promise<Delivered> => {
  const [note] = await deliveriesOn(kit, [envelope], (count) => count > 0);
  if (note === undefined) throw new Error('уведомление не доставлено');
  return note;
};

/** Печать уведомления на событие — {@link deliveredOn} без получателя. */
const notifiedOn = async (
  kit: RuntimeKit,
  envelope: ReturnType<typeof envelopeOf>,
): Promise<string> => (await deliveredOn(kit, envelope)).text;

/**
 * «📋 Новая задача» случая: событие открытия задачи у исполнителя `viewer`,
 * ответы чтений вклада — те же, что у карточки.
 */
const noticeOf = async (card: CardCase): Promise<string> => {
  const kit = new RuntimeKit(OpenSchoolBotCodes.ofSet(TEST_SCHOOL, clock));
  card.answer(kit);
  return notifiedOn(
    kit,
    envelopeOf(TaskMarkEvents.opened, {
      kind: card.kind,
      key: keyOf(card),
      refs: { ...card.refs },
      executorId: card.viewer,
    }),
  );
};

// — утренняя сводка SC-1 (ментор): заявка, итог, отзыв —
// Время явное, а не от NOW, и по правилу «пора» домена (`TaskReminders.reminderDue`):
// в 09:00 19 дек. сводка включает все три задачи. Заявка и итог ждут больше
// 3 сут без часа запаса (3 сут 22 ч и 3 сут 1 ч), окну отзывов до конца ровно
// 2 сут (срок задачи — конец окна, 21 дек. 09:00 по школе; напоминание со
// сроком). «ждёт N дн.» — календарные дни по школе (UTC+5) от since вклада;
// остаток окна (2 дн.) отдаёт домен.

/** Прогон сводки: 19.12.2026 09:00 по школе. */
const SC1_NOW = Date.UTC(2026, 11, 19, 4);
const SC1_APPLICANT = '00000000-0000-4000-8000-0000000a0901';
const SC1_REQUEST = '00000000-0000-4000-8000-0000000e0901';
const SC1_OLGA = '00000000-0000-4000-8000-0000000a0902';
const SC1_OLGA_RECORD = '00000000-0000-4000-8000-0000000e0902';
const SC1_IVAN = '00000000-0000-4000-8000-0000000a0903';
/** Заявка подана 15 дек. 11:00 по школе. */
const SC1_REQUESTED_AT = Date.UTC(2026, 11, 15, 6);
/** Ольга прошла программу 16 дек. 08:00 по школе: к прогону — 3 сут 1 ч. */
const SC1_AWAITS_SINCE = Date.UTC(2026, 11, 16, 3);
/** Окно отзывов: открыто 14 дек. 09:00 по школе, закроется 21 дек. 09:00. */
const SC1_WINDOW_OPENED = Date.UTC(2026, 11, 14, 4);
const SC1_WINDOW_ENDS = Date.UTC(2026, 11, 21, 4);

/** Задача сводки до ключа и id задачи. */
type Sc1Task = {
  readonly kind: string;
  readonly refs: Readonly<Record<string, string>>;
  readonly openedAt: number;
};

const SC1_CASES: readonly Sc1Task[] = [
  {
    kind: PEER_REVIEW_TASK_KINDS.mentorReview,
    refs: { campaignId: CAMPAIGN, streamId: STREAM, subjectId: SC1_IVAN },
    openedAt: SC1_WINDOW_OPENED,
  },
  {
    kind: STREAM_TASK_KINDS.enrollmentRequest,
    refs: { studentId: SC1_REQUEST, userId: SC1_APPLICANT, streamId: STREAM },
    openedAt: SC1_REQUESTED_AT,
  },
  {
    kind: STREAM_TASK_KINDS.outcomeDue,
    refs: { studentId: SC1_OLGA_RECORD, userId: SC1_OLGA, streamId: STREAM },
    openedAt: SC1_AWAITS_SINCE,
  },
];

const SC1_TASKS = SC1_CASES.map((task, n) => ({
  taskId: `00000000-0000-4000-8000-0000000f090${n}`,
  key: Object.values(task.refs)[0] ?? '',
  ...task,
}));

/** Чтения трёх вкладов сводки: заявка ждёт, Ольга ждёт итога, окно до 21 дек. */
const answerSc1 = (kit: RuntimeKit) => {
  reply(kit, ListEnrollmentRequestsUcDef, {
    requests: [
      {
        studentId: SC1_REQUEST,
        userId: SC1_APPLICANT,
        requestedAt: SC1_REQUESTED_AT,
      },
    ],
  });
  reply(kit, GetRequestQuestionnaireUcDef, { userId: SC1_APPLICANT });
  reply(kit, GetStreamUcDef, STREAM_VIEW);
  replyPeople(kit, [
    personOf(SC1_APPLICANT, 'Айгерим Сериккызы', 'aigerim'),
    personOf(SC1_OLGA, 'Ольга Студентова'),
    personOf(SC1_IVAN, 'Иван Петров'),
  ]);
  reply(kit, GetStudentProgressUcDef, {
    student: {
      uuid: SC1_OLGA_RECORD,
      streamId: STREAM,
      userId: SC1_OLGA,
      enrolledAt: SC1_AWAITS_SINCE - 30 * DAY,
      status: 'active',
      currentStepId: '00000000-0000-4000-8000-0000000e0002',
      steps: [],
      createdAt: SC1_AWAITS_SINCE - 30 * DAY,
      updatedAt: SC1_AWAITS_SINCE,
      version: 1,
      outcome: { category: 'in_progress', signs: [] },
      inProgress: true,
      enrolled: false,
      neverStarted: false,
      passed: false,
      session: {},
    },
    progress: {
      module: { completed: 3, total: 3, percent: 100 },
      projects: { completed: 1, total: 1, percent: 100 },
      awaitsOutcome: true,
      awaitsOutcomeSince: SC1_AWAITS_SINCE,
      standing: 'awaiting_outcome',
      card: {
        moduleProgress: { completed: 3, total: 3, percent: 100 },
        medianTimeMinutes: null,
        stepTimeBands: [],
        hoursSinceLastActivity: 0,
        inactiveDays: 0,
        lagLevel: 'on_track',
        idleFromStudy: false,
        sessions: { count: 0, closed: 0, unclosed: 0 },
      },
      pause: { ...NO_PAUSE, offer: 'none', noneReason: 'awaits_outcome' },
      tree: { projects: [] },
    },
  });
  reply(kit, GetMyCampaignsUcDef, [
    campaignOf(
      'mentor',
      { done: 0, total: 1 },
      {
        subjectId: SC1_IVAN,
        moduleOutcome: 'advanced',
        expiresAt: SC1_WINDOW_ENDS,
        daysLeft: 2,
      },
    ),
  ]);
};

/** Задача события сводки: как её отдаёт `TaskView`. */
type Sc1TaskView = (typeof SC1_TASKS)[number];

/**
 * Сводка исполнителю `executorId` по задачам `tasks` события в 09:00 19 дек.;
 * всего открытых — `total`, чтения вкладов — `answer`.
 */
const reminderOf = async (
  tasks: readonly Sc1TaskView[],
  { executorId = MENTOR, total = 5, answer = answerSc1 } = {},
): Promise<string> => {
  const kit = new RuntimeKit(OpenSchoolBotCodes.ofSet(TEST_SCHOOL, clock));
  answer(kit);
  time = SC1_NOW;
  try {
    return await notifiedOn(
      kit,
      envelopeOf(TaskMarkEvents.remindersDue, {
        executorId,
        tasks: tasks.map(({ taskId, kind, key, refs, openedAt }) => ({
          taskId,
          kind,
          key,
          refs: { ...refs },
          openedAt,
        })),
        total,
      }),
    );
  } finally {
    time = NOW;
  }
};

// — сводка студенту SC-6 и организатору SC-3 —

/** Задача студента Ивана: отзыв ментору, то же окно, что у ментора в SC-1. */
const SC6_TASK: Sc1TaskView = {
  taskId: '00000000-0000-4000-8000-0000000f0906',
  kind: PEER_REVIEW_TASK_KINDS.subjectReviews,
  key: CAMPAIGN,
  refs: { campaignId: CAMPAIGN, streamId: STREAM, subjectId: SC1_IVAN },
  openedAt: SC1_WINDOW_OPENED,
};

/** Окно отзывов Ивана: писать только ментору, до конца 2 дн. */
const answerSc6 = (kit: RuntimeKit) => {
  reply(kit, GetMyCampaignsUcDef, [
    campaignOf(
      'subject',
      { done: 0, total: 1 },
      {
        subjectId: SC1_IVAN,
        moduleOutcome: 'advanced',
        expiresAt: SC1_WINDOW_ENDS,
        daysLeft: 2,
      },
    ),
  ]);
  reply(kit, GetStreamUcDef, STREAM_VIEW);
};

/** Заявка Айгерим в группу: подана 16 дек. 08:00 по школе — к прогону 3 сут 1 ч. */
const SC3_REQUESTED_AT = Date.UTC(2026, 11, 16, 3);

const SC3_TASK: Sc1TaskView = {
  taskId: '00000000-0000-4000-8000-0000000f0903',
  kind: STREAM_TASK_KINDS.groupJoinRequest,
  key: PARTICIPANT,
  refs: GROUP_REFS,
  openedAt: SC3_REQUESTED_AT,
};

const answerSc3 = (kit: RuntimeKit) => {
  reply(kit, GetGroupJoinRequestUcDef, {
    userId: GROUP_USER,
    status: 'pending',
    requestedAt: SC3_REQUESTED_AT,
  });
  replyPeople(kit, [personOf(GROUP_USER, 'Айгерим Сериккызы', 'aigerim')]);
};

describe('снимки карточек видов задачи «На мне»', () => {
  for (const card of CASES) {
    test(`${card.kind} ${card.name}`, async () => {
      expect(await cardOf(card)).toMatchSnapshot();
    });
  }
});

describe('снимки «📋 Новая задача» видов задачи', () => {
  for (const card of CASES) {
    test(`${card.kind} ${card.name}`, async () => {
      expect(await noticeOf(card)).toMatchSnapshot();
    });
  }
});

// Задача вида без вклада в сводку и «Новую задачу» не попадает, и в журнале об
// этом ни слова: забытый вклад виден только здесь.
describe('у каждого вида задачи есть вклад', () => {
  const kinds: readonly string[] = [
    STREAM_TASK_KINDS,
    PEER_REVIEW_TASK_KINDS,
    COURSE_QUESTIONNAIRE_TASK_KINDS,
  ].flatMap((dictionary) => Object.values(dictionary));

  test('вклады набора — ровно виды словарей', () => {
    const plugs = OpenSchoolUiSetDef.plugsOf(MyTasksScreenDef);
    expect(plugs.map(({ key }) => key).toSorted()).toEqual(kinds.toSorted());
  });

  test('словари — всех модулей, которые заводят задачи', () => {
    const opening: ReadonlySet<string> = new Set([
      OpenAppTaskUcDef.name,
      SyncAppTasksUcDef.name,
      // Дело спрошенному заводит polis вместе с кругом
      OpenRoundUcDef.name,
    ]);
    const owners: readonly string[] = OpenSchoolAppDef.modules
      .filter(({ useCases = [], reactions = [], jobs = [] }) =>
        [...useCases, ...reactions, ...jobs].some(({ calls = [] }) =>
          calls.some(({ name }) => opening.has(name)),
        ),
      )
      .map(({ name }) => name);
    // Вид — `<модуль>.<имя>`; перенесённых анкет школа не заводит
    const opened = kinds.filter(
      (kind) => kind !== COURSE_QUESTIONNAIRE_TASK_KINDS.moved,
    );
    const known = new Set(opened.map((kind) => kind.replace(/\..*/, '')));
    expect(owners.toSorted()).toEqual([...known].toSorted());
  });
});

describe('полнота снимков карточек', () => {
  test('у каждого вклада места «вид задачи» набора — случай снимка', () => {
    const kinds = OpenSchoolUiSetDef.plugsOf(MyTasksScreenDef).map(
      (plug) => plug.key,
    );
    const covered = new Set(CASES.map((card) => card.kind));
    expect(kinds.filter((kind) => !covered.has(kind))).toEqual([]);
  });
});

describe('снимки утренней сводки «📋 Ждут тебя» (SC-1, SC-2)', () => {
  test('три задачи ментора: отзыв, заявка, итог — по давности', async () => {
    expect(await reminderOf(SC1_TASKS)).toMatchSnapshot();
  });

  test('одна задача — заявка, ссылка на эту задачу', async () => {
    expect(await reminderOf(SC1_TASKS.slice(1, 2))).toMatchSnapshot();
  });
});

describe('снимки утренней сводки студенту и организатору (SC-6, SC-3)', () => {
  test('SC-6: студенту — одна строка отзыва ментору', async () => {
    expect(
      await reminderOf([SC6_TASK], {
        executorId: SC1_IVAN,
        total: 1,
        answer: answerSc6,
      }),
    ).toMatchSnapshot();
  });

  test('SC-3: организатору — заявка в группу', async () => {
    expect(
      await reminderOf([SC3_TASK], {
        executorId: ORGANIZER,
        total: 1,
        answer: answerSc3,
      }),
    ).toMatchSnapshot();
  });
});

// Весть ждущему (SC-4) и закрытие окна отзывов (SC-6, шаг 3) — на настоящем
// уведомителе: события модуля задач (`reminded`, `expired`), получатели —
// query владельца задачи (`listCaseWaiters`, `listWindowMissers`), данные —
// чтения от имени получателя; текст — образец spec.
describe('снимки вестей утра: ждущему и о закрытом окне (SC-4, SC-6)', () => {
  const SUBJECT = '00000000-0000-4000-8000-0000000a0904';
  const CAMPAIGN = '00000000-0000-4000-8000-0000000c0904';
  /** Окно закрылось 21 дек. 09:00 по школе. */
  const CLOSED_AT = Date.UTC(2026, 11, 21, 4);

  const callsOf = (kit: RuntimeKit, uc: string) =>
    kit.ucs.calls.filter((call) => call.uc === uc).map((call) => call.input);

  /** Задача окна исполнителя закрыта «истекло». */
  const expiredOf = (kind: string, executorId: string) =>
    envelopeOf(TaskMarkEvents.expired, {
      kind,
      key: CAMPAIGN,
      refs: { campaignId: CAMPAIGN, streamId: STREAM, subjectId: SUBJECT },
      executorId,
    });

  /** Окно отзывов: не написали оба — получатель по исполнителю задачи. */
  const windowKit = () => {
    const kit = new RuntimeKit(OpenSchoolBotCodes.ofSet(TEST_SCHOOL, clock));
    kit.ucs.answer(ListWindowMissersUcDef, ({ input }) =>
      ok([{ userId: (input as { executorId: string }).executorId }]),
    );
    // Данные — ментора: в тесте двух получателей сверяются получатели.
    reply(kit, GetWindowMissUcDef, {
      role: 'mentor',
      streamId: STREAM,
      subjectId: SUBJECT,
      closedAt: CLOSED_AT,
      written: 0,
      total: 1,
    });
    reply(kit, GetStreamUcDef, STREAM_VIEW);
    replyPeople(kit, [personOf(SUBJECT, 'Иван Петров')]);
    return kit;
  };

  test('SC-4: заявка в поток, первое напоминание ментору — весть подавшему', async () => {
    const kit = new RuntimeKit(OpenSchoolBotCodes.ofSet(TEST_SCHOOL, clock));
    reply(kit, ListCaseWaitersUcDef, [{ userId: STUDENT }]);
    reply(kit, GetStudentWaitUcDef, { days: 3 });
    reply(kit, GetStreamUcDef, STREAM_VIEW);

    const note = await deliveredOn(
      kit,
      envelopeOf(TaskMarkEvents.reminded, {
        kind: STREAM_TASK_KINDS.enrollmentRequest,
        key: STUDENT_RECORD,
        refs: { studentId: STUDENT_RECORD, userId: STUDENT, streamId: STREAM },
        executorId: MENTOR,
        first: true,
      }),
    );

    expect(note.recipient).toBe(STUDENT);
    expect(note.text).toMatchSnapshot();
    expect(callsOf(kit, ListCaseWaitersUcDef.name)).toEqual([
      {
        kind: STREAM_TASK_KINDS.enrollmentRequest,
        refs: { studentId: STUDENT_RECORD, userId: STUDENT, streamId: STREAM },
      },
    ]);
  });

  test('SC-6: окно закрылось 21 дек. 09:00 по школе, ментор не написал — ментору с именем подопечного', async () => {
    const kit = windowKit();

    const note = await deliveredOn(
      kit,
      expiredOf(PEER_REVIEW_TASK_KINDS.mentorReview, MENTOR),
    );

    expect(note.recipient).toBe(MENTOR);
    expect(note.text).toMatchSnapshot();
  });

  test('SC-6: ментор и студент одного окна не написали, задачи истекли в одном прогоне — оба сообщения, отказов в логе нет', async () => {
    const kit = windowKit();

    const notes = await deliveriesOn(
      kit,
      [
        expiredOf(PEER_REVIEW_TASK_KINDS.mentorReview, MENTOR),
        expiredOf(PEER_REVIEW_TASK_KINDS.subjectReviews, SUBJECT),
      ],
      (count) => count >= 2,
    );

    expect(notes.map((note) => note.recipient).sort()).toEqual(
      [MENTOR, SUBJECT].sort(),
    );
  });

  test('чужой вид задачи истёк — получателей нет: ни сообщения, ни отказа', async () => {
    const kit = new RuntimeKit(OpenSchoolBotCodes.ofSet(TEST_SCHOOL, clock));
    reply(kit, ListWindowMissersUcDef, []);

    const notes = await deliveriesOn(
      kit,
      [expiredOf(STREAM_TASK_KINDS.enrollmentRequest, MENTOR)],
      async () => {
        if (callsOf(kit, ListWindowMissersUcDef.name).length === 0) {
          return false;
        }
        await Bun.sleep(20);
        return true;
      },
    );

    expect(notes).toEqual([]);
  });
});
