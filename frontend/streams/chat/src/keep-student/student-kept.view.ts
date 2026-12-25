import { LocalZone } from '@o-scl/kernel';
import {
  STALLED_TEXTS,
  STUDENT_KEPT_TEXTS,
  StudentKeptNotificationDef,
} from '@o-scl/ui';
import { DefText } from 'dmg-ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';

/**
 * «👤 Ментор знает…» студенту (SC-16, шаг 4): в каком потоке учёба стоит
 * (название не прочиталось — без него) и что ментор может написать; строка
 * «📅» — та же, что на задаче «Учёба стоит» (до предупреждения — обе даты, после
 * — когда оно было и запись); пока пауза осталась — что её можно взять и
 * остаток. Кнопки «▶️ К учёбе» и «⏸ Пауза» — ссылки уведомления.
 */
export const StudentKeptView = NotificationPresenter.for(
  StudentKeptNotificationDef,
  ({ streamTitle, lapse, pause }) =>
    [
      streamTitle === undefined
        ? STUDENT_KEPT_TEXTS.knowsNoTitle
        : DefText.fill(STUDENT_KEPT_TEXTS.knows, { streamTitle }),
      ...(lapse === undefined
        ? []
        : [
            DefText.fill(
              lapse.warned
                ? STALLED_TEXTS.lapseWarned
                : STALLED_TEXTS.lapseAhead,
              {
                warnAt: LocalZone.shortDay(lapse.warnDay),
                recordAt: LocalZone.shortDay(lapse.recordDay),
              },
            ),
          ]),
      ...(pause === undefined
        ? []
        : [
            DefText.fill(STUDENT_KEPT_TEXTS.pause, {
              leftDays: pause.leftDays,
            }),
          ]),
    ].join('\n'),
);
