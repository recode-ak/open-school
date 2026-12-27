import { expect, it } from 'bun:test';
import { StreamAr } from './stream/stream.ar';
import { stored } from './stream/stream.fixture';
import { StreamNumbersDqs } from './stream-numbers.dqs';

const stream = (number?: number) =>
  StreamAr.restore(
    stored('enrollment', number === undefined ? {} : { number }),
  );

it('в polis идёт поток с номером, какого в школе больше нет ни у кого', () => {
  const streams = [stream(7), stream(8), stream(8), stream()];
  const numbers = new StreamNumbersDqs(streams);
  expect(streams.map((it) => numbers.gapOf(it)?.kind)).toEqual([
    undefined,
    'same_number',
    'same_number',
    'no_number',
  ]);
});
