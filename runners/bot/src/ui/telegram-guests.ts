import {
  MemberModuleDef,
  SetDirectChannelUcDef,
} from '@o-scl/domain/member/contract';
import {
  RegisterByTelegramUcDef,
  SyncNickUcDef,
  UserModuleDef,
} from '@o-scl/domain/user/contract';
import { OpenSchoolUiSetDef } from '@o-scl/ui';
import {
  CoreErrors,
  type OperationRef,
  SystemCaller,
  UserCaller,
} from 'dmg-core';
import { Trace } from 'dmg-core/app';
import * as v from 'valibot';
import type {
  DirectChannelTarget,
  GuestSender,
  KnownPerson,
  PrivateContact,
  TelegramGuestsSpec,
} from './telegram-guests.types';

/** Откуда регистрация: приём личных обращений бота. */
const FROM: OperationRef = {
  kind: 'app',
  module: OpenSchoolUiSetDef.name,
  name: 'telegramGuests',
};

const SenderSchema = v.looseObject({
  id: v.pipe(v.number(), v.integer()),
  is_bot: v.optional(v.boolean()),
  first_name: v.optional(v.string()),
  username: v.optional(v.string()),
});

const ChatSchema = v.looseObject({ id: v.number(), type: v.string() });

const SourceSchema = v.looseObject({
  from: SenderSchema,
  chat: ChatSchema,
});

const BotStatusSchema = v.looseObject({
  chat: ChatSchema,
  from: SenderSchema,
  new_chat_member: v.looseObject({
    user: SenderSchema,
    status: v.string(),
  }),
});

const UpdateSchema = v.looseObject({
  my_chat_member: v.optional(BotStatusSchema),
  message: v.optional(SourceSchema),
  callback_query: v.optional(
    v.looseObject({
      from: SenderSchema,
      message: v.optional(v.looseObject({ chat: ChatSchema })),
    }),
  ),
});

type ParsedUpdate = v.InferOutput<typeof UpdateSchema>;
type ParsedSender = v.InferOutput<typeof SenderSchema>;

/**
 * Личное обращение человека к боту до приёма апдейта: регистрация
 * незнакомого (от системы) и его личка (от него самого), сверка ника и
 * признака личного канала знакомого (от его имени). Группы класс не знает. Не
 * бросает: отказ или сбой — запись без данных человека; сценарии — в
 * `telegram-guests.test.ts`.
 */
export class TelegramGuests {
  private readonly system = new SystemCaller(FROM);

  constructor(private readonly spec: TelegramGuestsSpec) {}

  async register(update: unknown): Promise<void> {
    try {
      const contact = this.contactOf(update);
      if (contact !== undefined) await this.ensure(contact);
    } catch (error) {
      this.spec.logger.error('TelegramGuests', 'сбой регистрации гостя', {
        error: error instanceof Error ? error.name : typeof error,
      });
    }
  }

  private contactOf(update: unknown): PrivateContact | undefined {
    const parsed = v.safeParse(UpdateSchema, update);
    if (!parsed.success) return undefined;
    return this.speech(parsed.output) ?? this.botStatus(parsed.output);
  }

  /** Сообщение или нажатие в личном чате: человек пишет боту сам. */
  private speech(update: ParsedUpdate): PrivateContact | undefined {
    const { message, callback_query: press } = update;
    const from = message?.from ?? press?.from;
    const chat = message?.chat ?? press?.message?.chat;
    if (from === undefined || chat === undefined) return undefined;
    if (chat.type !== 'private' || from.id !== chat.id) return undefined;
    if (from.is_bot === true) return undefined;
    return {
      sender: TelegramGuests.senderOf(from),
      directChannel: 'open',
      registers: true,
    };
  }

