import { CoreErrors } from 'dmg-core';

const { SERVICE_UNAVAILABLE, SERVER_INTERNAL } = CoreErrors;

/** Тексты по коду отказа, после которого исход команды неизвестен. */
type UnsureTexts = Readonly<Record<string, string>>;

const CREATED =
  'Создан ли поток, неизвестно — посмотри в «Мои потоки», прежде чем повторять.';
const EDITED =
  'Изменился ли поток, неизвестно — посмотри на его карточке («⬅️ К потоку»), прежде чем повторять.';

/**
 * Ответ команды потока потерян, и записалось ли — неизвестно. Экраны создания и
 * правки сами этого не покажут, поэтому текст называет, где посмотреть. Один
 * источник для представлений обоих экранов и заметки «Убрать слово».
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
