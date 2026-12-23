import { describe, expect, test } from 'bun:test';
import { usersSource } from './users-source';

const FILE = { people: [], file: '/данные/users/users.json' };

describe('usersSource', () => {
  test.each([
    { title: 'адреса нет', url: undefined },
    { title: 'адрес пуст', url: '' },
  ])('$title — файл людей каталога; путь копии не нужен', ({ url }) => {
    expect(usersSource('/данные', url)).toEqual(FILE);
    expect(usersSource('/данные', url, '/данные/копия.json')).toEqual(FILE);
  });

  test.each(['http://127.0.0.1:4100', 'https://users.local'])(
    'адрес %s — сервис от имени open-school; копия — только названная',
    (url) => {
      const service = { url, app: 'open-school' };

      expect(usersSource('/данные', url)).toEqual(service);
      expect(usersSource('/данные', url, '/данные/копия.json')).toEqual({
        ...service,
        copy: '/данные/копия.json',
      });
    },
  );

  test.each(['не адрес', '127.0.0.1:4100', 'ftp://127.0.0.1'])(
    'негодный адрес «%s» — отказ с именем переменной',
    (url) => {
      expect(() => usersSource('/данные', url)).toThrow('USERS_URL');
    },
  );
});
