import { OpenTasksUcDef } from '@o-scl/domain/task/contract';
import { JobDef } from 'dmg-core';
import { StreamArDef } from '../stream.ar';
import { START_DUE_AT } from '../stream.types';

/**
 * День старта: раз в сутки в 04:00 UTC (09:00 по школе в UTC+5; расписание
 * — в UTC, D-90; час — `START_DUE_AT`, его же берёт правило
 * `StreamAr.isStartDue`) находит потоки в наборе, которым пора, и открывает
 * ментору дело «пора запустить» громко (`openTasks` без `quiet`). Появление
 * дела — наступление времени, а не событие потока: громко открывает задание
 * владельца (уточнение D-OS-19). Повторов нет: открытое дело `openTasks`
 * только обновляет, без события. Job только проводит.
 */
export const NoticeStreamStartsJobDef = JobDef.define({
  name: 'noticeStreamStarts',
  label: 'Сказать ментору о дне старта',
  description:
    'Раз в сутки в 09:00 по школе находит потоки в наборе, у которых наступил день старта, и открывает ментору потока дело «пора запустить» с сообщением «Новое дело»; уже открытое дело второго сообщения не даёт.',
  schedule: { kind: 'dailyAt', ...START_DUE_AT },
  scans: [StreamArDef],
  calls: [OpenTasksUcDef],
  emits: [],
});
