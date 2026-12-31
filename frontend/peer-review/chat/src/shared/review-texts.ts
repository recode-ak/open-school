import {
  REVIEW_WINDOW_DAYS,
  type StudentOutcome,
} from '@o-scl/domain/peer-review/contract';
import { AnswerErrors } from '@o-scl/domain/questionnaires/contract';
import { NOT_NOW_TEXTS } from '@o-scl/ui';

/**
 * Подписи исходов студента в карточке отзыва — факт, а не приговор (решение
 * Нурболата 2026-12-15, «3. A»). «Не прошёл» — оба итога модуля, «пройден,
 * но не освоен» и «не пройден»: верно для обоих — «не освоен».
 */
export const OUTCOME_LABELS: Readonly<Record<StudentOutcome, string>> = {
  completed_passed: 'модуль пройден',
  completed_not_passed: 'модуль не освоен',
  dropped: 'покинул учёбу',
  never_started: 'не начал учёбу',
};

/** Подписи ролей в отзыве. */
export const SIDE_LABELS: Readonly<Record<'mentor' | 'student', string>> = {
  mentor: 'ментор',
  student: 'студент',
};

/** Имени нет в профилях. */
export const UNKNOWN_NAME = 'неизвестно';

/** Принципы полезного отзыва — общий блок экрана ввода. */
export const PRINCIPLES =
  'Будь честен, пиши правду. Характеризуй навыки, а не людей: лучше описать конкретную ситуацию и свои ощущения, чем повесить ярлык. Такой отзыв приносит пользу.';

/** Цитата текущего отзыва: остальное сообщение — около 400 знаков и имена. */
export const QUOTE_MAX = 3000;

/** Слово вместо имени адресата, которого нет в профилях. */
export const FALLBACK_NAMES = { mentor: 'ментор', student: 'студент' } as const;

/** Срок окна словами: «3 дня». */
const WINDOW_TERM = new Intl.NumberFormat('ru', {
  style: 'unit',
  unit: 'day',
  unitDisplay: 'long',
}).format(REVIEW_WINDOW_DAYS.streamFate);

/**
 * Окон нет: когда окно открывается — по итогу студента в потоке (завершил или
 * ушёл, в том числе по решению ментора), а не по закрытию потока.
 */
export const NO_WINDOWS_TEXT = `⌛ Открытых окон отзывов нет — окно открывается на ${WINDOW_TERM}, когда студент завершает учёбу в потоке или уходит из него.`;

/** Шапка «Моих отзывов». */
export const HUB_ABOUT = 'Окна отзывов после учёбы в твоих потоках.';

/** Перед первым отзывом, один раз: кто прочтёт и о чём писать. */
export const INVITATION =
  'Отзыв прочтут все, с твоим именем: мы открыты и отвечаем за свои слова. Напиши, что было хорошо и где стоит вырасти, — по-доброму.';

/** Под записанным текстом: как его сменить. */
export const EDIT_HINT = 'Чтобы отредактировать, отправь новый текст.';

/** Отказы ввода, при которых набранное осталось у человека. */
export const INPUT_REFUSALS: Readonly<Record<string, string>> = {
  ...NOT_NOW_TEXTS,
  [AnswerErrors.TOO_LONG.code]: 'Не записано: не хватило места. Напиши короче.',
};
