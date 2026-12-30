import { ListCoursesUcDef } from '@o-scl/domain/course/contract';
import { ListPersonAnswersUcDef } from '@o-scl/domain/questionnaires/contract';
import {
  GetStreamUcDef,
  GetUserMentoringUcDef,
  GetUserStudyUcDef,
} from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { StreamCardScreenDef } from '../../streams/view-stream/stream-card.screen';
import { StudentCardScreenDef } from '../../streams/view-stream-students/student-card.screen';
import { MentoringRowVo, MentoringSummaryVo } from '../shared/mentoring-data';
import { WindowIndexVo, WindowPageParam } from '../shared/window-page-data';
import { OtherAchievementsVo } from '../shared/window-switch-data';
import { ProfileAuthoringScreenDef } from './profile-authoring.screen';
import { ProfileReviewsScreenDef } from './profile-reviews.screen';

const MARINA = 'c0a1b2c3-1111-4a5b-8c6d-7e8f90a1b301';

/** Потоки примеров. */
const AUTUMN_STREAM = '00000000-0000-4000-8000-0000000b0001';
const SPRING_STREAM = '00000000-0000-4000-8000-0000000b0002';
const WINTER_STREAM = '00000000-0000-4000-8000-0000000b0003';

/** Старты и завершения потоков примеров. */
const MARCH = Date.UTC(2026, 2, 1, 5);
const SEPTEMBER = Date.UTC(2026, 8, 1, 5);
const JUNE = Date.UTC(2026, 5, 20, 10);
const DECEMBER = Date.UTC(2026, 11, 20, 10);

/** Разбивка студентов потока «осень»: восемь, шестеро учатся, двое выбыли. */
const AUTUMN_BREAKDOWN = {
  total: 8,
  studying: 6,
  left: 2,
  passed: 0,
  notMastered: 0,
  unfinished: 0,
  awaitingOutcome: 1,
  paused: 0,
} as const;

/** Итоги всех потоков ментора примеров. */
const ALL_STREAMS = {
  total: 31,
  studying: 2,
  left: 5,
  passed: 20,
  notMastered: 4,
  unfinished: 0,
  awaitingOutcome: 0,
  paused: 0,
} as const;

/** Поток примеров: идёт, часть студентов ушла. */
const AUTUMN = {
  streamId: AUTUMN_STREAM,
  title: 'Fullstack JavaScript — осень',
  status: 'active',
  startDate: SEPTEMBER,
  breakdown: AUTUMN_BREAKDOWN,
  reviews: 2,
} as const;

/**
 * Окно «🧭 Менторство» карточки человека: по карточке на поток, который он
 * вёл, — даты, студенты и их разбивка числами, без мест и сравнений. Итоги за
 * все потоки показаны на каждой карточке. Идентичностей студентов в данных
 * нет; идентификатор потока — для кнопок «Отзывы», «Студенты» и «Поток».
 */
