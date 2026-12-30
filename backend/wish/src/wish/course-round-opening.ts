import type {
  GetRoundUcDef,
  ListRoundProgressUcDef,
  OpenRoundUcDef,
} from '@o-scl/domain/questionnaires/contract';
import {
  type CourseQuestion,
  CourseRound,
  CourseRoundDqs,
  OpenCourseRoundsDqs,
} from '@o-scl/domain/wish';
import {
  CoreErrors,
  type InputOf,
  type OutputOf,
  ok,
  type Result,
  type UseCaseErrorOf,
} from 'dmg-core';

/** Кто начинает анкету, на какой курс и о чём спросить. */
type Start = {
  readonly personId: string;
  readonly courseId: string;
  readonly questions: readonly CourseQuestion[];
  /** Сколько желаний на этот курс у человека уже было. */
  readonly pastWishes: number;
};

/** Анкета в polis: круг и строка спрошенного. */
type CourseAnketa = { readonly roundId: string; readonly askedId: string };

/** id попытки `n` этого человека на этом курсе. */
export type CourseRoundIdsOf = (attempt: {
  readonly personId: string;
  readonly courseId: string;
  readonly n: number;
}) => CourseAnketa;

type Refusal = UseCaseErrorOf<
  typeof ListRoundProgressUcDef | typeof OpenRoundUcDef | typeof GetRoundUcDef
>;

/** Чем открывает тот, кто зовёт: его вызовы polis, id из ключей, полис школы. */
type Port = {
  progress(): Promise<Result<OutputOf<typeof ListRoundProgressUcDef>, Refusal>>;
  openRound(
    input: InputOf<typeof OpenRoundUcDef>,
  ): Promise<Result<OutputOf<typeof OpenRoundUcDef>, Refusal>>;
  getRound(
    roundId: string,
  ): Promise<Result<OutputOf<typeof GetRoundUcDef>, Refusal>>;
  readonly idsOf: CourseRoundIdsOf;
  readonly polisId: string;
};

/** Попыток подряд без записанного желания больше не бывает: это сбой, а не человек. */
const MAX_ATTEMPTS = 10;

/**
 * Анкета желающего в polis: своя открытая есть — она, нет — новый круг. id
 * выведены из человека, курса и номера попытки, поэтому после потерянного ответа
 * повтор попадает в тот же круг. Круг попытки уже закрыт (желание тогда не
 * записалось) — следующий номер.
 *
 * @see ./course-round-opening.test.ts
 */
export class CourseRoundOpening {
  constructor(private readonly port: Port) {}

  async open(start: Start): Promise<Result<CourseAnketa, Refusal>> {
    const { personId, courseId, questions, pastWishes } = start;
    const progress = await this.port.progress();
    if (!progress.ok) return progress;
    const known = new OpenCourseRoundsDqs(progress.value.items).of(
      personId,
      courseId,
    );
    if (known) {
      return ok({ roundId: known.roundId, askedId: known.askedId });
    }

    for (let i = 1; i <= MAX_ATTEMPTS; i++) {
      const { roundId, askedId } = this.port.idsOf({
        ...{ personId, courseId, n: pastWishes + i },
      });
      const round = new CourseRound({
        ...{ roundId, askedId, polisId: this.port.polisId },
        ...{ personId, courseId, questions },
      });
      const opened = await this.port.openRound(round.input());
      if (!opened.ok) return opened;
      if (opened.value.opened) return ok({ roundId, askedId });

      const existing = await this.port.getRound(roundId);
      if (!existing.ok) return existing;
      if (!new CourseRoundDqs(existing.value).isClosed()) {
        return ok({ roundId, askedId });
      }
    }
    return CoreErrors.SERVER_INTERNAL.err();
  }
}
