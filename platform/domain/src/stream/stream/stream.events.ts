import { EventDef, F } from 'dmg-core';
import * as v from 'valibot';
import { cancelledFields } from '../shared/cancelled-fields';
import { STREAM_BEGUN_ACTIONS } from './stream.state';

/**
 * События потока. `completed` и `topicRemoved` — поводы для внешних эффектов
 * переименование темы и её удаление. Срок и день в них не переносятся:
 * и то и другое читается из состояния потока. `launched` и
 * `startRescheduled` — поводы сообщения студентам о старте и сверки задачи
 * «пора запустить».
 */
export const StreamEvents = EventDef.define('stream.stream', {
  created: {
    label: 'Поток создан',
    description:
      'Поток создан сразу в наборе: создание и открытие набора — один факт.',
    payload: v.object({
      streamId: F.uuid('потока'),
      moduleId: F.uuid('модуля потока'),
    }),
  },
  contentSynced: {
    label: 'Контент потока обновлён',
    description:
      'Снимок контента потока заменён текущей версией модуля (F-80); студенческих событий нет.',
    payload: v.object({
      streamId: F.uuid('потока'),
      moduleId: F.uuid('модуля потока'),
      stepsBefore: F.int('число шагов в прежнем снимке'),
      stepsAfter: F.int('число шагов в новом снимке'),
    }),
  },
  topicAttached: {
    label: 'Тема потока создана',
    description:
      'У потока появилась тема в группе студентов: повод приветствия в теме — старт и место берутся из состояния потока.',
    payload: v.object({
      streamId: F.uuid('потока'),
    }),
  },
  launched: {
    label: 'Поток запущен',
    description:
      'Поток перешёл из набора в идущие — один раз на поток: повод сообщить студентам о старте и закрыть ментору задачу «пора запустить».',
    payload: v.object({
      streamId: F.uuid('потока'),
    }),
  },
  startRescheduled: {
    label: 'Дата старта перенесена',
    description:
      'В наборе сменилась дата или время старта потока (новое значение не равно прежнему): повод сверить задачу «пора запустить» по новому старту.',
    payload: v.object({
      streamId: F.uuid('потока'),
    }),
  },
  completed: {
    label: 'Поток завершён',
    description:
      'Поток завершён: у каждого студента есть исход. Срок удаления темы и день в событии не переносятся — их читают из состояния потока.',
    payload: v.object({
      streamId: F.uuid('потока'),
    }),
  },
  actionCancelled: {
    label: 'Действие с потоком не состоялось',
    description:
      'polis сначала не ответил, а потом отказал: поток прежний, новый поток не появился. Повод сообщить нажавшему; отказ в ответ на само нажатие события не шлёт.',
    payload: v.object({
      ...cancelledFields,
      action: F.picklist(STREAM_BEGUN_ACTIONS, 'действия с потоком'),
    }),
  },
  topicRemovalAnnounced: {
    label: 'Скорое удаление темы объявлено',
    description:
      'До удаления темы потока осталось не больше двух суток: повод напомнить выпускникам без другого основания выбрать «Что дальше?». Раз на поток; день удаления читается из состояния.',
    payload: v.object({
      streamId: F.uuid('потока'),
    }),
  },
  topicRemoved: {
    label: 'Тема потока удалена',
    description:
      'Тему потока удалил бот по сроку: основания выпускников потока пересматриваются заново.',
    payload: v.object({
      streamId: F.uuid('потока'),
    }),
  },
});
