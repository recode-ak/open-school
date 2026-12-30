import { RoundMissedNotificationDef } from '@o-scl/ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';
import { aboutStream } from './round-texts';

const OUTCOMES = {
  written: ' Отзыв остался неотправленным: его никто не увидит.',
  empty: ' Отзыв не написан.',
} as const;

/** «Окно закрылось»: чем кончилось, polis не сказал — не гадаем. */
export const RoundMissedView = NotificationPresenter.for(
  RoundMissedNotificationDef,
  ({ streamTitle, closedOn, written }) => {
    const head = `📋 Окно отзывов${aboutStream(streamTitle)} закрылось: ${closedOn}.`;
    if (written === undefined) return head;
    return head + (written ? OUTCOMES.written : OUTCOMES.empty);
  },
);