  /** Личный `my_chat_member` про бота проекта: заблокировал или разблокировал. */
  private botStatus(update: ParsedUpdate): PrivateContact | undefined {
    const own = update.my_chat_member;
    if (own === undefined) return undefined;
    if (own.chat.type !== 'private' || own.from.id !== own.chat.id) {
      return undefined;
    }
    if (own.from.is_bot === true) return undefined;
    if (own.new_chat_member.user.id !== this.spec.bot) return undefined;
    const { status } = own.new_chat_member;
    if (status !== 'kicked' && status !== 'member') return undefined;
    return {
      sender: TelegramGuests.senderOf(own.from),
      directChannel: status === 'kicked' ? 'blocked' : 'open',
      registers: false,
    };
  }

  private static senderOf(sender: ParsedSender): GuestSender {
    return {
      id: sender.id,
      ...(sender.first_name !== undefined
        ? { firstName: sender.first_name }
        : {}),
      ...(sender.username !== undefined && sender.username !== ''
        ? { username: sender.username }
        : {}),
    };
  }

  private trace(): Trace {
    return Trace.fromRequest({
      requestId: crypto.randomUUID(),
      channel: { name: this.spec.channel },
    });
  }

  private async ensure(contact: PrivateContact): Promise<void> {
    const { sender } = contact;
    const { caller, nick } = await this.spec.callers.recognize(
      sender.id,
      this.trace(),
    );
    if (caller instanceof UserCaller) {
      await this.reconcile(caller, nick, contact);
      return;
    }
    if (contact.registers) await this.registerNewcomer(contact);
  }

  /**
   * Незнакомый: регистрация от системы. `VERSION_CONFLICT` — его завёл
   * параллельный вызов: команда повторяется один раз и находит того же
   * человека; без предела повтор занял бы очередь чата. Следом личка — уже от
   * имени человека; не записалась — он всё равно зарегистрирован, и личку
   * допишет сверка его следующего обращения.
   */
  private async registerNewcomer(contact: PrivateContact): Promise<void> {
    const { api, callers, logger } = this.spec;
    const { sender } = contact;
    const command = RegisterByTelegramUcDef.command({
      telegramId: sender.id,
      ...(sender.firstName !== undefined ? { name: sender.firstName } : {}),
      ...(sender.username !== undefined ? { nick: sender.username } : {}),
    });
    const attempt = () =>
      api.dispatch(UserModuleDef, command, this.system, this.trace());
    let result = await attempt();
    if (!result.ok && result.error.code === CoreErrors.VERSION_CONFLICT.code) {
      result = await attempt();
    }
    if (!result.ok) {
      logger.error('TelegramGuests', 'регистрация гостя отклонена', {
        code: result.error.code,
      });
      return;
    }
    const caller = await callers.resolve(result.value.uuid, this.trace());
    if (caller instanceof UserCaller) {
      await this.syncDirectChannel(caller, contact.directChannel);
    }
  }

  /**
   * Знакомый: ник, затем признак канала — каждый только при расхождении, от
   * имени самого человека. Отказ одного не мешает другому. `nick` — из записи.
   */
  private async reconcile(
    known: KnownPerson,
    nick: string | undefined,
    contact: PrivateContact,
  ): Promise<void> {
    const { username } = contact.sender;
    if (username !== nick) {
      const result = await this.spec.api.dispatch(
        UserModuleDef,
        SyncNickUcDef.command(username === undefined ? {} : { nick: username }),
        known,
        this.trace(),
      );
      if (!result.ok) this.warn(SyncNickUcDef.name, result.error.code);
    }
    await this.syncDirectChannel(known, contact.directChannel);
  }

  /** Признак канала от имени самого человека — только при расхождении. */
  private async syncDirectChannel(
    known: KnownPerson,
    directChannel: DirectChannelTarget,
  ): Promise<void> {
    if (known.user.directChannel() === directChannel) return;
    const result = await this.spec.api.dispatch(
      MemberModuleDef,
      SetDirectChannelUcDef.command({ directChannel }),
      known,
      this.trace(),
    );
    if (!result.ok) this.warn(SetDirectChannelUcDef.name, result.error.code);
  }

  /** Отказ сверки: приём обращения идёт дальше. */
  private warn(uc: string, code: string): void {
    this.spec.logger.warn(
      'TelegramGuests',
      'сверка данных человека отклонена',
      { uc, code },
    );
  }
}
