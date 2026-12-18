import type { TextBuilder } from 'dmg-ui/chat-ui';

/** Статус узла у студента: пройден, в процессе, закрыт. */
export type ProgramNodeStatus = 'completed' | 'current' | 'locked';

/** Значки статуса: у ментора и гостя статусов нет — значка нет. */
const MARKS: Readonly<Record<ProgramNodeStatus, string>> = {
  completed: '✅',
  current: '▶️',
  locked: '🔒',
};

/**
 * Значок текущего шага записи, которая уже не учится: человек остановился
 * здесь. «📍», как у «📍 Следующий шаг» — место в программе; «⏸» — только
 * пауза (SC-14).
 */
const STOPPED_MARK = '📍';

/** Строка ребёнка программы: то, что пришло в данных экрана. */
export type ProgramRowLine = {
  readonly title: string;
  readonly meta?: string;
  readonly status?: ProgramNodeStatus;
  readonly stopped?: boolean;
};

/**
 * Значки статусов и строки программы текстом: «{номер}. {значок} {название}
 * ({N} уроков)». Название идёт целиком — подписи кнопок обрезает код экрана,
 * а строка в сообщении обрезается только лимитом канала.
 */
export class ProgramMarks {
  private constructor() {}

  /** Значок статуса узла: «✅», «▶️», «🔒»; у остановившейся записи — «📍». */
  static mark(status: ProgramNodeStatus, stopped = false): string {
    return stopped && status === 'current' ? STOPPED_MARK : MARKS[status];
  }

  /**
   * Строка ребёнка: номер, значок статуса, название и число-дополнение; без
   * номера — строка, чьё название само место в списке (у гостя «Шаг N»).
   */
  static row(number: number | undefined, row: ProgramRowLine): string {
    const prefix = number === undefined ? '' : `${number}. `;
    const mark =
      row.status === undefined
        ? ''
        : `${ProgramMarks.mark(row.status, row.stopped)} `;
    const meta = row.meta === undefined ? '' : ` ${row.meta}`;
    return `${prefix}${mark}${row.title}${meta}`;
  }

  /** Подзаголовок списка и его строки в текст. */
  static write(
    text: TextBuilder,
    subtitle: string,
    lines: readonly string[],
  ): TextBuilder {
    text.paragraph().bold(`${subtitle}:`);
    for (const line of lines) {
      text.line().text(line);
    }
    return text;
  }
}
