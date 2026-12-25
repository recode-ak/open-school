import { STUDENT_GROUP_KEY } from '@o-scl/domain/stream/contract';
import { OpenSchoolUiSetDef } from '@o-scl/ui';
import type { Identified } from 'dmg-core';
import type { UiObserver } from 'dmg-ui';
import {
  type ChatCommunitySpec,
  Communities,
  type CommunitiesSpec,
  CommunityNotices,
  CommunityTopics,
  Conversations,
} from 'dmg-ui/chat-ui';
import {
  ApiAppDispatch,
  LoggedUiObserver,
  type PersonPlaces,
  UiNotifier,
  UiServer,
} from 'dmg-ui/server';
import {
  type BotApi,
  TelegramEntryTable,
  TelegramMenu,
  TelegramMessenger,
  TelegramUpdates,
} from 'dmg-ui/tg-bot';
import { GroupCommunity } from './group-community';
import { GroupStreamTopics } from './group-stream-topics';
import {
  OPEN_SCHOOL_BOT_ENTRY_POINTS,
  OPEN_SCHOOL_BOT_LOCALE,
  OPEN_SCHOOL_BOT_RESERVED_COMMANDS,
  OPEN_SCHOOL_BOT_TEXTS,
} from './open-school-bot.const';
import type { OpenSchoolBotSpec } from './open-school-bot.types';
import { OpenSchoolBotUiAppDef } from './open-school-bot.ui-app';
import { OpenSchoolBotCodes } from './open-school-bot-codes';
import { OpenSchoolBotViews } from './open-school-bot-views';
import { OpenSchoolCommunities } from './open-school-communities';
import { OPEN_SCHOOL_STUDENT_GROUP_COMMUNITY } from './open-school-student-group.community';
import { SchoolOrganizers } from './school-organizers';
import { SchoolPersonPlaces } from './school-person-places';
import { StaleButtons } from './stale-buttons';
import { StudentGroupGuard } from './student-group-guard';
import { TelegramGuests } from './telegram-guests';
import { TelegramPeople } from './telegram-people';
import { UpdatesInFlight } from './updates-in-flight';

/**
 * Порты перевода групп сообщества: ключ, handle, личность в обе стороны.
 * Имена свои — так их зовут классы групп; `CommunityPorts` пакета (`keys` и
 * `handles`) собирается из них в `communityOf`.
 */
type GroupPorts = {
  keyOf(handle: string): Promise<string | undefined>;
  handleOf(key: string): Promise<string | undefined>;
  people(member: string): Promise<string | undefined>;
  members(person: string): Promise<string | undefined>;
};

/**
 * Узел бота платформы: сервер UI над приложением, беседы мессенджера, приём
 * апдейтов, регистрация гостя до приёма и уведомления по событиям приложения
 * (`start` подписывает, `close` отписывает). Не знает ни сети, ни библиотеки:
 * порт Bot API приходит параметром.
 */
export class OpenSchoolBot {
  private readonly conversations: Conversations<Identified>;
  private readonly telegram: TelegramUpdates;
  private readonly guests: TelegramGuests;
  private readonly guard: StudentGroupGuard;
  private readonly stale: StaleButtons;
  private readonly notifier: UiNotifier<Identified>;
  private readonly communities: OpenSchoolCommunities;
  /** Что нужно каждому исполнителю сообщества, кроме манифеста и портов групп. */
  private readonly communityBase: Pick<
    CommunitiesSpec<Identified>,
    'messenger' | 'dispatch' | 'context'
  >;
  private readonly inFlight = new UpdatesInFlight();
  private stopNotifier: (() => void) | undefined;
  private readonly logger: OpenSchoolBotSpec['logger'];
  private readonly api: BotApi;

