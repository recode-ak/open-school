import { GetCourseUcDef } from '@o-scl/domain/course/contract';
import {
  CancelWishUcDef,
  CreateCourseWishUcDef,
  GetOpenCourseQuestionnaireUcDef,
  ListUserWishesUcDef,
  WishErrors,
  WishEvents,
} from '@o-scl/domain/wish/contract';
import { CoreErrors } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { NOT_NOW } from '../../not-now';
import { QuestionnaireScreenDef } from '../../questionnaire/fill-questionnaire/questionnaire.screen';
import { WishScreenFields, WishTargetId } from '../shared/wish-data';

const COURSE_ID = '0b9d3a52-6f0e-4c1c-9d58-2f4f0e1a7a01';
const TITLE = 'JavaScript с нуля';

/**
 * Желание пройти курс: один экран на курс, состояние — из текущего желания
 * (нет, выражено, ждёт анкету, подтверждено); ждущему — сколько вопросов
 * анкеты осталось. Действие пишет, экран после него перечитывается.
 */
export const CourseWishScreenDef = ScreenDef.define({
  name: 'courseWish',
  label: 'Желание пройти курс',
  description:
    'Курс и состояние желания человека: хочу, продолжить анкету, отменить.',
  hint: 'Запишись на курс — напишем, когда откроется набор',
  params: v.strictObject({
    courseId: WishTargetId('Курс'),
  }),
  reads: [GetCourseUcDef, ListUserWishesUcDef, GetOpenCourseQuestionnaireUcDef],
  data: v.object({
    ...WishScreenFields,
    questionnaireId: v.optional(
      v.pipe(
        v.string(),
        v.uuid(),
        v.description('Открытая анкета желания; нет — продолжать нечего'),
      ),
    ),
    remaining: v.optional(
      v.pipe(
        v.number(),
        v.integer(),
        v.minValue(0),
        v.description(
          'Сколько вопросов анкеты без ответа; 0 — осталось нажать «Готово», нет — анкеты нет или она не прочитана',
        ),
      ),
    ),
  }),
  actions: {
    want: {
      label: '🎓 Хочу пройти курс',
      description:
        'Фиксирует желание пройти курс без активного желания; с анкетой открывает её приглашение.',
      hint: 'Мы напишем, когда откроется набор',
      uc: CreateCourseWishUcDef,
      to: (): readonly AnyScreenDef[] => [
        QuestionnaireScreenDef,
        CourseWishScreenDef,
      ],
    },
    questionnaire: {
      label: '▶️ Продолжить анкету',
      description:
        'Открывает текущий вопрос открытой анкеты курса; желание ждёт анкету.',
      hint: 'Заверши анкету — и желание будет записано',
      to: (): readonly AnyScreenDef[] => [QuestionnaireScreenDef],
    },
    cancel: {
      label: '🗑️ Отменить желание',
      description: 'Отменяет выраженное или подтверждённое желание.',
      hint: 'Передумал — желание можно снять',
      uc: CancelWishUcDef,
      confirm: {
        label: 'Отменить желание пройти курс?',
        description: 'Желание будет снято; позже его можно выразить заново.',
      },
    },
  },
  refresh: [
    {
      event: WishEvents.confirmed,
      params: { courseId: 'courseId' },
      subject: 'userId',
    },
  ],
  catches: [
    WishErrors.ALREADY_EXISTS,
    WishErrors.NOT_FOUND,
    CoreErrors.SERVICE_UNAVAILABLE,
    CoreErrors.SERVER_INTERNAL,
  ],
  notes: {
    notNow: {
      label: NOT_NOW,
      description: 'polis не ответил: повтор доведёт до конца.',
    },
  },
  examples: {
    none: {
      label: 'Желания нет',
      description: 'Активного желания нет — доступно «Хочу».',
      params: { courseId: COURSE_ID },
      data: {
        title: TITLE,
        wish: 'none',
        canWant: true,
        canResume: false,
        canCancel: false,
      },
    },
    expressed: {
      label: 'Желание выражено',
      description: 'Желание зафиксировано — доступна отмена.',
      params: { courseId: COURSE_ID },
      data: {
        title: TITLE,
        wish: 'expressed',
        canWant: false,
        canResume: false,
        canCancel: true,
      },
    },
    pending: {
      label: 'Ждёт анкету',
      description: 'Анкета ждёт ответов — доступно продолжение.',
      params: { courseId: COURSE_ID },
      data: {
        title: TITLE,
        wish: 'pending',
        canWant: false,
        canResume: true,
        canCancel: false,
        questionnaireId: '3f6c9a1e-5b24-4d7a-9c80-e1d2b3a4f5c6',
        remaining: 3,
      },
    },
    pendingReady: {
      label: 'Осталось «Готово»',
      description: 'Ответы на все вопросы есть, анкета не закончена.',
      params: { courseId: COURSE_ID },
      data: {
        title: TITLE,
        wish: 'pending',
        canWant: false,
        canResume: true,
        canCancel: false,
        questionnaireId: '3f6c9a1e-5b24-4d7a-9c80-e1d2b3a4f5c6',
        remaining: 0,
      },
    },
    confirmed: {
      label: 'Подтверждено анкетой',
      description: 'Анкета пройдена — доступна отмена.',
      params: { courseId: COURSE_ID },
      data: {
        title: TITLE,
        wish: 'confirmed',
        canWant: false,
        canResume: false,
        canCancel: true,
      },
    },
  },
});
