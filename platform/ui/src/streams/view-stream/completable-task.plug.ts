import { ProjectErrors } from '@o-scl/domain/projects/contract';
import {
  CompleteStreamUcDef,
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
import {
  STREAM_COMPLETE_CONFIRM,
  STREAM_INSIDE_OPEN,
} from '../shared/stream-complete-data';
import { StreamCardScreenDef } from './stream-card.screen';

/**
 * Вклад потоков в «На мне» (место «вид задачи», ключ — вид задачи ментора
 * «можно завершить»): поток идёт, никто больше не учится и заявок без
 * решения нет. Читает поток (`getStream` — право завершить и «кто мешает»,
 * D-72) и состав (`getStreamMembers` — сколько студентов было). Сведения —
 * что будет после завершения; факт — число студентов (состав не прочитался —
 * без числа); строки «⏳ Ждёт» нет — решение A (spec SC-5 шаг 2), «о ком»
 * нет. «✅ Завершить» — завершение с подтверждением карточки потока; мешают
 * снова, держат открытые дела или поток уже завершён — заметка отказа. «📋 К потоку» — карточка потока.
 */
export const CompletableTaskPlugDef = PlugDef.define({
  name: 'completableTask',
  label: 'Поток можно завершить',
  description:
    'Задача «На мне»: в идущем потоке никто больше не учится и заявок без решения нет — ментору завершить поток прямо из задачи или перейти к карточке потока.',
  socket: TaskKindSocketDef,
  key: STREAM_TASK_KINDS.completable,
  reads: [GetStreamUcDef, GetStreamMembersUcDef],
  data: v.object({
    streamId: F.uuid('потока — адрес завершения и карточки'),
    streamTitle: StreamTitle,
    students: v.optional(
      v.pipe(
        v.number(),
        v.integer(),
        v.minValue(0),
        v.description(
          'Сколько студентов было в потоке: записи без заявок, ушедшие — тоже; состав не прочитался — поля нет, строки «👥 Студентов» нет',
        ),
      ),
    ),
  }),
  texts: {
    title: '🏁 Поток «{streamTitle}» можно завершить',
    lines: [
      'Никто больше не учится, заявок без решения нет. Завершишь — поток закроется.',
    ],
    facts: [{ when: 'students', text: '👥 Студентов: {students}' }],
    // Без точки в конце: её ставит «Новая задача».
    notice:
      'поток «{streamTitle}» можно завершить — никто больше не учится, заявок без решения нет',
  },
  variants: {
    complete: {
      label: '✅ Завершить',
      description:
        'Завершает поток так же, как карточка потока, с её подтверждением: поток закрывается; на месте карточки — следующая задача с заметкой итога. Пока висела задача, вернули студента или подали заявку, ещё открыты отзывы или другие дела, или поток уже завершён — заметка отказа.',
      hint: 'Закрыть обучение в потоке',
      effect: 'поток закроется; перезапустить его нельзя',
      uc: CompleteStreamUcDef,
      confirm: STREAM_COMPLETE_CONFIRM,
      done: '🏁 Поток «{streamTitle}» завершён.',
      catches: [
        {
          error: StreamErrors.STUDENTS_IN_PROGRESS,
          note: StreamErrors.STUDENTS_IN_PROGRESS.label,
        },
        {
          error: StreamErrors.REVIEWS_OPEN,
          note: StreamErrors.REVIEWS_OPEN.label,
        },
        {
          error: ProjectErrors.INSIDE_OPEN,
          note: STREAM_INSIDE_OPEN,
        },
        {
          error: StreamErrors.NOT_ACTIVE,
          note: StreamErrors.NOT_ACTIVE.label,
        },
      ],
    },
    toStream: {
      label: '📋 К потоку',
      description:
        'Открывает карточку потока (сторис `viewStream`): студенты, заявки и завершение.',
      hint: 'Открыть карточку потока',
      effect: 'карточка потока',
      // Переход в свой модуль — на экран `start` сторис `viewStream`.
      to: (): readonly AnyScreenDef[] => [StreamCardScreenDef],
    },
  },
});
