import {
  GetCourseUcDef,
  GetModuleUcDef,
  ListCoursesUcDef,
} from '@o-scl/domain/course/contract';
import {
  CreateCourseWishUcDef,
  ListUserWishesUcDef,
  WishErrors,
} from '@o-scl/domain/wish/contract';
import { CoreErrors } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { NOT_NOW } from '../../not-now';
import { QuestionnaireScreenDef } from '../../questionnaire/fill-questionnaire/questionnaire.screen';
import {
  BrowseItemId,
  ItemPosition,
  ModuleRow,
  NeighborIds,
  StageNumber,
  StageRow,
} from '../shared/browse-data';
import { CourseWishScreenDef } from '../wish-course/course-wish.screen';
import { ModuleCardScreenDef } from './module-card.screen';
import { StageCardScreenDef } from './stage-card.screen';

const FULLSTACK = '5a1c9f2e-8b47-4c61-9d30-7e2b4a6c1f01';
const ALGORITHMS = '5a1c9f2e-8b47-4c61-9d30-7e2b4a6c1f02';
const JS_BASICS = '6b2d0a3f-9c58-4d72-8e41-b3c5d7f92a10';
const JS_ADVANCED = '6b2d0a3f-9c58-4d72-8e41-b3c5d7f92a11';

/** Курс каталога: id для адресов, название, позиция в списке, дети и желание. */
const CourseCard = v.object({
  courseId: BrowseItemId('Курс'),
  title: v.pipe(v.string(), v.description('Название курса')),
  position: v.optional(
    v.pipe(
      ItemPosition,
      v.description(
        'Позиция в опубликованном каталоге; нет — курс открыт по адресу вне списка',
      ),
    ),
  ),
  ...NeighborIds,
  stageTitle: v.optional(
    v.pipe(
      v.string(),
      v.description('Заголовок единственного этапа — для крошки'),
    ),
  ),
  stageRows: v.pipe(
    v.array(StageRow),
    v.description(
      'Этапы курса — строки карточки и кнопки перехода; пусто, если этапов меньше двух',
    ),
  ),
  moduleRows: v.pipe(
    v.array(ModuleRow),
    v.description(
      'Модули единственного этапа или всей программы — строки карточки и кнопки перехода; пусто, если показаны этапы',
    ),
  ),
  canWant: v.pipe(
    v.boolean(),
    v.description(
      'Активного желания нет — доступно «Хочу пройти курс», иначе — «Моё желание»',
    ),
  ),
});

/**
 * Карточка курса: этапы курса или модули программы, листание курсов и
 * желание пройти. Курса в каталоге нет — данных карточки нет.
 */
