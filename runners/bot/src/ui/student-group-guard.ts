import { ok, type Result, UserCaller } from 'dmg-core';
import { Trace } from 'dmg-core/app';
import type { Message } from 'dmg-ui/chat-ui';
import * as v from 'valibot';
import type {
  GroupNewcomer,
  StudentGroupGuardSpec,
} from './student-group-guard.types';
import { StudentGroupNotices } from './student-group-notices';
import type { KnownPerson } from './telegram-guests.types';

const SenderSchema = v.looseObject({
  id: v.pipe(v.number(), v.integer()),
  is_bot: v.optional(v.boolean()),
  first_name: v.string(),
  username: v.optional(v.string()),
});

const ChatSchema = v.looseObject({ id: v.number() });

const MemberSchema = v.looseObject({
  status: v.string(),
  is_member: v.optional(v.boolean()),
});

const UpdateSchema = v.looseObject({
  chat_join_request: v.optional(
    v.looseObject({
      chat: ChatSchema,
      from: SenderSchema,
      user_chat_id: v.number(),
    }),
  ),
  chat_member: v.optional(
    v.looseObject({
      chat: ChatSchema,
      from: SenderSchema,
      old_chat_member: MemberSchema,
      new_chat_member: v.looseObject({
        ...MemberSchema.entries,
        user: SenderSchema,
      }),
    }),
  ),
});

type ParsedUpdate = v.InferOutput<typeof UpdateSchema>;
type ParsedSender = v.InferOutput<typeof SenderSchema>;
type ParsedMember = v.InferOutput<typeof MemberSchema>;
type JoinRequest = NonNullable<ParsedUpdate['chat_join_request']>;
type MemberChange = NonNullable<ParsedUpdate['chat_member']>;

/** Статусы «в группе»; `restricted` — только с `is_member`. */
const IN_GROUP = ['member', 'administrator', 'creator'];

/**
 * «В группе студентов нужен аккаунт»: заявка и прямое вступление человека
 * без аккаунта — отклонить или убрать и сообщить. `admits` — идти ли апдейту
 * к приёму сообщества: `false` значит «обработан здесь». Не бросает;
 * сценарии сбоев — в `student-group-guard.test.ts`.
 */
export class StudentGroupGuard {
  private readonly notices = new StudentGroupNotices();

  constructor(private readonly spec: StudentGroupGuardSpec) {}

  async admits(update: unknown): Promise<boolean> {
    const parsed = v.safeParse(UpdateSchema, update);
    if (!parsed.success) return true;
    const { chat_join_request: request, chat_member: change } = parsed.output;
    try {
      if (request !== undefined && this.isStudentGroup(request.chat.id)) {
        return await this.onRequest(request);
      }
      if (change !== undefined && this.isStudentGroup(change.chat.id)) {
        return await this.onMemberChange(change);
      }
      return true;
    } catch (error) {
      this.spec.logger.error(
        'StudentGroupGuard',
        'сбой сторожа группы студентов',
        {
          error: error instanceof Error ? error.name : typeof error,
        },
      );
      return false;
    }
  }

  private isStudentGroup(chat: number): boolean {
    return String(chat) === this.spec.studentGroup;
  }

  private async onRequest(request: JoinRequest): Promise<boolean> {
    const { messenger, studentGroup } = this.spec;
    const read = await this.read(request.from.id);
    if (!read.ok) return this.unread(read.error);
    const known = read.value;
    if (known?.user.isDirectChannelReachable()) return true;
    const declined = await messenger.community.decline(
      studentGroup,
      String(request.from.id),
    );
    // Закрытому каналу (и не открывавшим новый бот после переезда) `user_chat_id`
    // заявки доступен; заблокировавшему не дойдёт — отказ отправки не важен.
    if (declined.ok) {
      await messenger.notify(
        String(request.user_chat_id),
        known === undefined
          ? this.notices.requestRefused()
          : this.notices.requestRefusedClosed(),
      );
    }
    return false;
  }

