import { OpenTasksUcDef } from '@o-scl/domain/task/contract';
import { EventReactionDef } from 'dmg-core';
import { StudentEvents } from '../../student/student.events';
import { StreamEvents } from '../stream.events';

/**
 * Последний мешавший решён — у последнего студента итог, он ушёл, отклонена
 * последняя заявка или просьба вернуться, все записанные ушли до старта:
 * поток проверяется (`StreamMembersDqs.completable`), и ментору открывается
 * задача «можно завершить» громко («Новая задача»). Конверт — `CompletableTask`; ждущих без
 * события (выкатка, сбой реакции) заводит сверка тихо.
 */
export const OpenCompletableTaskErDef = EventReactionDef.define({
  name: 'openCompletableTask',
  label: 'Открыть ментору задачу «поток можно завершить»',
  description:
    'Когда в идущем потоке, где была хоть одна запись студента, больше никто не учится и заявок без решения нет — после итога, ухода, отклонения заявки или просьбы вернуться, запуска, — ментору потока открывается задача завершить поток.',
  on: [
    StudentEvents.completed,
    StudentEvents.abandoned,
    StudentEvents.requestDeclined,
    StudentEvents.returnDeclined,
    StreamEvents.launched,
  ],
  touches: [],
  calls: [OpenTasksUcDef],
  emits: [],
});
