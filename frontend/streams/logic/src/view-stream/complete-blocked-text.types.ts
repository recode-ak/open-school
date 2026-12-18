/**
 * Кто мешает завершить поток — форма `completionBlockers` ответа `getStream`
 * и состав из отказа `STUDENTS_IN_PROGRESS`: без итога (`userId`) и число
 * ждущих заявок.
 */
export type CompletionBlockers = {
  readonly withoutOutcome: readonly string[];
  readonly requests: number;
};
