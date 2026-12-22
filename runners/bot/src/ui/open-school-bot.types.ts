import type { OpenSchoolApp, School } from '@o-scl/assembly';
import type { UiObserver } from 'dmg-ui';
import type { ConversationLinks, ConversationStore } from 'dmg-ui/chat-ui';
import type { ServerContext } from 'dmg-ui/server';
import type { BotApi } from 'dmg-ui/tg-bot';

/**
 * Что сборка берёт у приложения. Слот тем — только `bind`: сборка бота
 * привязывает к нему порт тем потоков; повторная сборка на том же приложении
 * (тестовый мир) подставляет свой источник, прод привязывает один раз.
 */
export type OpenSchoolBotSource = Pick<
  OpenSchoolApp,
  'apiApp' | 'eventBus' | 'callers' | 'now'
> & {
  readonly streamTopics: Pick<OpenSchoolApp['streamTopics'], 'bind'>;
};

export type OpenSchoolBotSpec = {
  readonly app: OpenSchoolBotSource;
  /** Сведения и часовой пояс школы. */
  readonly school: School;
  readonly api: BotApi;
  /** id бота (`getMe`). */
  readonly bot: number;
  readonly store: ConversationStore;
  readonly logger: ServerContext['logger'];
  /** От чьего имени бот регистрирует гостей. */
  readonly botAdminUuid: string;
  /**
   * Наблюдатель UI беседы и уведомлений; нет — беседе `LoggedUiObserver`
   * (дефекты экранов — в лог), уведомлениям — без записи: их дефект
   * `UiNotifier` пишет в лог сам.
   */
  readonly observer?: UiObserver;
  /** Ссылки на экраны: хранилище кодов и формат URL (`TelegramLinks.url`); нет — `/link` отвечает «Ссылки здесь не выдаются.». */
  readonly links?: ConversationLinks;
  readonly requestIds?: () => string;
  readonly epochs?: () => string;
};
