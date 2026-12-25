import {
  ActivateStreamUcDef,
  GetStreamMembersUcDef,
  GetStreamUcDef,
  STREAM_TASK_KINDS,
  StreamErrors,
} from '@o-scl/domain/stream/contract';
import { F } from 'dmg-core';
import { type AnyScreenDef, PlugDef } from 'dmg-ui';
import * as v from 'valibot';
import { TaskKindSocketDef } from '../../tasks/shared/task-kind.socket';
import { StreamTitle } from '../shared/inactivity-data';
import { STREAM_ACTIVATE_CONFIRM } from '../shared/stream-launch-data';
import { StreamCardScreenDef } from './stream-card.screen';

/** Что будет после запуска и где перенести дату — общий хвост сведений. */
const LAUNCH_ADVICE =
  'Запустишь — набор закроется, каждый получит первый шаг и сообщение, что поток начался. Если старт сдвигается, поменяй дату на карточке потока.';

/**
 * Вклад потоков в «Мои задачи» (место «вид задачи», ключ — вид задачи ментора
 * «пора запустить»): наступил день старта, а поток ещё в наборе. Читает поток
 * (`getStream` — право запуска и признак «пора», D-72) и состав
 * (`getStreamMembers` — сколько записано). Заголовок — «сегодня старт» или
 * «старт был …»; сведения — что будет после запуска и где перенести дату
 * (записанных нет — сказано это); факты — старт и число записанных (состав
 * не прочитался — без числа); «Новая задача» — «сегодня старт» или «старт
 * был …»; «⏳ Ждёт»
 * — со дня старта, «о ком» нет. «🚀 Запустить» — запуск с подтверждением
 * карточки потока; поток уже запущен другим — заметка отказа. «📋 К потоку» —
 * карточка потока (студенты, правка даты).
 */
export const StartDueTaskPlugDef = PlugDef.define({
  name: 'startDueTask',
  label: 'Пора запустить поток',
  description:
    'Задача «Моих задач»: наступил день старта, а поток ещё в наборе — ментору запустить его прямо из задачи или перейти к карточке потока, чтобы перенести дату.',
  socket: TaskKindSocketDef,
  key: STREAM_TASK_KINDS.startDue,
  reads: [GetStreamUcDef, GetStreamMembersUcDef],
  data: v.object({
    streamId: F.uuid('потока — адрес запуска и карточки'),
    streamTitle: StreamTitle,
    startDue: v.pipe(
      v.picklist(['today', 'past']),
      v.description(
        'День старта сегодня или уже прошёл: заголовок «сегодня старт» или «старт был …»',
      ),
    ),
    startDay: v.pipe(
      v.string(),
      v.description('День старта по зоне школы: «1 сент.»'),
    ),
    startTime: v.pipe(
      v.string(),
      v.description('Время старта по зоне школы без подписи зоны: «19:00»'),
    ),
    startAt: v.pipe(
      v.string(),
      v.description(
        'Дата и время старта по зоне школы с подписью зоны: «01.09.2026 в 19:00 (UTC+5)»',
      ),
    ),
    enrolled: v.optional(
      v.pipe(
        v.number(),
        v.integer(),
        v.minValue(0),
        v.description(
          'Сколько записано сейчас: зачисленные, без ушедших; состав не прочитался — поля нет, строки «👥 Записано» нет',
        ),
      ),
    ),
    anyEnrolled: F.boolean(
      'Записанные есть (или состав не прочитался): первая фраза сведений — «Студенты записаны и ждут начала» или «Записанных пока нет»',
    ),
    launchedTail: v.pipe(
      v.string(),
      v.description(
        'Хвост заметки итога «Запустить»: записанные есть (или состав не прочитался) — « — студенты получили первый шаг и сообщение», нет — пусто',
      ),
    ),
  }),
  texts: {
    title: {
      by: 'startDue',
      cases: {
        today: '🚀 Сегодня старт потока «{streamTitle}» — поток ещё не запущен',
        past: '🚀 Старт потока «{streamTitle}» был {startDay} в {startTime} — поток ещё не запущен',
      },
    },
    lines: [
      {
        when: 'anyEnrolled',
        text: `Студенты записаны и ждут начала. ${LAUNCH_ADVICE}`,
        else: `Записанных пока нет — можно запустить поток или перенести дату. ${LAUNCH_ADVICE}`,
      },
    ],
    facts: [
      '📅 Старт: {startAt}',
      { when: 'enrolled', text: '👥 Записано: {enrolled}' },
    ],
    // Без точки в конце: её ставит «Новая задача».
    notice: {
      by: 'startDue',
      cases: {
        today:
          'сегодня старт потока «{streamTitle}» в {startTime} — поток ещё не запущен',
        past: 'старт потока «{streamTitle}» был {startDay} в {startTime} — поток ещё не запущен',
      },
    },
  },
  variants: {
    activate: {
      label: '🚀 Запустить',
      description:
        'Запускает поток так же, как карточка потока, с её подтверждением: набор закрывается, студенты получают первый шаг и сообщение о старте; на месте карточки — следующая задача с заметкой итога. Поток уже запущен — заметка отказа.',
      hint: 'Начать обучение: поток перейдёт из набора в идущие',
      effect:
        'набор закроется, студенты получат первый шаг и сообщение о старте; вернуть поток в набор нельзя',
      uc: ActivateStreamUcDef,
      confirm: STREAM_ACTIVATE_CONFIRM,
      done: '🚀 Поток «{streamTitle}» запущен{launchedTail}.',
      catches: [
        {
          error: StreamErrors.NOT_ENROLLING,
          note: StreamErrors.NOT_ENROLLING.label,
        },
      ],
    },
    toStream: {
      label: '📋 К потоку',
      description:
        'Открывает карточку потока (сторис `viewStream`): студенты, запуск и правка даты старта.',
      hint: 'Открыть карточку потока',
      effect: 'карточка потока: студенты, правка даты',
      // Переход в свой модуль — на экран `start` сторис `viewStream`.
      to: (): readonly AnyScreenDef[] => [StreamCardScreenDef],
    },
  },
});
