import type { LatestStreams, ReviewStream } from './review-card-streams.types';

/** Больше полисов за одно чтение polis не примет. */
const LIMIT = 100;

/**
 * Потоки, в полисах которых ищут отзывы. Больше предела — последние по старту, и
 * экран об этом говорит (`onlyLatest`).
 *
 * @see ./review-card-streams.test.ts
 */
export class ReviewCardStreams {
  private constructor() {}

  static latest<T extends ReviewStream>(all: readonly T[]): LatestStreams<T> {
    if (all.length <= LIMIT) return { streams: all };
    const streams = [...all]
      .sort((a, b) => b.startDate - a.startDate)
      .slice(0, LIMIT);
    return { streams, onlyLatest: LIMIT };
  }
}
