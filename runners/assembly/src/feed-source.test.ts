import { describe, expect, test } from 'bun:test';
import { HttpFeed } from 'dmg-core/app';
import { feedSource } from './feed-source';

describe('feedSource', () => {
  test.each([undefined, ''])('адреса нет (%p) — шины нет', (url) => {
    expect(feedSource(url)).toBeUndefined();
  });

  test('адрес есть — шина по HTTP', () => {
    expect(feedSource('http://127.0.0.1:4520')).toBeInstanceOf(HttpFeed);
  });

  test.each(['не адрес', '127.0.0.1:4520', 'ftp://127.0.0.1'])(
    'негодный адрес «%s» — отказ с именем переменной',
    (url) => {
      expect(() => feedSource(url)).toThrow('FEED_URL');
    },
  );
});
