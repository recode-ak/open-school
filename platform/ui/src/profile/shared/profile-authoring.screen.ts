import { ListCoursesUcDef } from '@o-scl/domain/course/contract';
import {
  GetCourseUsageUcDef,
  GetUserStudyUcDef,
  ListStreamsUcDef,
} from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { StudentCardScreenDef } from '../../streams/view-stream-students/student-card.screen';
import { SilentKindsVo } from '../shared/achievement-data';
import { AuthoredItemVo } from '../shared/authoring-data';
import { WindowIndexVo, WindowPageParam } from '../shared/window-page-data';
import { OtherAchievementsVo } from '../shared/window-switch-data';
import { ProfileMentoringScreenDef } from './profile-mentoring.screen';

const MARINA = 'c0a1b2c3-1111-4a5b-8c6d-7e8f90a1b301';

/**
 * Окно «✍️ Авторство» карточки человека: по карточке на курс, который он
 * написал. Возврат — автокнопка «Назад» беседы.
 */
export const ProfileAuthoringScreenDef = ScreenDef.define({
  name: 'profileAuthoring',
  label: '✍️ Авторство',
  description:
    'Курсы человека по одной карточке: название, модулей в программе и, по показанному курсу, шагов, проведённых потоков, школ и менторов; «Курс N из M» и листание при нескольких курсах. Курсы читаются обязательно: окно и есть эти данные, отказ — отказ экрана; использование курса читается только для показанной карточки и декоративно, без него остаются название и модули. Остальные участия человека (учёба и потоки ментора) читаются декоративно и дают кнопки других окон. О чём промолчал сервис потоков, сказано строкой «данные не получены». Отзывы о курсе не показываются: направления «студент → автор» пока нет.',
  hint: 'Что написал этот человек',
  params: v.strictObject({
    userId: F.uuid('человека, чьё авторство показано'),
    page: WindowPageParam,
  }),
  reads: [
    ListCoursesUcDef,
    GetCourseUsageUcDef,
    ListStreamsUcDef,
    GetUserStudyUcDef,
  ],
  data: v.object({
    item: v.pipe(
      v.optional(AuthoredItemVo),
      v.description('Показанный курс; курсов нет — нет'),
    ),
    index: WindowIndexVo,
    courses: F.int('Курсов автора'),
    otherAchievements: OtherAchievementsVo,
    silentKinds: SilentKindsVo,
  }),
  actions: {
    prev: {
      label: '◀️ Пред.',
      description: 'Предыдущий курс того же автора.',
      hint: 'Вернуться к предыдущему курсу',
      to: (): readonly AnyScreenDef[] => [ProfileAuthoringScreenDef],
    },
    next: {
      label: 'След. ▶️',
      description: 'Следующий курс того же автора.',
      hint: 'Показать следующий курс',
      to: (): readonly AnyScreenDef[] => [ProfileAuthoringScreenDef],
    },
    study: {
      label: '🎓 Студенчество',
      description:
        'Карточка студента того же человека (вход по человеку); видно, если он учился.',
      hint: 'Где и как человек учился',
      to: (): readonly AnyScreenDef[] => [StudentCardScreenDef],
    },
    mentoring: {
      label: '🧭 Менторство',
      description:
        'Окно «Менторство» того же человека; видно, если он вёл потоки.',
      hint: 'Какие потоки вёл человек',
      to: (): readonly AnyScreenDef[] => [ProfileMentoringScreenDef],
    },
  },
  examples: {
    course: {
      label: 'Первый курс из нескольких',
      description:
        'Курс с использованием; всего два курса — листать можно вперёд.',
      params: { userId: MARINA, page: 0 },
      data: {
        item: {
          title: 'Основы JavaScript',
          modules: 3,
          usage: { steps: 142, streams: 5, schools: 2, mentors: 3 },
        },
        index: 0,
        courses: 2,
      },
    },
    single: {
      label: 'Единственный курс',
      description: 'Один курс: номера и листания нет.',
      params: { userId: MARINA, page: 0 },
      data: {
        item: {
          title: 'TypeScript с нуля',
          modules: 1,
          usage: { steps: 24, streams: 1, schools: 1, mentors: 1 },
        },
        index: 0,
        courses: 1,
      },
    },
    noUsage: {
      label: 'Использование не прочиталось',
      description: 'Чтение использования отказало: остались название и модули.',
      params: { userId: MARINA, page: 1 },
      data: {
        item: { title: 'Python для всех', modules: 4 },
        index: 1,
        courses: 2,
      },
    },
    streamsSilent: {
      label: 'Сервис потоков молчит',
      description:
        'Использование курса и остальные окна неизвестны: строки «данные не получены», кнопок других окон нет.',
      params: { userId: MARINA, page: 0 },
      data: {
        item: { title: 'Python для всех', modules: 4, usageSilent: true },
        silentKinds: ['student', 'mentor'],
        index: 0,
        courses: 1,
      },
    },
  },
});
