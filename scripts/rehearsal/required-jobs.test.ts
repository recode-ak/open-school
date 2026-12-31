import { describe, expect, it } from 'bun:test';
import { REQUIRED_JOBS } from './required-jobs';

describe('REQUIRED_JOBS', () => {
  // Отказ сверки кругов прежде не замечали: список шёл по образцу имени
  it('сверки с polis, задания желаний и отзывов, сводка дел', () => {
    expect([...REQUIRED_JOBS].sort()).toEqual([
      'closeReturnedRounds',
      'openMissedRounds',
      'remindCourseQuestionnaires',
      'remindLastDay',
      'remindTasks',
      'syncCourseRounds',
      'syncOrganizerTasks',
      'syncStreamTasks',
      'syncStudentTasks',
      'syncStudyLessons',
      'tellMissedRounds',
      'tellNightRounds',
    ]);
  });
});
