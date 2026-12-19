import { LocalZone } from '@o-scl/kernel';
import { ReviewWindowClosedNotificationDef } from '@o-scl/ui';
import type { NotificationDataOf } from 'dmg-ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';

type Data = NotificationDataOf<typeof ReviewWindowClosedNotificationDef>;

/**
 * Сообщение о закрытии окна отзывов (SC-6 шаг 3): поток (не прочитался — без
 * названия), день закрытия концом фразы, затем что не написано — ментору о
 * подопечном, студенту с одним адресатом (ментором) — «Отзыв ментору не
 * написан.», с несколькими — «Написано: N из M.». Без кнопок.
 */
class WindowClosedText {
  private constructor() {}

  static of({ closedOn, streamTitle, missing }: Data): string {
    const stream = streamTitle === undefined ? '' : ` «${streamTitle}»`;
    const head = `📋 Окно отзывов по потоку${stream} закрылось ${LocalZone.sentenceEnd(closedOn)}`;
    return `${head} ${WindowClosedText.missing(missing)}`;
  }

  private static missing(missing: Data['missing']): string {
    if (missing.role === 'mentor') {
      // Образец spec — «Отзыв об Иване Петрове не написан.» — требует
      // склонения имени, которого в школе нет: форма строки дела «отзыв о
      // подопечном — {name}» до решения координатора.
      return `Не написан отзыв о подопечном — ${missing.name}.`;
    }
    return missing.total > 1
      ? `Написано: ${missing.written} из ${missing.total}.`
      : 'Отзыв ментору не написан.';
  }
}

/** «📋 Окно отзывов закрылось» не написавшему: текст по данным, кнопок нет. */
export const ReviewWindowClosedView = NotificationPresenter.for(
  ReviewWindowClosedNotificationDef,
  (data) => WindowClosedText.of(data),
);
