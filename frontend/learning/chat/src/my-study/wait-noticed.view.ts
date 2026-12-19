import { WaitNoticedNotificationDef } from '@o-scl/ui';
import type { NotificationDataOf } from 'dmg-ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';

type Data = NotificationDataOf<typeof WaitNoticedNotificationDef>;
type WaitWhat = Data['what'];

/** Что ждёт — началом фразы, с потоком; `{stream}` — « «название»» или пусто. */
const SUBJECTS: Readonly<Record<WaitWhat, string>> = {
  enrollment: '⏳ Заявка в поток{stream}',
  return: '⏳ Просьба вернуться в поток{stream}',
  outcome: '⏳ Итог по модулю в потоке{stream}',
};

/** Первое напоминание: «ещё ждёт — бот напомнил». */
const FIRST: Readonly<Record<WaitWhat, string>> = {
  enrollment: 'ещё ждёт решения — бот напомнил ментору. Ответ придёт сюда.',
  return: 'ещё ждёт решения — бот напомнил ментору. Ответ придёт сюда.',
  outcome: 'ещё не поставлен — бот напомнил ментору. Итог придёт сюда.',
};

/** Повтор: «ждёт N дн. — бот снова напомнил»; `{days}` — сутки. */
const AGAIN: Readonly<Record<WaitWhat, string>> = {
  enrollment:
    'ждёт решения {days} дн. — бот снова напомнил ментору. Ответ придёт сюда.',
  return:
    'ждёт решения {days} дн. — бот снова напомнил ментору. Ответ придёт сюда.',
  outcome:
    'не поставлен {days} дн. — бот снова напомнил ментору. Итог придёт сюда.',
};

/**
 * Весть ждущему (SC-4) в беседе: что ждёт и в каком потоке, первое
 * напоминание или снова — с днями. Без кнопок.
 */
class WaitNoticedText {
  private constructor() {}

  static of({ what, first, days, streamTitle }: Data): string {
    const subject = SUBJECTS[what].replace(
      '{stream}',
      streamTitle === undefined ? '' : ` «${streamTitle}»`,
    );
    const tail = (first ? FIRST : AGAIN)[what].replace('{days}', String(days));
    return `${subject} ${tail}`;
  }
}

/** «⏳ … ещё ждёт — бот напомнил ментору» ждущему: текст по данным, кнопок нет. */
export const WaitNoticedView = NotificationPresenter.for(
  WaitNoticedNotificationDef,
  (data) => WaitNoticedText.of(data),
);
