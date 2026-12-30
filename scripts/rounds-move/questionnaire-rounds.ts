import { CourseRound } from '@o-scl/domain/wish/contract';
import { OldAnswers } from './old-answers';
import { RoundDraft } from './round-draft';
import type {
  Moved,
  MovedClosed,
  OldQuestionnaire,
  RoundPlaces,
} from './rounds-move.types';

/** Вид задачи идущей анкеты: его знают её карточка и старые кнопки. */
const TASK_KIND = 'questionnaire.complete';

/** Почему круг закрыло приложение: в polis это видят все. */
const REASONS = {
  by_user: 'Желающий прервал анкету',
  timeout: 'Анкету долго не продолжали',
} as const;

/**
 * Прежние анкеты желающих — в круги. Вопросы — те, на которые человек отвечал:
 * они лежат в самой записи. Законченная закрыта всеми, прерванная — приложением,
 * с черновиком внутри; идущая открыта, и задача у неё прежняя.
 *
 * @see ./questionnaire-rounds.test.ts
 */
export class QuestionnaireRounds {
  constructor(
    private readonly records: readonly OldQuestionnaire[],
    private readonly places: RoundPlaces,
    private readonly now: number,
  ) {}

  moved(): Moved {
    const each = this.records.map((record) => this.roundOf(record));
    return {
      rounds: each.flatMap(({ rounds }) => rounds),
      refusals: each.flatMap(({ refusals }) => refusals),
    };
  }

  private roundOf(record: OldQuestionnaire): Moved {
    const { uuid: id, status, createdAt: openedAt } = record;
    const { roundId, askedId } = this.places.courseIds(id);
    const { said, missing, problems } = new OldAnswers(record);
    const closed = QuestionnaireRounds.closedOf(record);
    const isDone = status === 'completed';
    const about = {
      input: new CourseRound({
        ...{ roundId, askedId, polisId: this.places.schoolPolisId },
        personId: record.respondentId,
        courseId: record.ownerInfo.courseId,
        questions: record.questionPool.questions,
      }).input(),
      openedAt,
      ...(closed ? { closed } : { task: { kind: TASK_KIND, key: id } }),
      answers:
        said.length > 0 || isDone
          ? [
              {
                askedId,
                said,
                ...(isDone && { finishedAt: record.completedAt }),
              },
            ]
          : [],
    };
    const draft = new RoundDraft(about, this.now);
    const why = [
      ...problems,
      ...(isDone ? missing.map((code) => `${code}: нет ответа`) : []),
      ...draft.issues.map((path) => `polis не примет: ${path}`),
    ];
    return why.length > 0
      ? { rounds: [], refusals: [{ id, why: why.join('; ') }] }
      : { rounds: [{ id, round: draft.round }], refusals: [] };
  }

  /** Прерванную после конца никто не трогал: её день — последняя правка. */
  private static closedOf(record: OldQuestionnaire): MovedClosed | undefined {
    const { status, createdAt, updatedAt, answers } = record;
    if (status === 'in_progress') return undefined;
    if (status === 'completed') return { by: 'all', at: record.completedAt };
    const days = answers.map(({ answeredAt }) => answeredAt);
    const at = updatedAt ?? Math.max(createdAt, ...days);
    return { by: 'app', at, reason: REASONS[record.abandonReason] };
  }
}
