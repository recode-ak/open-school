import type { OpenSchoolSubject } from '@o-scl/domain/member/contract';
import type { UserView } from '@o-scl/domain/user/contract';
import {
  OperationTools,
  type ToolCall,
  type ToolResult,
} from 'dmg-core/agent/app';

/** Номер человека в Telegram; переименуют поле — не соберётся. */
const HIDDEN: keyof UserView = 'telegramId';

/**
 * Чтения школы для модели. Номер Telegram — не данные школы: в ответе любой
 * операции значение под этим ключом заменено, на какой бы глубине ни стояло.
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
