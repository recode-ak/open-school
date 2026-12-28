import type { StudyWork } from '@o-scl/domain/stream/contract';
import type { DayWork } from '@o-scl/ui';
import { ProgramTitle } from './program-title';

/**
 * Работа дня из события — в данные сводки: названия уроков и проектов без
 * служебного префикса, как на экранах программы. Общая для сводок студенту и
 * ментору.
 */
export class DayWorkTitles {
  private constructor() {}

  static clean(work: StudyWork): DayWork {
    const { lessons, projects, lesson, ...effort } = work;
    return {
      ...effort,
      lessons: DayWorkTitles.each(lessons),
      projects: DayWorkTitles.each(projects),
      ...(lesson === undefined ? {} : { lesson: ProgramTitle.clean(lesson) }),
    };
  }

  private static each({ finished, started }: StudyWork['lessons']) {
    return {
      finished: finished.map(ProgramTitle.clean),
      started: started.map(ProgramTitle.clean),
    };
  }
}
