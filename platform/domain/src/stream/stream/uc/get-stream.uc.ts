import { allowAll, F, type OutputOf, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StreamArDef, StreamInPolis } from '../stream.ar';
import { StreamErrors } from '../stream.errors';

/**
 * Поток для показа: чтение открыто всем (`allowAll`). Флаги `can*` — право
 * вызывающего И допустимость перехода или правки: UI решает по ним, а не по
 * `status` (D-72). Старт — одно поле `startDate` (момент): экраны показывают
 * его в зоне места, приветствие в теме — в зоне школы из сборки кода.
 * `topicRemovalDay` — день удаления живой темы для уведомлений о завершении.
 * `startDue` — «пора запустить» по правилу потока (`StreamAr.startDue`).
 * `completionBlockers` — кто мешает завершить (`StreamMembersDqs.blockers`):
 * только праву управления идущим потоком (`canComplete`) — гостю, студенту и
 * без права поля нет.
 */
export const GetStreamUcDef = UseCaseDef.define({
  name: 'getStream',
  label: 'Поток',
  description:
    'Поток по идентификатору с признаками права правки, управления и допустимых переходов.',
  type: 'query',
  aggregate: StreamArDef,
  callers: ['user', 'guest', 'system'],
  visible: true,
  policy: allowAll,
  input: v.object({ streamId: F.uuid('потока') }),
  output: v.object({
    ...StreamInPolis.entries,
    topicRemovalDay: v.optional(
      v.pipe(
        v.string(),
        v.description(
          'День удаления темы потока в зоне школы: ГГГГ-ММ-ДД; живой темы или срока нет — поля нет',
        ),
      ),
    ),
    canManage: F.boolean('Вызывающий управляет потоком'),
    canActivate: F.boolean('Управляет потоком и его можно запустить'),
    canComplete: F.boolean('Управляет потоком и его можно завершить'),
    canDecideRequests: F.boolean(
      'Вызывающий — ментор потока: вправе решать по заявкам в идущий поток',
    ),
    canReinstate: F.boolean(
      'Вызывающий — ментор потока и поток идёт: можно вернуть выбывшего студента',
    ),
    canArchive: F.boolean('Управляет потоком и его можно отправить в архив'),
    canEditDescription: F.boolean(
      'Вправе править тексты потока: право правки и поток не в архиве',
    ),
    canEditEnrollment: F.boolean(
      'Вправе править кодовое слово: право правки и поток в наборе или идёт; дату старта — только в наборе',
    ),
    isEnrolling: F.boolean('Поток в наборе: студент может записаться'),
    startDue: v.optional(
      v.pipe(
        v.picklist(['today', 'past']),
        v.description(
          'Поток в наборе и пора запустить (с 09:00 по школе в день старта): today — день старта сегодня, past — прошёл; не пора — поля нет',
        ),
      ),
    ),
    acceptsEntry: F.boolean('Набор или поток идёт — вход по записи или заявке'),
    completionBlockers: v.optional(
      v.pipe(
        v.object({
          withoutOutcome: v.pipe(
            v.array(F.uuid('студента без итога')),
            v.description(
              'Студенты без итога — учатся, зачислены или на паузе, давние первыми',
            ),
          ),
          requests: v.pipe(
            v.number(),
            v.integer(),
            v.minValue(0),
            v.description('Ждущих решения заявок в поток'),
          ),
        }),
        v.description(
          'Кто мешает завершить поток: есть только при canComplete (право управления и поток идёт); пусто и 0 — завершать можно',
        ),
      ),
    ),
  }),
  errors: [StreamErrors.NOT_FOUND],
});

/** Поток с правом управления. */
export type StreamWithRights = OutputOf<typeof GetStreamUcDef>;
