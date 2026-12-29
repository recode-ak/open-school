import { CountedWord } from './counted-word';
import type { StudentStay } from './student/student.state';

const DAYS = new CountedWord({ one: 'день', few: 'дня', many: 'дней' });

/** Почему человек больше не участвует в потоке — словами для polis. */
export class LeavingWords {
  constructor(
    private readonly gone: Pick<
      NonNullable<StudentStay['gone']>,
      'by' | 'idleDays'
    >,
  ) {}

  text(): string {
    const { by, idleDays } = this.gone;
    if (by === 'self') return 'Ушёл сам';
    if (idleDays === undefined) return 'Участие в потоке закончено';
    return `${DAYS.of(idleDays)} без занятий`;
  }
}
