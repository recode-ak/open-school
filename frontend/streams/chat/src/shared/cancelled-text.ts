import type { CancelledAction, CancelledNotice } from '@o-scl/ui';

/** Действие и слова перед названием потока: «запись» — «в поток». */
const ACTIONS: Readonly<Record<CancelledAction, readonly [string, string]>> = {
  create: ['создание', 'потока'],
  activate: ['запуск', 'потока'],
  complete: ['завершение', 'потока'],
  enroll: ['запись', 'в поток'],
  reenroll: ['запись', 'в поток'],
  approve: ['приём по заявке', 'в поток'],
  reinstate: ['возврат', 'в поток'],
  drop: ['выход', 'из потока'],
  completeStep: ['завершение шага', 'в потоке'],
  abandon: ['запись «перестал учиться»', 'в потоке'],
  advance: ['итог студента', 'в потоке'],
  notAdvance: ['итог студента', 'в потоке'],
  markUnfinished: ['итог студента', 'в потоке'],
};

/**
 * «Не получилось: …» — нажавшему о действии, которое polis снял. Причина
 * продолжает фразу: со строчной буквы, если это слово, и с точкой.
 *
 * @see ./cancelled-text.test.ts
 */
export class CancelledText {
  constructor(private readonly notice: CancelledNotice) {}

  text(): string {
    const { action, streamTitle } = this.notice;
    return [
      `Не получилось: ${ACTIONS[action].join(' ')} «${streamTitle}».`,
      `Причина: ${this.reason()}`,
      'Всё осталось как было до нажатия.',
    ].join('\n');
  }

  private reason(): string {
    const { reason } = this.notice;
    const isWord = /^\p{Lu}(\p{Ll}|\s)/u.test(reason);
    const text = isWord
      ? `${reason.charAt(0).toLowerCase()}${reason.slice(1)}`
      : reason;
    return /[.!?…]$/.test(text) ? text : `${text}.`;
  }
}