  constructor(spec: OpenSchoolBotSpec) {
    const { app, school, api, logger } = spec;
    this.logger = logger;
    this.api = api;
    const channel = OpenSchoolBotUiAppDef.channel;
    const people = new TelegramPeople({
      api: app.apiApp,
      callers: app.callers,
      channel,
    });
    const dispatch = new ApiAppDispatch(app.apiApp);
    const context = { bus: app.eventBus, logger };
    const server = new UiServer({
      set: OpenSchoolUiSetDef,
      dispatch,
      context,
    });
    const places: PersonPlaces = new SchoolPersonPlaces({
      callers: app.callers,
      timeZone: school.timeZone,
      locale: OPEN_SCHOOL_BOT_LOCALE,
    });
    const messenger = new TelegramMessenger({ api, logger });
    const codes = OpenSchoolBotCodes.of(school, app.now);
    const views = OpenSchoolBotViews.of();
    const observer = spec.observer ?? new LoggedUiObserver(logger);
    // Дефект кода уведомления `UiNotifier` пишет в лог сам (D-UI-171):
    // `LoggedUiObserver` дал бы вторую строку. Наблюдатель сборки (тесты) —
    // по-прежнему видит его записи.
    const notifierObserver: UiObserver = spec.observer ?? { record: () => {} };
    this.conversations = new Conversations({
      app: OpenSchoolBotUiAppDef,
      codes,
      server,
      views,
      observer,
      messenger,
      store: spec.store,
      logger,
      people: (sender) => people.uuidOf(sender),
      peers: (uuid) => people.peerOf(uuid),
      callers: app.callers,
      places,
      texts: OPEN_SCHOOL_BOT_TEXTS,
      start: new TelegramEntryTable(OPEN_SCHOOL_BOT_ENTRY_POINTS).start(),
      ...(spec.requestIds !== undefined ? { requestIds: spec.requestIds } : {}),
      ...(spec.epochs !== undefined ? { epochs: spec.epochs } : {}),
      ...(spec.links !== undefined ? { links: spec.links } : {}),
    });
    const handle = String(school.communityGroup.id);
    const studentGroup = String(school.studentGroup.id);
    if (handle === studentGroup) {
      throw new Error(
        'OpenSchoolBot: группа сообщества школы и группа студентов — один и тот же чат',
      );
    }
    const students = new GroupCommunity(
      studentGroup,
      STUDENT_GROUP_KEY,
      people,
    );
    // Темы потоков в группе студентов: сообщения в тему и порт тем слота.
    const topics = new CommunityTopics({
      messenger,
      handles: (key) => students.handleOf(key),
      logger,
    });
    app.streamTopics.bind(new GroupStreamTopics(topics, studentGroup));
    this.notifier = new UiNotifier({
      app: OpenSchoolBotUiAppDef,
      codes,
      dispatch,
      callers: app.callers,
      people: places,
      delivery: this.conversations,
      observer: notifierObserver,
      context,
      places: new CommunityNotices({
        views,
        messenger,
        handles: (key) => students.handleOf(key),
        logger,
      }),
    });
    this.communityBase = { messenger, dispatch, context };
    this.communities = new OpenSchoolCommunities({
      students: this.communityOf(OPEN_SCHOOL_STUDENT_GROUP_COMMUNITY, students),
      studentGroup,
    });
    this.telegram = new TelegramUpdates({
      conversations: this.conversations,
      messenger,
      logger,
      entryPoints: OPEN_SCHOOL_BOT_ENTRY_POINTS,
      bot: spec.bot,
      communities: this.communities,
    });
    this.stale = new StaleButtons({ api: spec.api, logger });
    this.guests = new TelegramGuests({
      api: app.apiApp,
      callers: app.callers,
      channel,
      logger,
      bot: spec.bot,
      messenger,
    });
    this.guard = new StudentGroupGuard({
      callers: app.callers,
      messenger,
      organizers: new SchoolOrganizers({
        api: app.apiApp,
        people,
        channel,
        logger,
      }),
      studentGroup,
      bot: spec.bot,
      channel,
      logger,
    });
  }

  /** Исполнитель сообщества с портами перевода группы и её манифестом. */
  private communityOf(
    manifest: ChatCommunitySpec,
    ports: GroupPorts,
  ): Communities<Identified> {
    return new Communities({
      ...this.communityBase,
      app: OpenSchoolBotUiAppDef,
      community: manifest,
      people: (member) => ports.people(member),
      members: (person) => ports.members(person),
      keys: (one) => ports.keyOf(one),
      handles: (key) => ports.handleOf(key),
    });
  }

  /** Подписывает уведомления и реакции сообществ; повторный вызов ничего не делает. */
  start(): void {
    if (this.stopNotifier !== undefined) return;
    this.communities.start();
    this.stopNotifier = this.notifier.start();
  }

  /**
   * Публикует меню команд бота для личных чатов: точки `menu` приложения,
   * затем зарезервированные команды беседы. Не бросает: отказ и сбой порта
   * пакет пишет в лог без текста ошибки.
   */
  async publishMenu(): Promise<void> {
    await new TelegramMenu({
      api: this.api,
      logger: this.logger,
      app: OpenSchoolBotUiAppDef,
      entryPoints: OPEN_SCHOOL_BOT_ENTRY_POINTS,
      reserved: OPEN_SCHOOL_BOT_RESERVED_COMMANDS,
    }).publish();
  }

  /**
   * Один апдейт Telegram: заглушка кнопок прежнего механизма, личное
   * обращение человека (регистрация, сверка; сервис людей молчит — «попробуй
   * позже»), сторож группы студентов, затем приём. Разрешается, когда апдейт
   * передан пакету или отсеян: порядок дальше держат очереди пакета, а конец
   * обработки ждёт `settled`. Не бросает, сбой — запись без данных.
   */
  async receive(update: unknown): Promise<void> {
    const handed = Promise.withResolvers<void>();
    this.inFlight.add(
      this.process(update, handed.resolve).finally(handed.resolve),
    );
    await handed.promise;
  }

  /** Обработка апдейта до конца; `handed` — он передан пакету. */
  private async process(update: unknown, handed: () => void): Promise<void> {
    try {
      const seen = await this.stale.intercept(update);
      if (!(await this.guests.register(seen))) return;
      if (!(await this.guard.admits(seen))) return;
      // До `handed` пакет уже поставил отметку прихода и очередь собеседника
      const done = this.telegram.receive(seen);
      handed();
      await done;
    } catch (error) {
      this.logger.error('OpenSchoolBot', 'сбой приёма апдейта', {
        error: error instanceof Error ? error.name : typeof error,
      });
    }
  }

  /** Сколько принятых апдейтов ещё не закончено. */
  get pending(): number {
    return this.inFlight.size;
  }

  /**
   * Разрешается, когда закончено всё принятое — личное и групповое — и беседы
   * отдали уведомления.
   */
  async settled(): Promise<void> {
    await this.inFlight.idle();
    await this.conversations.settled();
  }

  /** Отписывает уведомления и реакции сообществ и закрывает беседы; безопасно без `start` и повторно. */
  async close(): Promise<void> {
    this.stopNotifier?.();
    this.stopNotifier = undefined;
    this.communities.stop();
    await this.conversations.close();
  }
}