export const CourseCardScreenDef = ScreenDef.define({
  name: 'courseCard',
  label: 'Карточка курса',
  description:
    'Курс каталога: этапы курса или модули программы, листание курсов и желание пройти.',
  hint: 'Курсы школы: выбери курс и запишись на него',
  params: v.strictObject({
    courseId: v.optional(
      v.pipe(
        v.string(),
        v.uuid(),
        v.description('Курс; без него — первый опубликованный'),
      ),
    ),
  }),
  reads: [
    ListCoursesUcDef,
    GetCourseUcDef,
    GetModuleUcDef,
    ListUserWishesUcDef,
  ],
  data: v.object({
    course: v.optional(
      v.pipe(
        CourseCard,
        v.description('Курс каталога; нет — доступных курсов нет'),
      ),
    ),
  }),
  actions: {
    openStage: {
      label: 'Открыть этап',
      description: 'Открывает этап курса — карточку с модулями этапа.',
      hint: 'Выбери этап — внутри его модули',
      input: v.object({ stage: StageNumber }),
      row: { list: 'course.stageRows', key: 'stage', label: 'label' },
      to: (): readonly AnyScreenDef[] => [StageCardScreenDef],
    },
    openModule: {
      label: 'Открыть модуль',
      description: 'Открывает модуль программы курса без этапов.',
      hint: 'Выбери модуль — внутри проекты и уроки',
      input: v.object({ moduleId: BrowseItemId('Модуль') }),
      row: { list: 'course.moduleRows', key: 'moduleId', label: 'label' },
      to: (): readonly AnyScreenDef[] => [ModuleCardScreenDef],
    },
    prev: {
      label: '◀️ Пред. курс',
      description: 'Предыдущий курс каталога.',
      hint: 'Соседний курс каталога — экран остаётся тем же',
      to: (): readonly AnyScreenDef[] => [CourseCardScreenDef],
    },
    next: {
      label: 'След. курс ▶️',
      description: 'Следующий курс каталога.',
      hint: 'Соседний курс каталога — экран остаётся тем же',
      to: (): readonly AnyScreenDef[] => [CourseCardScreenDef],
    },
    want: {
      label: '🎓 Хочу пройти курс',
      description:
        'Записывает желание пройти курс; с анкетой открывает её приглашение, без — экран желания.',
      hint: 'Мы напишем, когда откроется набор',
      uc: CreateCourseWishUcDef,
      to: (): readonly AnyScreenDef[] => [
        QuestionnaireScreenDef,
        CourseWishScreenDef,
      ],
    },
    myWish: {
      label: '🎯 Моё желание',
      description:
        'Открывает экран активного желания: продолжение анкеты и отмена.',
      hint: 'Продолжить анкету или отменить желание — на экране желания',
      to: (): readonly AnyScreenDef[] => [CourseWishScreenDef],
    },
    mainMenu: {
      label: '↩️ Главное меню',
      description: 'Возврат в главное меню.',
      hint: 'Вернуться в главное меню и выбрать другой раздел',
    },
  },
  catches: [
    WishErrors.ALREADY_EXISTS,
    CoreErrors.SERVICE_UNAVAILABLE,
    CoreErrors.SERVER_INTERNAL,
  ],
  notes: {
    notNow: {
      label: NOT_NOW,
      description: 'polis не ответил: повтор доведёт до конца.',
    },
  },
  exits: {
    mainMenu: {
      label: 'В главное меню',
      description: 'Открываю главное меню.',
      note: false,
    },
  },
  examples: {
    empty: {
      label: 'Пустой каталог',
      description: 'Опубликованных курсов нет — доступно только меню.',
      params: {},
      data: {},
    },
    noStages: {
      label: 'Курс без этапов',
      description: 'Этапов нет — карточка показывает модули программы.',
      params: { courseId: FULLSTACK },
      data: {
        course: {
          courseId: FULLSTACK,
          title: 'Fullstack JavaScript',
          position: { index: 0, total: 2 },
          nextId: ALGORITHMS,
          stageRows: [],
          moduleRows: [
            {
              number: 1,
              title: 'JavaScript Основы',
              label: '1. JavaScript Основы',
              childCount: 2,
              moduleId: JS_BASICS,
            },
            {
              number: 2,
              title: 'Продвинутый JavaScript',
              label: '2. Продвинутый JavaScript',
              childCount: 1,
              moduleId: JS_ADVANCED,
            },
          ],
          canWant: true,
        },
      },
    },
    oneStage: {
      label: 'Курс с одним этапом',
      description:
        'Один этап — модули этапа и его заголовок в крошке, перехода на этап нет.',
      params: { courseId: FULLSTACK },
      data: {
        course: {
          courseId: FULLSTACK,
          title: 'Fullstack JavaScript',
          position: { index: 0, total: 2 },
          nextId: ALGORITHMS,
          stageTitle: 'Синтаксис',
          stageRows: [],
          moduleRows: [
            {
              number: 1,
              title: 'JavaScript Основы',
              label: '1. JavaScript Основы',
              childCount: 2,
              moduleId: JS_BASICS,
            },
            {
              number: 2,
              title: 'Продвинутый JavaScript',
              label: '2. Продвинутый JavaScript',
              childCount: 1,
              moduleId: JS_ADVANCED,
            },
          ],
          canWant: true,
        },
      },
    },
    stages: {
      label: 'Курс с этапами',
      description: 'Два этапа — карточка показывает этапы, желания нет.',
      params: { courseId: FULLSTACK },
      data: {
        course: {
          courseId: FULLSTACK,
          title: 'Fullstack JavaScript',
          position: { index: 0, total: 2 },
          nextId: ALGORITHMS,
          stageRows: [
            {
              number: 1,
              title: 'Синтаксис',
              label: '1. Синтаксис',
              childCount: 2,
              stage: 0,
            },
            {
              number: 2,
              title: 'Алгоритмика',
              label: '2. Алгоритмика',
              childCount: 1,
              stage: 1,
            },
          ],
          moduleRows: [],
          canWant: true,
        },
      },
    },
    withWish: {
      label: 'С активным желанием',
      description: 'Желание уже выражено — доступно «Моё желание».',
      params: { courseId: ALGORITHMS },
      data: {
        course: {
          courseId: ALGORITHMS,
          title: 'Алгоритмика',
          position: { index: 1, total: 2 },
          prevId: FULLSTACK,
          stageRows: [
            {
              number: 1,
              title: 'Сортировки',
              label: '1. Сортировки',
              childCount: 1,
              stage: 0,
            },
            {
              number: 2,
              title: 'Структуры данных',
              label: '2. Структуры данных',
              childCount: 1,
              stage: 1,
            },
          ],
          moduleRows: [],
          canWant: false,
        },
      },
    },
    outsideList: {
      label: 'Курс вне каталога',
      description:
        'Курс открыт по адресу и в опубликованном списке его нет — позиции и соседей нет.',
      params: { courseId: ALGORITHMS },
      data: {
        course: {
          courseId: ALGORITHMS,
          title: 'Алгоритмика',
          stageRows: [
            {
              number: 1,
              title: 'Сортировки',
              label: '1. Сортировки',
              childCount: 1,
              stage: 0,
            },
            {
              number: 2,
              title: 'Структуры данных',
              label: '2. Структуры данных',
              childCount: 1,
              stage: 1,
            },
          ],
          moduleRows: [],
          canWant: true,
        },
      },
    },
  },
});
