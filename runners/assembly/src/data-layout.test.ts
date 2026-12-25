import { describe, expect, test } from 'bun:test';
import {
  AGENT_USAGE_FILE,
  DATA_FILES,
  DATA_MODULES,
  JOB_RUNS_FILE,
} from './data-layout';

const MODULES = DATA_MODULES;

/** Каталоги верхнего уровня `data/`, которые `scripts/backup.sh` не берёт (`EXCLUDE`). */
const OUTSIDE_BACKUP = [
  'backup',
  'backup-adhoc',
  'oplog',
  'replay',
  'fixtures',
  'sources',
  'fullstack-js',
];

describe('DATA_FILES', () => {
  test('покрыты все агрегаты всех модулей, кроме агрегатов без репозитория', () => {
    const names = MODULES.flatMap((m) => m.aggregates.map((a) => a.name));
    const missing = names.filter((n) => !(n in DATA_FILES));
    expect(missing).toEqual([]);
  });

  test('нет лишних ключей: каждый ключ — имя агрегата какого-то модуля', () => {
    const names = new Set<string>(
      MODULES.flatMap((m) => m.aggregates.map((a) => a.name)),
    );
    expect(Object.keys(DATA_FILES).filter((k) => !names.has(k))).toEqual([]);
  });

  // Бэкап берёт всё в `data/`, кроме перечисленных каталогов: файл агрегата
  // входит в него без правки скрипта, пока лежит в подкаталоге вне списка.
  test('файлы данных лежат в подкаталогах, которые бэкап берёт целиком', () => {
    const outside = [
      ...Object.values(DATA_FILES),
      JOB_RUNS_FILE,
      AGENT_USAGE_FILE,
    ].filter((file) => {
      const [dir, ...rest] = file.split('/');
      return rest.length === 0 || OUTSIDE_BACKUP.includes(dir ?? '');
    });
    expect(outside).toEqual([]);
  });
});
