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
 * когда придёт задача; затем что изменилось с его задачами (задача закрыта,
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
    // Ментору уже сообщали о записи и запись после паузы ждёт (`recordDay`) —
    // «придёт сообщение» говорит строка записи (`recordNext`), здесь её не повторяем.
    const inRecordLine =
      data.record !== undefined && data.recordDay !== undefined;
    if (data.caseDay !== undefined && !inRecordLine) {
      second.push(PauseReportedLines.caseLine(data.caseDay, data.recordDay));
    }
    const lines = [first, second.join(' ')];
    if (data.idleClosed === true) lines.push(T.idleClosed);
    if (data.record !== undefined) {
      lines.push(
        PauseReportedLines.record(
          data.record,
          data.lastDay,
          data.caseDay,
          data.recordDay,
        ),
      );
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
   * Когда придёт задача, если учёба так и будет стоять; время без занятий уже
   * дошло до срока (`recordDay`) — вместо задачи сообщение, а запись — в свой день.
   */
  static caseLine(caseDay: string, recordDay: string | undefined): string {
    const T = PAUSE_REPORTED_TEXTS;
    const date = LocalZone.shortDay(caseDay);
    return recordDay === undefined
      ? DefText.fill(T.caseDue, { date })
      : DefText.fill(T.caseDueWarned, {
          date,
          recordDate: LocalZone.shortDay(recordDay),
        });
  }

  /**
   * Запись «было → стало»: на какой день была, по какой день пауза и — если
   * чтение свежее и запись после паузы ждёт (`recordDay`), — когда придёт
   * сообщение и когда запишем после паузы.
   */
  static record(
    record: { readonly wasDay: string },
    lastDay: string,
    caseDay: string | undefined,
    recordDay: string | undefined,
  ): string {
    const T = PAUSE_REPORTED_TEXTS;
    const was = DefText.fill(T.record, {
      was: LocalZone.shortDay(record.wasDay),
      date: PauseReportedLines.end(lastDay),
    });
    return caseDay === undefined || recordDay === undefined
      ? was
      : `${was} ${DefText.fill(T.recordNext, {
          date: LocalZone.shortDay(caseDay),
          recordDate: LocalZone.shortDay(recordDay),
        })}`;
  }

  /** День в конце фразы: «23 дек.», «27 мая.». */
  static end(day: string): string {
    return LocalZone.sentenceEnd(LocalZone.shortDay(day));
  }
}
