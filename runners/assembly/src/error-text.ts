import { TokenMask } from './token-mask';

/** Строка от `read`; чужой геттер или своя печать ошибки бросили — `spare`. */
const safely = (read: () => string, spare: string): string => {
  try {
    return read();
  } catch {
    return spare;
  }
};

/** Что за значение. Текст `AggregateError` — здесь: Bun печатает только вложенные. */
const kindOf = (value: unknown): string => {
  if (value instanceof AggregateError) return `${value.name}: ${value.message}`;
  if (value instanceof Error) return value.name;
  return value === null ? 'null' : typeof value;
};

/**
 * Ошибка целиком для лога: вид, затем печать Bun со стеком, полями и причиной,
 * без токена бота. Сама не бросает: запись о сбое важнее его подробностей.
 * Не класс: только статический член (`noStaticOnlyClass`).
 */
export const ErrorText = {
  of(value: unknown): string {
    const kind = safely(() => kindOf(value), 'ошибка');
    const print = safely(() => Bun.inspect(value), 'подробности не печатаются');
    return TokenMask.hide(`${kind}\n${print}`);
  },
} as const;