export const ProfileMentoringScreenDef = ScreenDef.define({
  name: 'profileMentoring',
  label: '🧭 Менторство',
  description:
    'Потоки, которые вёл человек, по одной карточке, свежие по старту сверху: название, статус, даты, «Студентов» и их разбивка (как в шапке «Студентов»), «Отзывы» по потоку; «Поток N из M» и листание. На каждой карточке — итоги: «Вёл потоков», «Идёт сейчас», «Студентов за все потоки» с разбивкой и «Отзывов о менторе» (ноль — строки нет; потоков больше ста — по ста последним). Кнопки: «📥 Отзывы» — если по потоку есть отзывы; «👥 Студенты» — только тому, кто управляет потоком (ментор потока или модератор); «🔎 Поток» — карточка потока; окна других участий человека. `getUserMentoring` обязательно: отказ — отказ экрана; `getStream` показанного потока декоративно; сервис отзывов не ответил — на месте чисел «[данные не получены]», а не ноль. Остальные участия человека (учёба, курсы) читаются декоративно и дают кнопки других окон.',
  hint: 'Какие потоки вёл человек и как они закончились',
  params: v.strictObject({
    userId: F.uuid('человека, чьё менторство показано'),
    page: WindowPageParam,
  }),
  reads: [
    GetUserMentoringUcDef,
    ListPersonAnswersUcDef,
    GetStreamUcDef,
    GetUserStudyUcDef,
    ListCoursesUcDef,
  ],
  data: v.object({
    row: v.pipe(
      v.optional(MentoringRowVo),
      v.description('Показанный поток; потоков нет — нет'),
    ),
    summary: v.pipe(
      v.optional(MentoringSummaryVo),
      v.description('Итоги по всем потокам; потоков нет — нет'),
    ),
    index: WindowIndexVo,
    total: F.int('Потоков, которые вёл человек'),
    canManage: v.pipe(
      v.boolean(),
      v.description(
        'Читатель управляет показанным потоком; потока нет или чтение не удалось — нет',
      ),
    ),
    otherAchievements: OtherAchievementsVo,
  }),
  actions: {
    prev: {
      label: '◀️ Пред.',
      description: 'Предыдущий поток того же ментора.',
      hint: 'Вернуться к более свежему потоку',
      to: (): readonly AnyScreenDef[] => [ProfileMentoringScreenDef],
    },
    next: {
      label: 'След. ▶️',
      description: 'Следующий поток того же ментора.',
      hint: 'Показать более ранний поток',
      to: (): readonly AnyScreenDef[] => [ProfileMentoringScreenDef],
    },
    reviews: {
      label: '📥 Отзывы',
      description:
        'Отзывы студентов о человеке как о менторе в показанном потоке; видно, если они есть.',
      hint: 'Что пишут студенты потока',
      to: (): readonly AnyScreenDef[] => [ProfileReviewsScreenDef],
    },
    students: {
      label: '👥 Студенты',
      description:
        'Студенты показанного потока; видно только тому, кто управляет потоком.',
      hint: 'Как учатся студенты потока',
      to: (): readonly AnyScreenDef[] => [StudentCardScreenDef],
    },
    stream: {
      label: '🔎 Поток',
      description: 'Карточка показанного потока.',
      hint: 'Открыть поток',
      to: (): readonly AnyScreenDef[] => [StreamCardScreenDef],
    },
    study: {
      label: '🎓 Студенчество',
      description:
        'Карточка студента того же человека (вход по человеку); видно, если он учился.',
      hint: 'Где и как человек учился',
      to: (): readonly AnyScreenDef[] => [StudentCardScreenDef],
    },
    authoring: {
      label: '✍️ Авторство',
      description:
        'Окно «Авторство» того же человека; видно, если он писал курсы.',
      hint: 'Что написал человек',
      to: (): readonly AnyScreenDef[] => [ProfileAuthoringScreenDef],
    },
  },
  examples: {
    first: {
      label: 'Первый поток из шести, с отзывами',
      description:
        'Идущий поток с отзывами и итоги за все потоки с отзывами о менторе; читатель не управляет потоком — кнопки «Студенты» нет; листать можно вперёд.',
      params: { userId: MARINA, page: 0 },
      data: {
        row: AUTUMN,
        summary: {
          active: 1,
          breakdown: ALL_STREAMS,
          reviewsAsMentor: 6,
        },
        index: 0,
        total: 6,
        canManage: false,
      },
    },
    managed: {
      label: 'Поток читателя',
      description:
        'Читатель управляет потоком — рядом с «Отзывы» кнопка «Студенты».',
      params: { userId: MARINA, page: 0 },
      data: {
        row: AUTUMN,
        summary: {
          active: 1,
          breakdown: ALL_STREAMS,
          reviewsAsMentor: 6,
        },
        index: 0,
        total: 6,
        canManage: true,
      },
    },
    finished: {
      label: 'Завершённый поток без отзывов',
      description:
        'Вторая карточка: поток с датой завершения, итоги тоже на ней; отзывов по потоку нет — «Отзывов нет» и кнопки «Отзывы» нет.',
      params: { userId: MARINA, page: 1 },
      data: {
        row: {
          streamId: SPRING_STREAM,
          title: 'Основы JavaScript — весна',
          status: 'completed',
          startDate: MARCH,
          completedAt: JUNE,
          breakdown: {
            total: 9,
            studying: 0,
            left: 0,
            passed: 8,
            notMastered: 1,
            unfinished: 0,
            awaitingOutcome: 0,
            paused: 0,
          },
          reviews: 0,
        },
        summary: {
          active: 1,
          breakdown: ALL_STREAMS,
          reviewsAsMentor: 6,
        },
        index: 1,
        total: 6,
        canManage: false,
      },
    },
    single: {
      label: 'Один поток в наборе',
      description:
        'Единственный поток ещё набирается: студентов нет, отзывов нет, у итогов нет строки об отзывах; листания нет.',
      params: { userId: MARINA, page: 0 },
      data: {
        row: {
          streamId: WINTER_STREAM,
          title: 'Fullstack JavaScript — зима',
          status: 'enrollment',
          startDate: DECEMBER,
          breakdown: {
            total: 0,
            studying: 0,
            left: 0,
            passed: 0,
            notMastered: 0,
            unfinished: 0,
            awaitingOutcome: 0,
            paused: 0,
          },
          reviews: 0,
        },
        summary: {
          active: 0,
          breakdown: {
            total: 0,
            studying: 0,
            left: 0,
            passed: 0,
            notMastered: 0,
            unfinished: 0,
            awaitingOutcome: 0,
            paused: 0,
          },
        },
        index: 0,
        total: 1,
        canManage: false,
      },
    },
    reviewsSilent: {
      label: 'Число отзывов не получено',
      description:
        'Сервис отзывов не ответил: карточка открыта, на месте чисел — «[данные не получены]», кнопки «Отзывы» нет.',
      params: { userId: MARINA, page: 0 },
      data: {
        row: { ...AUTUMN, reviews: 0, reviewsSilent: true },
        summary: { active: 1, breakdown: ALL_STREAMS, reviewsSilent: true },
        index: 0,
        total: 6,
        canManage: false,
      },
    },
    manyStreams: {
      label: 'Потоков больше ста',
      description:
        'Отзывы о менторе сосчитаны по ста последним потокам — это сказано рядом с числом.',
      params: { userId: MARINA, page: 0 },
      data: {
        row: AUTUMN,
        summary: {
          active: 1,
          breakdown: ALL_STREAMS,
          reviewsAsMentor: 60,
          onlyLatest: 100,
        },
        index: 0,
        total: 120,
        canManage: false,
      },
    },
    empty: {
      label: 'Потоков нет',
      description: 'Человек не вёл потоков: одна фраза.',
      params: { userId: MARINA, page: 0 },
      data: { index: 0, total: 0, canManage: false },
    },
  },
});
