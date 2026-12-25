import type { OpenSchoolSubject } from '@o-scl/domain/member/contract';
import type { UserView } from '@o-scl/domain/user/contract';
import { type AnyUseCaseDef, CoreErrors, ErrorText, IssueText } from 'dmg-core';
import {
  OperationTools,
  type OperationToolsDeps,
  type ToolCall,
  type ToolResult,
} from 'dmg-core/agent/app';
import * as v from 'valibot';

/** Поле чужого пакета, пометить его нельзя; переименуют — не соберётся. */
const HIDDEN: keyof UserView = 'telegramId';

/**
 * Чтения школы для модели. Номер Telegram не уходит ни из одного, на какой бы
 * глубине он ни стоял; помеченные поля своих агрегатов скрывает пакет. Вход
 * сверяется со схемой до операции: лог операций пишет его как есть, а модель
 * может дописать туда слова человека.
 */
export class SchoolOperationTools extends OperationTools<OpenSchoolSubject> {
  private readonly inputs: ReadonlyMap<string, AnyUseCaseDef['input']>;

  constructor(deps: OperationToolsDeps<OpenSchoolSubject>) {
    super(deps);
    // Имена — как у пакета; разойдутся — вызов ответит «Такого инструмента нет».
    const open = new Set<AnyUseCaseDef>(deps.manifest.operations);
    this.inputs = new Map(
      deps.app.modules.flatMap(({ name, useCases }) =>
        useCases
          .filter((def) => open.has(def))
          .map((def) => [`${name}__${def.name}`, def.input] as const),
      ),
    );
  }

  override async call(call: ToolCall<OpenSchoolSubject>): Promise<ToolResult> {
    const schema = this.inputs.get(call.tool);
    if (schema === undefined) {
      return { text: 'Такого инструмента нет.', refused: true };
    }
    const parsed = v.safeParse(schema, call.input);
    if (!parsed.success) return this.misfit(schema, parsed.issues);
    const result = await super.call({ ...call, input: parsed.output });
    // Отказ — слова человеку, а не записи: JSON там нет.
    if (result.refused) return result;
    const hidden = JSON.parse(result.text, (key, value) =>
      key === HIDDEN ? '[redacted]' : value,
    );
    return { ...result, text: JSON.stringify(hidden) };
  }

  /** Те же слова, что у операции: по ним модель правит вызов. */
  private misfit(
    schema: AnyUseCaseDef['input'],
    issues: readonly v.BaseIssue<unknown>[],
  ): ToolResult {
    const { error } = CoreErrors.INPUT_VALIDATION.err({
      issues: issues.map((issue) => ({
        path: v.getDotPath(issue) ?? '',
        message: IssueText.of(schema, issue),
      })),
    });
    return { text: ErrorText.of(error).toString(), refused: true };
  }
}
