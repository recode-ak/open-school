import type { ContentSnapshot } from '@o-scl/domain/course/contract';
import { StreamAr, StudentAr, type StudentState } from '@o-scl/domain/stream';
import type { Timestamp } from 'dmg-core';

type StudyLinks = ReturnType<StudentAr['study']>;
type Step = StudentState['steps'][number];
type Stays = NonNullable<StudentState['stays']>;

/** Каким студент был в один момент учёбы; ссылки на polis добавляет тот, кто проигрывает. */
type Moment = Pick<StudentState, 'status' | 'steps' | 'currentStepId'> & {
  readonly stays: Stays;
};

/**
 * Учёба записи моментами: выдан шаг, ушёл, вернулся, как есть сейчас. По ним
 * правила учёбы (`StudyGoalsDcs`) сами говорят, что завести и закрыть.
 *
 * Шаги — по программе, а не по времени: добавленный позже шаг проходят уже из
 * следующего проекта, и по времени вышли бы вторая цель и второй такой же урок.
 */
export class PastMoments {
  readonly stream: StreamAr;
  private readonly state: StudentState;
  private readonly steps: readonly Step[];

  constructor(stream: StreamAr, student: StudentAr) {
    this.state = { ...student.view(), stays: [...student.stays()] };
    const order = new Map(
      PastMoments.stepIds(stream.view().contentSnapshot).map(
        (stepId, i) => [stepId, i] as const,
      ),
    );
    const placeOf = ({ stepId }: Step) => order.get(stepId) ?? order.size;
    this.steps = this.state.steps.toSorted((a, b) => placeOf(a) - placeOf(b));
    this.stream = StreamAr.restore({
      ...stream.view(),
      // Завершённый поток целей уже не открывает, а тогда — открывал
      status: 'active',
      contentSnapshot: this.passedProgram(stream.view().contentSnapshot),
    });
  }

  /** Что мешает проиграть учёбу. */
  problems(): readonly string[] {
    const { uuid } = this.state;
    return this.steps.flatMap(({ stepId, status, completedAt }, i) => {
      if (!this.stream.hasStep(stepId)) {
        return [`${uuid}: шага нет в программе — ${stepId}`];
      }
      if (status !== 'completed') {
        return i === this.steps.length - 1
          ? []
          : [`${uuid}: шаг не закончен, а следующий выдан — ${stepId}`];
      }
      return completedAt === undefined
        ? [`${uuid}: у пройденного шага нет дня — ${stepId}`]
        : [];
    });
  }

  /** Шаги урока, которые у студента были. */
  stepIdsOf(lessonId: string): readonly string[] {
    const { contentSnapshot } = this.stream.view();
    const lessons = contentSnapshot.flatMap((project) => project.lessons);
    return lessons.find((it) => it.lessonId === lessonId)?.stepIds ?? [];
  }

  /** Состояния по порядку; `links` спрашивают перед каждым. */
  *all(links: () => StudyLinks): Generator<StudentAr> {
    for (const moment of this.moments()) yield this.at(moment, links());
    yield this.at({ ...this.state, stays: this.state.stays ?? [] }, links());
  }

  private *moments(): Generator<Moment> {
    let turn = 0;
    for (const i of this.steps.keys()) {
      yield this.studying(i, turn);
      for (
        let goneAt = this.goneDuring(i, turn);
        goneAt !== undefined;
        goneAt = this.goneDuring(i, turn)
      ) {
        const studied = this.studying(i, turn, goneAt);
        yield { ...studied, status: 'abandoned', stays: this.stays(turn) };
        turn += 1;
        yield this.studying(i, turn, goneAt);
      }
    }
  }

  /** Выдан `i`-й шаг, идёт `turn`-й период; `at` — к этому дню шаг мог быть пройден. */
  private studying(i: number, turn: number, at = 0): Moment {
    const step = this.steps[i] as Step;
    const { stepId, issuedAt, completedAt = Number.POSITIVE_INFINITY } = step;
    const current: Step =
      completedAt <= at ? step : { stepId, issuedAt, status: 'issued' };
    return {
      status: 'active',
      currentStepId: stepId,
      steps: [...this.steps.slice(0, i), current],
      stays: this.stays(turn).map((it, n) =>
        n === turn ? { ...it, gone: undefined } : it,
      ),
    };
  }

  /** Когда ушли на `i`-м шаге из `turn`-го периода, чтобы потом вернуться. */
  private goneDuring(i: number, turn: number): Timestamp | undefined {
    const stays = this.state.stays ?? [];
    const gone = stays[turn]?.gone;
    if (gone === undefined || turn >= stays.length - 1) return undefined;
    const isLast = i === this.steps.length - 1;
    const end = this.steps[i]?.completedAt ?? gone.at;
    return isLast || end > gone.at ? gone.at : undefined;
  }

  private stays(turn: number): Stays {
    return (this.state.stays ?? []).slice(0, turn + 1);
  }

  private at(moment: Moment, { goals, lesson }: StudyLinks): StudentAr {
    const { lesson: _, ...state } = this.state;
    return StudentAr.restore({
      ...state,
      ...moment,
      steps: [...moment.steps],
      goals: [...goals],
      ...(lesson && { lesson }),
    });
  }

  /**
   * Программа без шагов, которых студент не видел, хотя ушёл дальше: их
   * добавили позже, и урок без них пройден, а не брошен.
   */
  private passedProgram(program: ContentSnapshot): ContentSnapshot {
    const own = new Set(this.steps.map(({ stepId }) => stepId));
    const all = PastMoments.stepIds(program);
    const last = all.findLastIndex((stepId) => own.has(stepId));
    const missed = new Set(
      all.slice(0, last + 1).filter((stepId) => !own.has(stepId)),
    );
    return program.map((project) => ({
      ...project,
      lessons: project.lessons.map((lesson) => ({
        ...lesson,
        stepIds: lesson.stepIds.filter((stepId) => !missed.has(stepId)),
      })),
    }));
  }

  private static stepIds(program: ContentSnapshot): readonly string[] {
    return program.flatMap(({ lessons }) =>
      lessons.flatMap(({ stepIds }) => stepIds),
    );
  }
}
