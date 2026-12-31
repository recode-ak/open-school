import { describe, expect, test } from 'bun:test';
import { resolve } from 'node:path';
import {
  AGENT_USAGE_FILE,
  AGENT_WEEK_FILE,
  DATA_FILES,
  DATA_MODULES,
  JOB_RUNS_FILE,
  STUDENT_GOAL_REPORTS_FILE,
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
  'agent-week',
  'web-passes',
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

  // Два агрегата в одном файле затёрли бы записи друг друга.
  test('у каждого агрегата свой файл', () => {
    const files = Object.values(DATA_FILES);
    expect(files.filter((file, i) => files.indexOf(file) !== i)).toEqual([]);
  });

  // Бэкап берёт всё в `data/`, кроме перечисленных каталогов: файл агрегата
  // входит в него без правки скрипта, пока лежит в подкаталоге вне списка.
  test('файлы данных лежат в подкаталогах, которые бэкап берёт целиком', () => {
    const outside = [
      ...Object.values(DATA_FILES),
      JOB_RUNS_FILE,
      AGENT_USAGE_FILE,
      STUDENT_GOAL_REPORTS_FILE,
    ].filter((file) => {
      const [dir, ...rest] = file.split('/');
      return rest.length === 0 || OUTSIDE_BACKUP.includes(dir ?? '');
    });
    expect(outside).toEqual([]);
  });

  test('список исключений — тот же, что в скрипте бэкапа', async () => {
    const script = await Bun.file(
      resolve(import.meta.dir, '../../../scripts/backup.sh'),
    ).text();
    const listed = script.match(/^EXCLUDE=\(\n([\s\S]*?)^\)/m)?.[1] ?? '';
    const excluded = [...listed.matchAll(/^\s*"([^"]+)"/gm)].map(([, d]) => d);
    expect(excluded.toSorted()).toEqual(OUTSIDE_BACKUP.toSorted());
  });

  // Личные вопросы людей: копия в снимке пережила бы удаление файла (D-DEBT-63).
  test('запись недели агента в бэкап не попадает', () => {
    expect(OUTSIDE_BACKUP).toContain(AGENT_WEEK_FILE.split('/')[0] ?? '');
  });
});
