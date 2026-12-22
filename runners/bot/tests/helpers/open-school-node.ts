import { TEST_SCHOOL } from '@o-scl/assembly';
import { LoggedUiObserver } from 'dmg-ui/server';
import { TelegramLinks } from 'dmg-ui/tg-bot';
import type {
  MemoryBotApi,
  TelegramWorldNode,
  TelegramWorldPorts,
} from 'dmg-ui/tg-bot/testing';
import { Bot } from 'grammy';
import type { Update, UserFromGetMe } from 'grammy/types';
import {
  createDevPersonaPanel,
  type DevPersonaPanel,
} from '../../scripts/dev-persona';
import type { BotContext } from '../../src/context';
import { LogLevelCommand } from '../../src/infra/log-level-command';
import { FileConversationStore } from '../../src/ui/file-conversation-store';
import { FileLinkStore } from '../../src/ui/file-link-store';
import { GrammyBotApi } from '../../src/ui/grammy-bot-api';
import { OpenSchoolBot } from '../../src/ui/open-school-bot';
import {
  OPEN_SCHOOL_BOT_CONVERSATIONS,
  OPEN_SCHOOL_BOT_LINKS,
} from '../../src/ui/open-school-bot.const';
import { UpdateDispatcher } from '../../src/ui/update-dispatcher';
import type { TestApp } from './test-app';
import type { WorldLogger } from './world-logger';

/** Бот-админ мира `core-education`: от его имени регистрируются гости. */
const BOT_ADMIN_UUID = 'ae00f3f6-1392-4b98-b178-41c27e794b7f';

const BOT_INFO: UserFromGetMe = {
  // Тот же id, что у `TestUpdates` (`botAdded`/`botRemoved`): иначе `my_chat_member` — чужой бот.
  id: 7_350_007_777,
  is_bot: true,
  first_name: 'Open School',
  username: 'open_school_test_bot',
  can_join_groups: true,
  can_read_all_group_messages: false,
  supports_inline_queries: false,
  can_connect_to_business: false,
  has_main_web_app: false,
  has_topics_enabled: false,
  allows_users_to_create_topics: false,
};

type NodeSpec = {
  readonly app: TestApp;
  readonly ports: TelegramWorldPorts;
  readonly logger: WorldLogger;
  /** Администраторы `/log_level`. */
  readonly adminTelegramIds: readonly number[];
  /** Чат подмены личности. */
  readonly dev?: number | undefined;
};

/**
 * Узел бота школы в мире пакета — сборка процесса в порядке боевой: grammy с
 * подменённым транспортом, беседы и ссылки в файлах каталога мира, диспетчер
 * апдейтов. Перезапуск мира строит новый узел над теми же файлами.
 */
export class OpenSchoolNode implements TelegramWorldNode {
  private readonly bot: Bot<BotContext>;
  private readonly openSchool: OpenSchoolBot;
  private readonly panel: DevPersonaPanel | undefined;

  constructor(private readonly spec: NodeSpec) {
    const { app, ports, logger } = spec;
    const { dbDir } = app.fixtures;
    const logged = new LoggedUiObserver(logger);
    this.bot = OpenSchoolNode.grammy(ports.telegram);
    this.panel =
      spec.dev === undefined ? undefined : createDevPersonaPanel(spec.dev);
    const api = new GrammyBotApi(this.bot.api);
    this.openSchool = new OpenSchoolBot({
      app,
      school: TEST_SCHOOL,
      api: this.panel ? this.panel.wrapBotApi(api) : api,
      bot: BOT_INFO.id,
      store: new FileConversationStore(
        `${dbDir}/${OPEN_SCHOOL_BOT_CONVERSATIONS}`,
      ),
      logger,
      botAdminUuid: BOT_ADMIN_UUID,
      links: {
        store: new FileLinkStore(`${dbDir}/${OPEN_SCHOOL_BOT_LINKS}`),
        url: TelegramLinks.url(BOT_INFO.username),
      },
      // И в лог, как в бою: тест «в логе нет ошибок» видит дефекты экранов.
      observer: {
        record: (record) => {
          ports.observer.record(record);
          logged.record(record);
        },
      },
      ...ports.ids,
    });
  }

  start(): void {
    this.openSchool.start();
    const { logger, adminTelegramIds } = this.spec;
    UpdateDispatcher.install(this.bot, {
      bot: this.openSchool,
      communityChat: String(TEST_SCHOOL.communityGroup.id),
      studentChat: String(TEST_SCHOOL.studentGroup.id),
      logger,
      admin: new LogLevelCommand({ adminTelegramIds, logger }),
      ...(this.panel ? { dev: this.panel } : {}),
    });
  }

  async receive(update: unknown): Promise<void> {
    await this.bot.handleUpdate(update as Update);
  }

  settled(): Promise<void> {
    return this.openSchool.settled();
  }

  close(): Promise<void> {
    return this.openSchool.close();
  }

  /** Бот grammy, чей транспорт — порт мира: `api` и `api.raw` идут через тот же преобразователь. */
  private static grammy(telegram: MemoryBotApi): Bot<BotContext> {
    const bot = new Bot<BotContext>('1:TEST', { botInfo: BOT_INFO });
    const methods = telegram as unknown as Record<
      string,
      ((payload: unknown) => Promise<unknown>) | undefined
    >;
    bot.api.config.use((_prev, method, payload) => {
      const call = methods[method];
      if (typeof call !== 'function') {
        throw new Error(`MemoryBotApi: нет метода ${method}`);
      }
      return call.call(telegram, payload) as never;
    });
    return bot;
  }
}
