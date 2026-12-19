import { JobDef } from 'dmg-core';
import { GroupParticipantArDef } from '../group-participant.ar';
import { GroupParticipantEvents } from '../group-participant.events';

/**
 * Задержка заявки в группу: раз в сутки находит ждущие заявки старше порога и
 * один раз на заявку публикует `joinRequestLingered`. Решает «пора» агрегат
 * (`noticeLinger`); Job только проводит.
 */
export const NoticeLingeringRequestsJobDef = JobDef.define({
  name: 'noticeLingeringRequests',
  label: 'Сказать о долгой заявке в группу',
  description:
    'Раз в сутки находит заявки в группу студентов, которые ждут решения дольше 3 дней, и один раз на заявку публикует событие: подавшему — «ещё ждёт». Организаторам о заявке напоминает утренняя сводка «Моих задач».',
  // 04:00 UTC — 09:00 по школе (UTC+5): сообщения приходят днём, не в ночное
  // окно (D-90, расписание Job — в UTC).
  schedule: { kind: 'dailyAt', hour: 4, minute: 0 },
  scans: [GroupParticipantArDef],
  emits: [GroupParticipantEvents.joinRequestLingered],
});