  private async onMemberChange(change: MemberChange): Promise<boolean> {
    const { user } = change.new_chat_member;
    if (user.is_bot === true || change.from.id === this.spec.bot) return true;
    if (
      !StudentGroupGuard.isIn(change.new_chat_member) ||
      StudentGroupGuard.isIn(change.old_chat_member)
    ) {
      return true;
    }
    const read = await this.read(user.id);
    if (!read.ok) return this.unread(read.error);
    if (read.value !== undefined) return true;

    const newcomer = StudentGroupGuard.newcomerOf(user);
    const removed = await this.spec.messenger.community.exclude(
      this.spec.studentGroup,
      String(user.id),
    );
    await this.tellAboutNewcomer(change.from, newcomer, removed.ok);
    return false;
  }

  /** Добавившему, если он известен, достижим и сообщение дошло; иначе — организаторам. */
  private async tellAboutNewcomer(
    adder: ParsedSender,
    newcomer: GroupNewcomer,
    removed: boolean,
  ): Promise<void> {
    const { peer } = await this.adderPeer(adder, newcomer);
    if (removed && peer !== undefined) {
      if (await this.send(peer, this.notices.removedByAdder(newcomer))) return;
    }
    let message = this.notices.notRemoved(newcomer);
    if (removed) {
      message =
        adder.id === newcomer.id
          ? this.notices.removedSelfJoined(newcomer)
          : this.notices.removedAdderUnreachable(newcomer);
    }
    let delivered = false;
    for (const organizer of await this.spec.organizers.peers()) {
      delivered = (await this.send(organizer, message)) || delivered;
    }
    if (!delivered) {
      this.spec.logger.error(
        'StudentGroupGuard',
        'некому сообщить об удалении участника без аккаунта',
      );
    }
  }

  /**
   * Добавивший: `known` — это известный человек (не сам вошедший, не бот),
   * `peer` — его чат, если личный канал открыт. Сбой чтения — `error` без
   * данных: вошедший уже убран, сообщить должны организаторы.
   */
  private async adderPeer(
    adder: ParsedSender,
    newcomer: GroupNewcomer,
  ): Promise<{ known: boolean; peer?: string }> {
    if (adder.id === newcomer.id || adder.is_bot === true) {
      return { known: false };
    }
    try {
      const read = await this.read(adder.id);
      if (!read.ok) {
        this.unread(read.error);
        return { known: true };
      }
      const person = read.value;
      if (person === undefined) return { known: false };
      return person.user.isDirectChannelReachable()
        ? { known: true, peer: String(adder.id) }
        : { known: true };
    } catch (error) {
      this.spec.logger.error('StudentGroupGuard', 'сбой чтения добавившего', {
        error: error instanceof Error ? error.name : typeof error,
      });
      return { known: true };
    }
  }

  private async send(peer: string, message: Message): Promise<boolean> {
    return (await this.spec.messenger.notify(peer, message)).ok;
  }

  /**
   * Человек недоступен: есть ли у него аккаунт, неизвестно, поэтому его не
   * трогаем. Апдейт обработан здесь — ответ `admits`.
   */
  private unread(error: { readonly code: string }): false {
    this.spec.logger.error('StudentGroupGuard', 'человек не узнан', {
      code: error.code,
    });
    return false;
  }

  /**
   * Человек по telegramId: `UserCaller` или `undefined` — аккаунта нет. Без
   * записи участника — тоже: сервис людей знает его по другому боту, а боту
   * школы он не писал, и написать ему нельзя.
   */
  private async read(
    telegramId: number,
  ): Promise<Result<KnownPerson | undefined, { readonly code: string }>> {
    const read = await this.spec.callers.resolveByTelegramId(
      telegramId,
      Trace.fromRequest({
        requestId: crypto.randomUUID(),
        channel: { name: this.spec.channel },
      }),
    );
    if (!read.ok) return read;
    const caller = read.value;
    return ok(
      caller instanceof UserCaller && caller.user.isMember()
        ? caller
        : undefined,
    );
  }

  private static isIn(member: ParsedMember): boolean {
    return (
      IN_GROUP.includes(member.status) ||
      (member.status === 'restricted' && member.is_member === true)
    );
  }

  private static newcomerOf(user: ParsedSender): GroupNewcomer {
    return {
      id: user.id,
      firstName: user.first_name,
      ...(user.username !== undefined && user.username !== ''
        ? { username: user.username }
        : {}),
    };
  }
}
