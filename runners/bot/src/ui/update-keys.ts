import * as v from 'valibot';
import { UPDATE_KEYS_SCHEMA } from './update-keys.const';

type ParsedUpdate = v.InferOutput<typeof UPDATE_KEYS_SCHEMA>;

/**
 * Чистый разбор сырого апдейта: ключ очереди.
 *
 * Не класс: только статические члены (`noStaticOnlyClass`).
 */
export const UpdateKeys = {
  /** Разбор для `chat`: кривой апдейт — `undefined`, без броска. */
  parse(update: unknown): ParsedUpdate | undefined {
    const parsed = v.safeParse(UPDATE_KEYS_SCHEMA, update);
    return parsed.success ? parsed.output : undefined;
  },

  /**
   * Ключ общей очереди: чат сообщения или нажатия, у нажатия без сообщения —
   * отправитель; у апдейта участников группы студентов — `chat.id` этой группы,
   * у апдейта участников прочих групп ключа нет.
   * Личный `my_chat_member` (блокировка и разблокировка бота) — ключ `chat.id`
   * человека: события одного человека идут по порядку.
   */
  chat(update: unknown, studentChat: string): number | undefined {
    const parsed = UpdateKeys.parse(update);
    if (parsed === undefined) return undefined;
    const own = parsed.my_chat_member?.chat;
    if (own?.type === 'private') return own.id;
    const member =
      parsed.chat_member?.chat.id ??
      parsed.my_chat_member?.chat.id ??
      parsed.chat_join_request?.chat.id;
    if (member === undefined) {
      const press = parsed.callback_query;
      return (
        parsed.message?.chat.id ?? press?.message?.chat.id ?? press?.from.id
      );
    }
    return String(member) === studentChat ? member : undefined;
  },
};
