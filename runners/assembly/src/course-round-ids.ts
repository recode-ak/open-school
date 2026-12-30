import { DeterministicId } from '@o-scl/be-stream';

/**
 * id круга анкеты желающего и его строки — выводятся, а не выдаются: повтор
 * открытия попадает в тот же круг. Это адреса в данных школы и polis, менять
 * строки нельзя. Приставки у новой попытки и у перенесённой анкеты разные, и id
 * одной другой не достанется.
 *
 * @see ./course-round-ids.test.ts
 */
export class CourseRoundIds {
  private constructor(
    readonly roundId: string,
    /** Строка спрошенного: он в круге один. */
    readonly askedId: string,
  ) {}

  /** Попытка `n` этого человека на этом курсе. */
  static attempt(about: {
    readonly personId: string;
    readonly courseId: string;
    readonly n: number;
  }): CourseRoundIds {
    const { personId, courseId, n } = about;
    const seed = `course-round:${personId}:${courseId}:${n}`;
    const roundId = new DeterministicId(seed).uuid();
    const asked = new DeterministicId(`course-asked:${roundId}`);
    return new CourseRoundIds(roundId, asked.uuid());
  }

  /**
   * Анкета, перенесённая из прежнего модуля. Строка — сам её id: он уже стоит в
   * задаче и в старых кнопках.
   */
  static moved(questionnaireId: string): CourseRoundIds {
    const seed = `moved-questionnaire:${questionnaireId}`;
    const roundId = new DeterministicId(seed).uuid();
    return new CourseRoundIds(roundId, questionnaireId);
  }

  /** Перенесён ли этот круг: у перенесённого id выведен из строки. */
  static isMoved(round: Pick<CourseRoundIds, 'roundId' | 'askedId'>): boolean {
    return CourseRoundIds.moved(round.askedId).roundId === round.roundId;
  }
}
