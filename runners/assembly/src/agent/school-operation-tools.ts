import type { OpenSchoolSubject } from '@o-scl/domain/member/contract';
import type { UserView } from '@o-scl/domain/user/contract';
import {
  OperationTools,
  type ToolCall,
  type ToolResult,
} from 'dmg-core/agent/app';

/** Поле чужого пакета, пометить его нельзя; переименуют — не соберётся. */
const HIDDEN: keyof UserView = 'telegramId';

/**
 * Чтения школы для модели: номер Telegram не уходит ни из одного, на какой бы
 * глубине он ни стоял. Помеченные поля своих агрегатов скрывает пакет.
 */
export class SchoolOperationTools extends OperationTools<OpenSchoolSubject> {
  override async call(call: ToolCall<OpenSchoolSubject>): Promise<ToolResult> {
    const result = await super.call(call);
    // Отказ — слова человеку, а не записи: JSON там нет.
    if (result.refused) return result;
    const hidden = JSON.parse(result.text, (key, value) =>
      key === HIDDEN ? '[redacted]' : value,
    );
    return { ...result, text: JSON.stringify(hidden) };
  }
}
