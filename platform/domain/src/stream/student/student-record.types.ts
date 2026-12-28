import { F, type Timestamp } from 'dmg-core';
import * as v from 'valibot';
import type { StreamPolisNow } from '../stream-polis.types';
import { StudentState } from './student.state';

/** Период участия в школе: точные моменты. Как пришёл и ушёл, знает polis. */
export const RecordStayVo = v.pipe(
  v.object({
    periodId: F.uuid('периода участия в polis'),
    from: F.timestamp('начала участия в потоке'),
    goneAt: v.optional(F.timestamp('ухода; нет — участвует')),
    idleDays: v.optional(F.int('Дней без занятий на момент ухода')),
  }),
  v.description('Период участия: точные моменты и id в polis'),
);

/**
 * Школьная половина записи студента — то, что лежит в файле школы. Участия и
 * исхода здесь нет: их хранит polis, а `StudentRecord` собирает из двух
 * половин состояние агрегата.
 */
export const StudentRecordState = v.object({
  ...v.omit(StudentState, ['status', 'outcomeBy', 'stays']).entries,
  request: v.optional(
    F.picklist(['requested', 'declined'], 'заявки: ждёт решения или отклонена'),
  ),
  awaitsLaunch: v.optional(F.boolean('зачислен и ждёт запуска потока')),
  stays: v.pipe(
    v.array(RecordStayVo),
    v.description('Периоды участия от старых к новым'),
  ),
});
export type StudentRecordState = v.InferOutput<typeof StudentRecordState>;
export type RecordStay = v.InferOutput<typeof RecordStayVo>;

/**
 * Отметка записи: какая она в хранилище школы прямо сейчас. polis для неё не
 * нужен, поэтому прочесть её можно последней, перед самой записью.
 */
export type StudentMark = {
  readonly uuid: string;
  readonly streamId: string;
  /** Чья запись: второе нажатие того же человека узнаётся по нему. */
  readonly userId: string;
  readonly version: number;
  /** Последний вызов polis по начатому действию; нет — ничего не начато. */
  readonly calledAt?: Timestamp;
};

/** Участник потока, как его отдаёт polis. */
export type StreamParticipant = StreamPolisNow['participants'][number];

/**
 * Прочитанная запись или то, что с ней не так:
 * - `no_period` — у школы есть период, которого нет в polis: запись не собрать;
 * - `foreign_outcome` — итог в polis не словами школы: исходом не считается.
 */
export type StudentRecordRead =
  | { readonly state: StudentState; readonly problem?: 'foreign_outcome' }
  | { readonly state?: undefined; readonly problem: 'no_period' };
