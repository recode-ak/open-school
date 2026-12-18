import { PausesInStream } from '@o-scl/fe-app';
import { LocalZone } from '@o-scl/kernel';
import {
  IDLE_MENTOR_ADVICE,
  PAUSE_REPORTED_TEXTS,
  PauseReportedNotificationDef,
} from '@o-scl/ui';
import { DefText } from 'dmg-ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';

/**
 * Сообщение ментору о паузе (SC-6), связный текст без жирного: первая
 * строка — кто, где, по какой день (по виду: на паузе, снова на паузе,
 * продлена, изменена); вторая — «решать не нужно» или совет связаться и
 * когда придёт дело; затем что изменилось с его делами (дело закрыто,
 * запись было → стало) и паузы в потоке. Имени нет — «Студент», названия —
 * без него. Кнопка «👤 Профиль» — ссылка уведомления.
 */
export const PauseReportedView = NotificationPresenter.for(
  PauseReportedNotificationDef,
  (data) => {
    const T = PAUSE_REPORTED_TEXTS;
    const first = DefText.fill(T[data.kind], {
      name: data.studentName ?? 'Студент',
      stream: data.streamTitle === undefined ? '' : ` «${data.streamTitle}»`,
      date:
        data.kind === 'again'
          ? LocalZone.shortDay(data.lastDay)
          : PauseReportedLines.end(data.lastDay),
      was:
        data.wasDay === undefined
          ? ''
          : data.kind === 'again'
            ? PauseReportedLines.end(data.wasDay)
            : LocalZone.shortDay(data.wasDay),
    });
    const second = [data.advice ? IDLE_MENTOR_ADVICE : T.calm];
    if (data.caseDay !== undefined) {
      second.push(
        DefText.fill(T.caseDue, { date: LocalZone.shortDay(data.caseDay) }),
      );
    }
    const lines = [first, second.join(' ')];
    if (data.idleClosed === true) lines.push(T.idleClosed);
    if (data.record !== undefined) {
      lines.push(PauseReportedLines.record(data.record, data.lastDay));
    }
    if (data.pauses !== undefined) {
      const { count, days, term } = data.pauses;
      lines.push(PausesInStream.line({ count, days, termDays: term }));
    }
    return lines.join('\n');
  },
);

/** Строки сообщения ментору о паузе, которые собираются из нескольких дней. */
class PauseReportedLines {
  private constructor() {}

  /**
   * Запись «было → стало»: на какой день была, по какой день пауза и — если
   * чтение свежее — когда запишем после неё.
   */
  static record(
    record: { readonly wasDay: string; readonly day?: string },
    lastDay: string,
  ): string {
    const T = PAUSE_REPORTED_TEXTS;
    const was = DefText.fill(T.record, {
      was: LocalZone.shortDay(record.wasDay),
      date: PauseReportedLines.end(lastDay),
    });
    return record.day === undefined
      ? was
      : `${was} ${DefText.fill(T.recordNext, { date: PauseReportedLines.end(record.day) })}`;
  }

  /** День в конце фразы: «23 дек.», «27 мая.». */
  static end(day: string): string {
    return LocalZone.sentenceEnd(LocalZone.shortDay(day));
  }
}
