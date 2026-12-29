import { CountedWord } from './counted-word';

const LESSONS = new CountedWord({
  one: 'урок',
  few: 'урока',
  many: 'уроков',
});
const VERB = new CountedWord({
  one: 'пройден',
  few: 'пройдено',
  many: 'пройдено',
});

/**
 * Сколько уроков пройдено из скольких — словами для polis: «пройден 1 урок
 * из 9».
 *
 * @see ./student-report/program-day-text.test.ts
 */
export class PassedLessons {
  constructor(
    private readonly passed: number,
    private readonly total: number,
  ) {}

  text(): string {
    const { passed, total } = this;
    return `${VERB.form(passed)} ${LESSONS.of(passed)} из ${total}`;
  }
}
