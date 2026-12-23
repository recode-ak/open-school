import {
  MemberModuleDef,
  type OpenSchoolSubject,
  SetDirectChannelUcDef,
} from '@o-scl/domain/member/contract';
import { UserCaller } from 'dmg-core';
import { Trace } from 'dmg-core/app';
import { TextBuilder } from 'dmg-ui/chat-ui';
import { Visitors } from 'open-users/connect';
import * as v from 'valibot';
import { OPEN_SCHOOL_BOT_UNKNOWN_PERSON } from './open-school-bot.const';
import type {
  DirectChannelTarget,
  GuestSender,
  KnownPerson,
  PrivateContact,
  TelegramGuestsSpec,
} from './telegram-guests.types';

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
      id: v.string(),
      from: SenderSchema,
      message: v.optional(v.looseObject({ chat: ChatSchema })),
    }),
  ),
});

/** Прочий отказ `Visitors` — исключение с кодом в `cause`. */
const RefusalSchema = v.object({ cause: v.object({ code: v.string() }) });

type ParsedUpdate = v.InferOutput<typeof UpdateSchema>;
type ParsedSender = v.InferOutput<typeof SenderSchema>;

/**
 * Личное обращение человека к боту до приёма апдейта. Кто пришёл — `Visitors`
 * пакета `open-users`: регистрация незнакомого и сверка ника знакомого, от
 * системы. Своё здесь — личка: участник отмечает её от имени самого человека.
 * Группы класс не знает. Сервис людей молчит, а в копии человека нет — ответ
 * «попробуй позже». Не бросает: отказ или сбой — запись без данных человека;
 * сценарии — в `telegram-guests.test.ts`.
 */
export class TelegramGuests {
  private readonly visitors: Visitors<OpenSchoolSubject>;

  constructor(private readonly spec: TelegramGuestsSpec) {
    const { api, callers, logger } = spec;
    this.visitors = new Visitors<OpenSchoolSubject>({
      api,
      logger,
      subject: (user, trace) => callers.subjectOf(user, trace),
    });
  }

  /**
   * Идти ли апдейту к приёму: `false` — человек не узнан, потому что сервис
   * людей молчит, и обращение обработано здесь.
   */
  async register(update: unknown): Promise<boolean> {
    try {
      const contact = this.contactOf(update);
      return contact === undefined || (await this.ensure(contact));
    } catch (error) {
      this.spec.logger.error('TelegramGuests', 'сбой регистрации гостя', {
        error: error instanceof Error ? error.name : typeof error,
        ...TelegramGuests.codeOf(error),
      });
      return true;
    }
  }

  /** Код отказа, которым `Visitors` не узнал человека; текст ошибки в журнал не идёт. */
  private static codeOf(error: unknown): { readonly code?: string } {
    const refusal = v.safeParse(RefusalSchema, error);
    return refusal.success ? { code: refusal.output.cause.code } : {};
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
      ...(press === undefined ? {} : { press: press.id }),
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

  /**
   * Знакомый — ник сверен, незнакомый — заведён, если обращение регистрирует:
   * это `Visitors`, он же повторяет регистрацию, которую обогнал другой вызов.
   * Следом личка — уже от имени человека; не записалась — её допишет сверка
   * следующего обращения. `false` — не узнан: сервис людей молчит.
   */
  private async ensure(contact: PrivateContact): Promise<boolean> {
    const { id, firstName, username } = contact.sender;
    const visitor = await this.visitors.byTelegram(
      { telegramId: id, name: firstName, nick: username },
      this.trace(),
      { register: contact.registers },
    );
    if (!visitor.ok) {
      this.spec.logger.error('TelegramGuests', 'человек не узнан', {
        code: visitor.error.code,
      });
      await this.askToRetry(contact);
      return false;
    }
    const { caller } = visitor.value;
    if (caller instanceof UserCaller) {
      await this.syncDirectChannel(caller, contact.directChannel);
    }
    return true;
  }

  /**
   * Сообщению и нажатию — «попробуй позже», кнопка перестаёт ждать. Смене
   * статуса бота отвечать некому: человек ничего не спрашивал.
   */
  private async askToRetry({
    sender,
    registers,
    press,
  }: PrivateContact): Promise<void> {
    if (!registers) return;
    const { messenger } = this.spec;
    const peer = String(sender.id);
    await messenger.notify(peer, {
      kind: 'text',
      text: TextBuilder.of(OPEN_SCHOOL_BOT_UNKNOWN_PERSON),
      options: [],
    });
    if (press !== undefined) await messenger.answer(peer, press);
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
