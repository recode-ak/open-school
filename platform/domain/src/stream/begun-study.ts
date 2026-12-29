import type { Timestamp } from 'dmg-core';
import type { StreamAr } from './stream/stream.ar';
import { StreamLaunchDcs } from './stream-launch.dcs';
import type { StreamPolisStep } from './stream-polis.types';
import type { StudentAr } from './student/student.ar';
import { StudentFinishDcs } from './student-finish.dcs';
import { StudyGoalsDcs } from './study-goals.dcs';
import type { StudySource } from './study-goals.types';

/**
 * Учёба, которую меняет начатое действие. В polis она уходит раньше, чем
 * действие запишет школа, поэтому место студента берётся с копии, где действие
 * уже завершено; повтор завершает так же и получает те же шаги.
 *
 * @see ./begun-study.test.ts
 */
export class BegunStudy {
  constructor(private readonly source: Omit<StudySource, 'stream'>) {}

  /** Шаги за начатым действием студента. */
  ofStudent(stream: StreamAr, student: StudentAr): readonly StreamPolisStep[] {
    const after = student.copy();
    new StudentFinishDcs(stream, after).finish();
    return new StudyGoalsDcs({ ...this.source, stream }).bring(after);
  }

  /**
   * Шаги за запуском потока, студент за студентом: по дню записи, затем по id
   * — от порядка зависит, кому из тёзок достанется имя без номера. Поток не
   * запустить — шагов нет: об отказе скажет само действие.
   */
  ofLaunch(
    stream: StreamAr,
    students: readonly StudentAr[],
    { by, at }: { readonly by: string; readonly at: Timestamp },
  ): readonly StreamPolisStep[] {
    const running = stream.copy();
    const after = students.map((it) => it.copy()).sort(BegunStudy.byEnrollment);
    if (!new StreamLaunchDcs(running, after).launch(by, at).ok) return [];
    const goals = new StudyGoalsDcs({ ...this.source, stream: running });
    return after.flatMap((it) => goals.bring(it));
  }

  /**
   * Шаги перед завершением потока: цели ушедших, что остались открыты, —
   * человек вышел прямо в polis или тот отказал закрыть их при уходе. С ними
   * polis не завершит проект потока.
   */
  ofCompletion(
    stream: StreamAr,
    students: readonly StudentAr[],
  ): readonly StreamPolisStep[] {
    const goals = new StudyGoalsDcs({ ...this.source, stream });
    return students
      .filter((it) => !it.isInProgress())
      .flatMap((it) => goals.bring(it));
  }

  /** Id людей, кому шаги заводят цель студента: она названа их именем. */
  static newcomers(
    students: readonly StudentAr[],
    steps: readonly StreamPolisStep[],
  ): readonly string[] {
    const ids = new Set(
      steps
        .filter(({ name }) => name === 'createProject')
        .map(({ study }) => study?.studentId),
    );
    return students
      .filter(({ uuid }) => ids.has(uuid))
      .map((it) => it.view().userId);
  }

  /**
   * Записать студентам, что теперь есть в polis: последний из `done` — принятых
   * им шагов — у каждого помнит всё до него. Возвращает изменённых.
   */
  static link(
    students: readonly StudentAr[],
    done: readonly StreamPolisStep[],
    at: Timestamp,
  ): readonly StudentAr[] {
    return students.filter((student) => {
      const last = done.findLast(
        ({ study }) => study?.studentId === student.uuid,
      );
      if (last?.study === undefined) return false;
      student.linkStudy(last.study.links, at);
      return true;
    });
  }

  private static byEnrollment(a: StudentAr, b: StudentAr): number {
    const from = a.view().enrolledAt - b.view().enrolledAt;
    return from || (a.uuid < b.uuid ? -1 : 1);
  }
}
