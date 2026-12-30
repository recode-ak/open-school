import { expect, test } from 'bun:test';
import { ReviewCardStreams } from './review-card-streams';

// Потоки, в которых ищут отзывы: polis берёт не больше ста полисов за раз.

const streamsOf = (count: number) =>
  Array.from({ length: count }, (_, n) => ({
    ...{ polisId: `полис ${n}`, startDate: n },
  }));

test('до ста потоков — все, как пришли', () => {
  const given = streamsOf(100);

  expect(ReviewCardStreams.latest(given)).toEqual({ streams: given });
});

test('больше ста — сто последних по старту и признак, что это не все', () => {
  const { streams, onlyLatest } = ReviewCardStreams.latest(streamsOf(101));

  expect(onlyLatest).toBe(100);
  expect(streams).toHaveLength(100);
  expect(streams.map(({ startDate }) => startDate)).not.toContain(0);
  expect(streams[0]?.startDate).toBe(100);
});
