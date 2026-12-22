import { type Message, TextBuilder } from 'dmg-ui/chat-ui';
import type { GroupNewcomer } from './student-group-guard.types';

/**
 * Тексты сторожа группы студентов (`Message` для `messenger.notify`). D-DEBT-21:
 * строки оболочки, а не `NotificationDef` — у человека без аккаунта нет записи
 * и события домена. Факт называется как есть, затем — что сделать
 * (сведения о человеке в уведомлениях, `docs/product/path-principles.md`);
 * экранирование разметки — дело мессенджера.
 */
export class StudentGroupNotices {
  /** Подавшему заявку без аккаунта: отклонена, как попасть. */
  requestRefused(): Message {
    return StudentGroupNotices.text(
      'Заявку в группу студентов я отклонил: у тебя ещё нет аккаунта в школе. Открой бота школы и нажми «Старт» — аккаунт появится. Потом подай заявку в группу ещё раз.',
    );
  }

  /** Подавшему заявку с закрытым личным каналом: отклонена, как попасть. */
  requestRefusedClosed(): Message {
    return StudentGroupNotices.text(
      'Заявку в группу студентов я отклонил: ты ещё не открыл бота школы, и ответить тебе я не смогу. Открой его и нажми «Старт», потом подай заявку в группу ещё раз.',
    );
  }

  /** Добавившему: убрал человека без аккаунта, которого он добавил. */
  removedByAdder(newcomer: GroupNewcomer): Message {
    return StudentGroupNotices.text(
      `🚪 Я убрал из группы студентов человека без аккаунта: ${StudentGroupNotices.label(newcomer)}. Его добавил ты. В группу входят по заявке: пусть откроет бота, нажмёт /start и подаст заявку по ссылке группы — тогда я пойму, кто это.`,
    );
  }

  /** Организаторам: человек пришёл сам по ссылке. */
  removedSelfJoined(newcomer: GroupNewcomer): Message {
    return StudentGroupNotices.text(
      `🚪 Я убрал из группы студентов человека без аккаунта: ${StudentGroupNotices.label(newcomer)}. Он пришёл сам по ссылке. Ему нужно открыть бота, нажать /start и подать заявку в группу.`,
    );
  }

  /** Организаторам: добавивший известен, но сообщить ему не вышло. */
  removedAdderUnreachable(newcomer: GroupNewcomer): Message {
    return StudentGroupNotices.text(
      `🚪 Я убрал из группы студентов человека без аккаунта: ${StudentGroupNotices.label(newcomer)}. Сообщить тому, кто его добавил, я не смог. Ему нужно открыть бота, нажать /start и подать заявку в группу.`,
    );
  }

  /** Тому же адресату: убрать не вышло. */
  notRemoved(newcomer: GroupNewcomer): Message {
    return StudentGroupNotices.text(
      `⚠️ В группе студентов остался человек без аккаунта: ${StudentGroupNotices.label(newcomer)}. Убрать его не удалось — проверь, что у бота есть право блокировать участников, и убери вручную. Войти по правилам ему нужно через бота: /start и заявка в группу.`,
    );
  }

  private static label(newcomer: GroupNewcomer): string {
    const name = newcomer.firstName;
    return newcomer.username === undefined
      ? name
      : `${name} (@${newcomer.username})`;
  }

  private static text(text: string): Message {
    return { kind: 'text', text: TextBuilder.of(text), options: [] };
  }
}
