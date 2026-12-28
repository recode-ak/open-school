import type { StudyPastCall } from '@o-scl/be-stream';
import {
  GetProjectUcDef,
  ListNestedGoalsUcDef,
  ListProjectsUcDef,
  ListTasksUcDef,
} from '@o-scl/domain/projects/contract';
import type { DomainError, OutputOf, Result } from 'dmg-core';
import type {
  CallGoals,
  SeenGoal,
  SeenLesson,
  SeenStudy,
} from './study-past.types';

const LESSON = 'study.lesson';

type Closed = NonNullable<OutputOf<typeof GetProjectUcDef>['closed']>;

/** Учёба, какой её отдаёт polis. Не прочитал — исключение: гадать нельзя. */
export class PolisStudy {
  constructor(private readonly call: CallGoals) {}

  /** Верхние цели полисов: id и имена. */
  async tops(polisIds: readonly string[]) {
    const tops = new Map<
      string,
      readonly { readonly projectId: string; readonly name: string }[]
    >();
    for (const polisId of polisIds) {
      const res = await this.call(ListProjectsUcDef, { polisId });
      tops.set(polisId, PolisStudy.read(res, 'цели полиса', polisId));
    }
    return tops;
  }

  /** Всё, что polis хранит на месте этих вызовов. */
  async seen(calls: readonly StudyPastCall[]): Promise<SeenStudy> {
    const polisIds = PolisStudy.polisIds(calls);
    const own = new Set(
      calls.flatMap(({ uc, input }) =>
        uc === 'importGoal' && input.goalId === undefined
          ? [input.projectId]
          : [],
      ),
    );
    const goals: SeenGoal[] = [];
    const lessons: SeenLesson[] = [];
    for (const [polisId, tops] of await this.tops(polisIds)) {
      for (const { projectId } of tops) {
        if (own.has(projectId)) goals.push(await this.top(projectId));
      }
      goals.push(...(await this.nested(polisId)));
      lessons.push(...(await this.lessons(polisId)));
    }
    return { goals, lessons };
  }

  static polisIds(calls: readonly StudyPastCall[]): readonly string[] {
    return [
      ...new Set(
        calls.flatMap(({ uc, input }) =>
          uc === 'importGoal' ? [input.polisId] : [],
        ),
      ),
    ];
  }

  private async top(projectId: string): Promise<SeenGoal> {
    const res = await this.call(GetProjectUcDef, { projectId });
    const it = PolisStudy.read(res, 'цель', projectId);
    return {
      projectId,
      name: it.name,
      result: it.result,
      managerId: it.manager.personId,
      ...PolisStudy.day(it.happened),
      ...PolisStudy.closed(it.state, it.closed),
    };
  }

  private async nested(polisId: string): Promise<readonly SeenGoal[]> {
    const res = await this.call(ListNestedGoalsUcDef, { polisId });
    const rows = PolisStudy.read(res, 'вложенные цели', polisId);
    return rows.map((it) => ({
      projectId: it.projectId,
      goalId: it.goalId,
      name: it.name,
      result: it.result,
      managerId: it.manager.personId,
      ...PolisStudy.day(it.happened),
      // Выполненная вложенная обязана дойти до конца и ходом
      ...PolisStudy.closed(
        it.state === 'completed' && it.step !== 'done'
          ? `completed, а ход ${it.step}`
          : it.state,
        it.closed,
      ),
    }));
  }

  private async lessons(polisId: string): Promise<readonly SeenLesson[]> {
    const res = await this.call(ListTasksUcDef, { polisId });
    const rows = PolisStudy.read(res, 'задачи', polisId);
    return rows.flatMap(({ app, goal, text, people, state, ...it }) => {
      if (app?.kind !== LESSON) return [];
      const to = it.closed?.happened?.day;
      return [
        {
          goalId: goal?.projectId ?? '',
          key: app.key,
          text,
          personId: people?.map(({ person }) => person.personId).join() ?? '',
          from: it.happened?.day ?? PolisStudy.utcDay(app.since),
          ...(state !== 'open' && { outcome: state }),
          ...(to !== undefined && { to }),
        },
      ];
    });
  }

  static utcDay(at: number): string {
    return new Date(at).toISOString().slice(0, 10);
  }

  private static day(happened: { readonly day: string } | undefined) {
    return happened && { day: happened.day };
  }

  private static closed(outcome: string, closed: Closed | undefined) {
    if (closed === undefined) return undefined;
    const { happened, words, reason } = closed;
    const text = words?.text ?? reason?.text;
    return {
      closed: {
        outcome,
        ...PolisStudy.day(happened),
        ...(text !== undefined && { words: text }),
      },
    };
  }

  private static read<T>(
    res: Result<T, DomainError>,
    what: string,
    id: string,
  ): T {
    if (res.ok) return res.value;
    throw new Error(`polis не отдал ${what} ${id}: ${res.error.code}`);
  }
}
