import type { StudentPlace, StudyWork } from '@o-scl/domain/stream/contract';
import { ProgramTitle } from './program-title';

/**
 * Работа дня и место в программе из события — в данные сводки: названия без
 * служебного префикса, как на экранах программы. Общее для сводок студенту и
 * ментору.
 */
export class DayWorkTitles {
  private constructor() {}

  static clean(work: StudyWork): StudyWork {
    const { lessons, projects, lesson, ...effort } = work;
    return {
      ...effort,
      lessons: DayWorkTitles.each(lessons),
      projects: DayWorkTitles.each(projects),
      ...(lesson === undefined ? {} : { lesson: ProgramTitle.clean(lesson) }),
    };
  }

  static place(place: StudentPlace): StudentPlace {
    return place.status === 'lesson'
      ? { ...place, lessonTitle: ProgramTitle.clean(place.lessonTitle) }
      : place;
  }

  private static each({ finished, started }: StudyWork['lessons']) {
    return {
      finished: finished.map(ProgramTitle.clean),
      started: started.map(ProgramTitle.clean),
    };
  }
}
