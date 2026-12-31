/** Кнопка старого сообщения или чужое окно: чьё оно, не говорим. */
export const OLD_BUTTON_TEXT =
  'Эта кнопка из прежней версии. Все отзывы — в «Моих отзывах».';

const CLOSED = '⌛ Окно отзывов уже закрыто.';

/** Писать поздно: срок вышел или студент вернулся к учёбе. */
export const LATE_TEXTS = {
  closed: CLOSED,
  returned: `${CLOSED} Студент вернулся к учёбе — отзыв об уходе больше не нужен.`,
} as const;

/** « по потоку «…»» в сообщениях; название не прочитано — без него. */
export const aboutStream = (title: string | undefined): string =>
  title === undefined ? '' : ` по потоку «${title}»`;

/** Поток отдельной строкой под сообщением; название не прочитано — строки нет. */
export const streamLine = (title: string | undefined): string =>
  title === undefined ? '' : `\n📚 Поток «${title}».`;
