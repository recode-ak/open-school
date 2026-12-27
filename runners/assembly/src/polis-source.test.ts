import { describe, expect, test } from 'bun:test';
import { polisSource } from './polis-source';

describe('polisSource', () => {
  test.each([
    { title: 'адреса нет', url: undefined },
    { title: 'адрес пуст', url: '' },
  ])('$title — polis в памяти, компаний нет', ({ url }) => {
    expect(polisSource(url)).toEqual({ companies: [], app: 'open-school' });
  });

  test.each(['http://127.0.0.1:4530', 'https://polis.local'])(
    'адрес %s — сервис от имени open-school',
    (url) => {
      expect(polisSource(url)).toEqual({ url, app: 'open-school' });
    },
  );

  test.each(['не адрес', '127.0.0.1:4530', 'ftp://127.0.0.1'])(
    'негодный адрес «%s» — отказ с именем переменной',
    (url) => {
      expect(() => polisSource(url)).toThrow('POLIS_URL');
    },
  );
});
