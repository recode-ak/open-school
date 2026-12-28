import { CountedNoun } from '@o-scl/fe-app';
import {
  NOT_RECEIVED,
  type ParticipationVo,
  type StreamAchievementKind,
} from '@o-scl/ui';

/**
 * Сводка участия на карточке человека — вместо «достижений»: строка на
 * каждое участие, которое есть, в порядке «студент, ментор, автор», числа со
 * склонением; у автора называются только курсы.
 *
 * @see ./participation-text.test.ts
 */
export class ParticipationText {
  private static readonly STREAMS = CountedNoun.of([
    'поток',
    'потока',
    'потоков',
  ]);
  private static readonly COURSES = CountedNoun.of(['курс', 'курса', 'курсов']);

  private constructor() {}

  /** Строки сводки; участия нет — пусто; о виде из `silent` сервис не ответил. */
  static lines(
    participation: ParticipationVo,
    silent: readonly StreamAchievementKind[] = [],
  ): string[] {
    const { student, mentor, author } = participation;
    const streams = (kind: StreamAchievementKind, count: number | undefined) =>
      silent.includes(kind)
        ? NOT_RECEIVED
        : count !== undefined && ParticipationText.STREAMS.text(count);
    const studied = streams('student', student);
    const led = streams('mentor', mentor);
    const lines: string[] = [];
    if (studied !== false) lines.push(`🎓 Студент: ${studied}`);
    if (led !== false) lines.push(`🧭 Ментор: ${led}`);
    if (author !== undefined) {
      lines.push(`✍️ Автор: ${ParticipationText.COURSES.text(author.courses)}`);
    }
    return lines;
  }
}
