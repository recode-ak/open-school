import { CoreErrors } from 'dmg-core';

const { SERVICE_UNAVAILABLE, SERVER_INTERNAL } = CoreErrors;

/** Тексты по коду отказа, после которого исход команды неизвестен. */
type UnsureTexts = Readonly<Record<string, string>>;

const CREATED =
  'Если ты создавал поток, посмотри в «Мои потоки», появился ли он, прежде чем повторять.';
const EDITED =
  'Если ты менял поток, проверь на его карточке, записалось ли, прежде чем повторять.';

/**
 * Ответ команды потока потерян, и записалось ли — неизвестно. Экраны создания и
 * правки сами этого не покажут, поэтому текст называет, где посмотреть. Теми же
 * словами экран отвечает, когда не открылся сам (`caught` эти отказы не
 * различает): отсюда «если» и ни слова о кнопках — их там нет. Один источник для
 * представлений обоих экранов и заметки «Убрать слово».
 */
export const STREAM_UNSURE_TEXTS: Readonly<
  Record<'created' | 'edited', UnsureTexts>
> = {
  created: {
    [SERVICE_UNAVAILABLE.code]: `${SERVICE_UNAVAILABLE.label}. ${CREATED}`,
    [SERVER_INTERNAL.code]: `${SERVER_INTERNAL.label}. ${CREATED}`,
  },
  edited: {
    [SERVICE_UNAVAILABLE.code]: `${SERVICE_UNAVAILABLE.label}. ${EDITED}`,
    [SERVER_INTERNAL.code]: `${SERVER_INTERNAL.label}. ${EDITED}`,
  },
};
