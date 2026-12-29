import { type TelegramPersonData, TelegramWorld } from 'dmg-ui/tg-bot/testing';
import type { WorldDefinition } from '../../runners/bot/tests/worlds';
import { DevChat } from './dev-chat';
import { FullWorld } from './full-world';
import type { FullWorldSpec } from './full-world.types';
import { FullWorldNode } from './full-world-node';
import { PolisGate } from './polis-gate';
import { TelegramStandIn } from './telegram-stand-in';
import { WorldWalk } from './world-walk';

type Person = TelegramPersonData & { readonly uuid: string };

/** Dev-аккаунт заменителя: не совпадает ни с одним человеком мира. */
const DEV = 990_000_077;
/** Догон заданий dev-бота после `/clock` — через 5 с. */
const CATCH_UP_MS = 6000;

/** Кейсы над полным миром: заменитель Telegram, бот-узел и часы вместе. */
export class Stage {
  private constructor(
    readonly world: FullWorld,
    readonly gate: PolisGate,
    readonly telegram: TelegramStandIn,
    readonly chats: TelegramWorld<unknown, Person>,
    readonly walk: WorldWalk,
  ) {}

  /**
   * Поднимает мир с заменителем. Бот в `development` говорит со всеми через один
   * dev-чат, `DevChat` разбирает его по людям.
   */
  static async open(spec: FullWorldSpec): Promise<Stage> {
    const telegram = TelegramStandIn.start(spec.root);
    const isDev = spec.bot.mode === 'development';
    const gate = new PolisGate();
    const { route } = telegram;
    const env = {
      ...spec.bot.env,
      ...telegram.env,
      ...(isDev ? { DEV_TELEGRAM_ID: String(DEV) } : {}),
    };
    let world: FullWorld | undefined;
    try {
      world = await FullWorld.up({
        ...spec,
        gate,
        bot: { ...spec.bot, env, route },
      });
      return await Stage.over(world, gate, telegram, spec);
    } catch (error) {
      await world?.down();
      gate.stop();
      telegram.stop();
      throw error;
    }
  }

  async close(): Promise<Record<string, number>> {
    const { bot } = this.world;
    let codes: Record<string, number> = {};
    try {
      await this.chats.cleanup();
    } finally {
      // Бота гасит узел чатов: его код — у процесса
      codes = await this.world.down();
      this.gate.stop();
      this.telegram.stop();
    }
    return { bot: await bot.exited, ...codes };
  }

  private static async over(
    world: FullWorld,
    gate: PolisGate,
    telegram: TelegramStandIn,
    { world: definition, bot, say }: FullWorldSpec,
  ): Promise<Stage> {
    const persons = Stage.persons(definition);
    let node: FullWorldNode | undefined;
    const chats: TelegramWorld<unknown, Person> = await TelegramWorld.create<
      unknown,
      Person
    >({
      app: () => undefined,
      persons,
      personUuid: (_, { uuid }) => uuid,
      at: world.clock.now(),
      bot: (_, { telegram: api }) => {
        const dev =
          bot.mode === 'development'
            ? new DevChat(api, DEV, persons)
            : undefined;
        telegram.serve(
          dev
            ? (method, params) => dev.perform(method, params)
            : TelegramStandIn.of(api),
        );
        node = new FullWorldNode(world, telegram, api, (update) =>
          dev ? dev.incoming(update) : [update],
        );
        return node;
      },
      onClock: async (_, before) => {
        // Прыжок посреди задания сбил бы ему срок: ждём, пока затихнут
        await world.bot.quiet();
        world.forgetOutages();
        const ms = chats.core.now() - before;
        if (bot.mode === 'development') {
          const text = `/clock +${ms / 60_000}m`;
          telegram.push([chats.updates.text(DEV, text)]);
          await Bun.sleep(CATCH_UP_MS);
        } else {
          world.clock.by(ms);
        }
        await world.bot.quiet();
        say(`часы мира: ${world.clock.text()}`);
      },
    });
    const walk = new WorldWalk(
      chats as TelegramWorld<unknown>,
      () => {
        if (node === undefined) throw new Error('Мир: узла бота нет');
        return node;
      },
      say,
    );
    return new Stage(world, gate, telegram, chats, walk);
  }

  private static persons(world: WorldDefinition): Record<string, Person> {
    return Object.fromEntries(
      (world.persons ?? []).flatMap(({ key, uuid, name, telegramId }) =>
        uuid === undefined ? [] : [[key, { telegram: telegramId, name, uuid }]],
      ),
    );
  }
}
