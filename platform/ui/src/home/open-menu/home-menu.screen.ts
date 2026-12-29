import { ListOwnStudentsUcDef } from '@o-scl/domain/stream/contract';
import { ListMyTasksUcDef } from '@o-scl/domain/task/contract';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { CourseCardScreenDef } from '../../courses/browse-courses/course-card.screen';
import { StudyHubScreenDef } from '../../learning/my-study/study-hub.screen';
import { MentorStreamsScreenDef } from '../../mentoring/my-streams/mentor-streams.screen';
import { ProfileScreenDef } from '../../profile/view-profile/profile.screen';
import { SchoolHubScreenDef } from '../../school/explore-school/school-hub.screen';
import { MyTasksScreenDef } from '../../tasks/view-my-tasks/my-tasks.screen';

/**
 * Главное меню: приветствие по имени и двери в разделы. «Школа», «Курсы» и
 * «Профиль» — всем; «Моя учёба» — тем, у кого есть записи студента (данные
 * экрана); «На мне» — тому, чьего решения ждут задачи (данные экрана,
 * `listMyTasks`), а не прочитались они — без числа; «Менторинг» — ментору школы и модератору (по субъекту). Показ — не
 * защита: права проверяет UC раздела. Имя временное — приветствие без имени
 * и просьба вписать его в профиле.
 */
export const HomeMenuScreenDef = ScreenDef.define({
  name: 'homeMenu',
  label: 'Главное меню',
  description:
    'Приветствие и разделы школы: «Школа», «Курсы» и «Профиль» видны всем, «Моя учёба» — студенту, «На мне» с числом задач — тому, чьего решения ждут задачи, «Менторинг» — ментору школы и модератору; имя временное — просьба вписать его в профиле.',
  hint: 'Выбери раздел',
  params: v.strictObject({}),
  reads: [ListOwnStudentsUcDef, ListMyTasksUcDef],
  data: v.object({
    name: v.pipe(
      v.string(),
      v.description('Имя человека для приветствия; пусто — без имени'),
    ),
    hasStudy: v.pipe(
      v.boolean(),
      v.description('Есть ли у человека записи студента'),
    ),
    nameMissing: v.pipe(
      v.boolean(),
      v.description('Имя временное: человек его ещё не указал'),
    ),
    hasTasks: v.pipe(
      v.boolean(),
      v.description(
        'Ждут ли человека задачи; сервис с ними молчит — тоже true: есть ли они, неизвестно',
      ),
    ),
    tasksCount: v.pipe(
      v.optional(v.pipe(v.number(), v.integer(), v.minValue(1))),
      v.description(
        'Сколько задач ждёт человека; нет или неизвестно — поля нет',
      ),
    ),
  }),
  actions: {
    school: {
      label: '🏫 Школа',
      description: 'Визитная карточка школы: кто мы, где учим, отзывы.',
      to: (): readonly AnyScreenDef[] => [SchoolHubScreenDef],
    },
    courses: {
      label: '📖 Курсы',
      description: 'Каталог курсов школы.',
      to: (): readonly AnyScreenDef[] => [CourseCardScreenDef],
    },
    study: {
      label: '🎓 Моя учёба',
      description: 'Учёба студента; кнопка видна, когда есть записи студента.',
      to: (): readonly AnyScreenDef[] => [StudyHubScreenDef],
    },
    tasks: {
      label: '📋 На мне',
      description:
        'Задачи, которые ждут меня; кнопка с числом задач видна, когда они есть; сервис с ними молчит — без числа.',
      hint: 'Задачи, которые ждут тебя',
      to: (): readonly AnyScreenDef[] => [MyTasksScreenDef],
    },
    mentoring: {
      label: '🛠️ Менторинг',
      description: 'Потоки ментора; кнопка видна ментору школы и модератору.',
      to: (): readonly AnyScreenDef[] => [MentorStreamsScreenDef],
    },
    profile: {
      label: '👤 Профиль',
      description: 'Свой профиль: имя, достижения, потоки, настройки.',
      hint: 'Твоё имя, достижения и настройки — так тебя видят другие',
      to: (): readonly AnyScreenDef[] => [ProfileScreenDef],
    },
  },
  examples: {
    guest: {
      label: 'Гость',
      description: 'Записей студента нет: «Школа» и «Курсы».',
      params: {},
      data: {
        name: 'Алия',
        hasStudy: false,
        hasTasks: false,
        nameMissing: false,
      },
    },
    student: {
      label: 'Студент',
      description: 'Есть записи студента: добавляется «Моя учёба».',
      params: {},
      data: {
        name: 'Алия',
        hasStudy: true,
        hasTasks: false,
        nameMissing: false,
      },
    },
    organizer: {
      label: 'Организатор с задачами',
      description:
        'Решения ждут три задачи: «📋 На мне (3)» после разделов учёбы.',
      params: {},
      data: {
        name: 'Бахыт',
        hasStudy: false,
        hasTasks: true,
        nameMissing: false,
        tasksCount: 3,
      },
    },
    tasksUnknown: {
      label: 'Задачи не прочитались',
      description:
        'Сервис с задачами молчит: «📋 На мне» остаётся, но без числа.',
      params: {},
      data: {
        name: 'Бахыт',
        hasStudy: false,
        hasTasks: true,
        nameMissing: false,
      },
    },
    anonymous: {
      label: 'Субъекта нет',
      description: 'Человека нет — приветствие без имени, состав гостя.',
      params: {},
      data: { name: '', hasStudy: false, hasTasks: false, nameMissing: false },
    },
    nameMissing: {
      label: 'Имя не указано',
      description:
        'Имя временное — приветствие без имени и просьба вписать его в «Профиле».',
      params: {},
      data: { name: '', hasStudy: false, hasTasks: false, nameMissing: true },
    },
  },
});
