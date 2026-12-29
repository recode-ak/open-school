import { STREAM_INSIDE_OPEN } from '@o-scl/ui';

/** Предел всплывающего ответа на нажатие (Telegram): знаков UTF-16. */
const LIMIT = 200;

/**
 * Причина отключённой «✅ Завершить», когда поток держат задачи его полиса, а не
 * только отзывы: названа первая, иначе ментор не узнает, что закрыть.
 *
 * @see ./tasks-awaited-text.test.ts
 */
export class TasksAwaitedText {
  private constructor() {}

  static of([first, ...others]: readonly string[]): string {
    if (first === undefined) return STREAM_INSIDE_OPEN;
    const tail = others.length > 0 ? `» и ещё ${others.length}.` : '».';
    const head = 'Поток пока не завершить: в его полисе открыта задача «';
    const room = LIMIT - head.length - tail.length;
    const name =
      first.length <= room ? first : `${first.slice(0, room - 1).trimEnd()}…`;
    return `${head}${name}${tail}`;
  }
}
