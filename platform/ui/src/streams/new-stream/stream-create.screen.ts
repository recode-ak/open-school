import { GetModuleUcDef } from '@o-scl/domain/course/contract';
import {
  CreateStreamUcDef,
  GetNextStreamNumberUcDef,
  StreamErrors,
} from '@o-scl/domain/stream/contract';
import { CoreErrors, F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { MentorStreamsScreenDef } from '../../mentoring/my-streams/mentor-streams.screen';
import { START_INPUT } from '../shared/stream-start';
import { StreamCardScreenDef } from '../view-stream/stream-card.screen';
import { StreamModulePickScreenDef } from './stream-module-pick.screen';

const MODULE = 'e1a2b3c4-7777-4a5b-8c6d-7e8f90a1b207';

/**
 * Форма нового потока по выбранному модулю: название (по умолчанию —
 * «{название модуля} - {номер}», номер отдаёт `getNextStreamNumber`), дата и
 * время старта, место и кодовое слово. Остальные шесть полей — описание,
 * цель, результат, правила, аудитория и «Дополнительно» — берёт из модуля код
 * экрана, без вопроса человеку. Дату и время человек вводит по зоне места,
 * в `createStream` уходит момент UTC. Отказ «старт в прошлом» ложится на поле
 * старта, «название занято» — на поле названия. Ответ потерян — отказ на форме,
 * введённое цело: создан ли поток, экран не знает, и текст шлёт в «Мои потоки».
 *
 * @see ./new-stream.story.ts
 */
export const StreamCreateScreenDef = ScreenDef.define({
  name: 'streamCreate',
  label: '📝 Новый поток',
  description:
    'Форма нового потока по модулю: название, дата и время старта, место и кодовое слово; остальное поток берёт из модуля.',
  hint: 'Название, старт, место и кодовое слово — остальное из модуля',
  params: v.strictObject({ moduleId: F.uuid('модуля потока') }),
  reads: [GetModuleUcDef, GetNextStreamNumberUcDef],
  data: v.object({
    moduleTitle: v.pipe(v.string(), v.description('Название модуля потока')),
    nextNumber: v.pipe(
      v.number(),
      v.integer(),
      v.description('Номер, который школа выдаст следующему потоку'),
    ),
    description: v.pipe(
      v.string(),
      v.description('Описание модуля — описание потока'),
    ),
    goal: v.optional(v.pipe(v.string(), v.description('Цель модуля'))),
    result: v.optional(v.pipe(v.string(), v.description('Результат модуля'))),
    rules: v.optional(v.pipe(v.string(), v.description('Правила модуля'))),
    targetAudience: v.optional(
      v.pipe(v.string(), v.description('Аудитория модуля')),
    ),
    additional: v.optional(
      v.pipe(v.string(), v.description('Дополнительная информация модуля')),
    ),
  }),
  actions: {
    create: {
      label: '📝 Создать поток',
      description:
        'Создаёт поток в наборе по модулю; название по умолчанию — «модуль - номер», поля модуля переносятся без вопроса.',
      hint: 'Название, старт, место и кодовое слово — остальное возьму из модуля',
      uc: CreateStreamUcDef,
      to: (): readonly AnyScreenDef[] => [StreamCardScreenDef],
      fields: [
        'title',
        { name: 'startDate', schema: START_INPUT },
        'venue',
        'enrollmentKey',
      ],
    },
    otherModule: {
      label: '⬅️ Другой модуль',
      description: 'Возврат к выбору модуля; введённое пропадает.',
      hint: 'Выбрать другой модуль — введённое пропадёт',
      to: (): readonly AnyScreenDef[] => [StreamModulePickScreenDef],
    },
    myStreams: {
      label: '📋 Мои потоки',
      description: 'Список потоков ментора.',
      hint: 'Вернуться к списку своих потоков',
      to: (): readonly AnyScreenDef[] => [MentorStreamsScreenDef],
    },
  },
  primary: 'create',
  catches: [
    { error: StreamErrors.START_IN_PAST, field: 'startDate' },
    { error: StreamErrors.TITLE_TAKEN, field: 'title' },
    { error: CoreErrors.SERVICE_UNAVAILABLE, form: true },
    { error: CoreErrors.SERVER_INTERNAL, form: true },
  ],
  examples: {
    full: {
      label: 'Модуль с описанием',
      description: 'Модуль заполнен целиком: поля переносятся в поток.',
      params: { moduleId: MODULE },
      data: {
        moduleTitle: 'Fullstack JavaScript',
        nextNumber: 10,
        description: 'От синтаксиса до первого проекта в команде.',
        goal: 'Научиться делать веб-приложения целиком.',
        result: 'Готовый проект в портфолио.',
        rules: 'Два занятия в неделю, домашние задания обязательны.',
        targetAudience: 'Начинающие разработчики.',
        additional: 'Нужен свой ноутбук.',
      },
    },
    bare: {
      label: 'Модуль без дополнительных полей',
      description: 'Заполнены только название и описание модуля.',
      params: { moduleId: MODULE },
      data: {
        moduleTitle: 'Fullstack JavaScript',
        nextNumber: 10,
        description: 'От синтаксиса до первого проекта в команде.',
      },
    },
  },
});
