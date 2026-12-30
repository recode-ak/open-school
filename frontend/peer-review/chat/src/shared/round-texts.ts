import { LocalZone } from '@o-scl/kernel';

/** Кто прочтёт отзывы. */
export const READERS_ANY = 'Отзывы сможет прочесть любой в школе.';

/** Кнопка старого сообщения или чужое окно: чьё оно, не говорим. */
export const OLD_BUTTON_TEXT =
  'Эта кнопка из прежней версии. Все отзывы — в «Моих отзывах».';

const CLOSED = '⌛ Окно отзывов уже закрыто.';

/** Рядом с «Готово»: что после него уже нельзя. */
export const BEFORE_DONE_TEXT =
  'Проверь перед «Готово»: до него отзыв можно переписать, после — уже нет.';

/** Писать поздно: срок вышел или студент вернулся к учёбе. */
export const LATE_TEXTS = {
  closed: CLOSED,
  returned: `${CLOSED} Студент вернулся к учёбе — отзыв об уходе больше не нужен.`,
} as const;

const SENT = '✅ Отправлено.';

/** После «Готово»: окно и ввод говорят одно и то же. */
export class SentText {
  private constructor() {}

  static of(
    status: 'sent' | 'opened',
    closesAt: number,
    timeZone: string,
  ): string {
    if (status === 'opened') return `${SENT} Отзывы открыты.`;
    const when = LocalZone.of(timeZone).formatDayTime(closesAt);
    return `${SENT} Отзывы откроются, когда ответит второй или закроется окно: ${when}.`;
  }
}

/** « по потоку «…»» в сообщениях; название не прочитано — без него. */
export const aboutStream = (title: string | undefined): string =>
  title === undefined ? '' : ` по потоку «${title}»`;
