import { join } from 'node:path';
import type { UsersSource } from 'open-users/connect';
import { DATA_FILES } from './data-layout';

/**
 * Откуда школа берёт людей: `url` (`USERS_URL`) есть — сервис `open-users`, нет
 * или пусто — файл людей каталога `dbDir`. `url` обязателен в подписи: вход,
 * забывший про адрес, после переезда молча читал бы не тех людей. `copy` — файл
 * копии на случай сбоя сервиса, свой у каждого процесса; скрипты живут без неё.
 * Функция, а не класс: выбор без состояния, поведение — у `users(…)` пакета.
 */
export function usersSource(
  dbDir: string,
  url: string | undefined,
  copy?: string,
): UsersSource {
  if (url === undefined || url === '') {
    return { people: [], file: join(dbDir, DATA_FILES.user) };
  }
  if (!URL.canParse(url) || !/^https?:$/.test(new URL(url).protocol)) {
    throw new Error(
      `USERS_URL — адрес сервиса людей, http(s)://…, а задано «${url}»`,
    );
  }
  return { url, app: 'open-school', ...(copy === undefined ? {} : { copy }) };
}
