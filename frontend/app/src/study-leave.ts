import type { StudyLeaveKind } from './study-leave.types';

/**
 * Как ушёл ушедший — одно место для всех модулей фронта: строки состояния
 * записи, «Моя учёба», экран итога. Признаки исхода записи отдаёт домен
 * (`StudentView.outcome.signs`); «не начинал» на вывод не влияет.
 *
 * @see ./study-leave.test.ts
 */
export class StudyLeave {
  private static readonly KINDS: Readonly<
    Partial<Record<string, StudyLeaveKind>>
  > = {
    left_voluntarily: 'self',
    stopped_studying: 'stopped',
  };

  private constructor() {}

  /** Признаки исхода записи → как ушёл; признака ухода нет (прежняя запись без причины или запись не в уходе) — `undefined`. */
  static of(signs: readonly string[]): StudyLeaveKind | undefined {
    return signs
      .map((sign) => StudyLeave.KINDS[sign])
      .find((kind) => kind !== undefined);
  }
}
