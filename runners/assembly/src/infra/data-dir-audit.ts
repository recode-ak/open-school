import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { StreamRecordState, StudentRecordState } from '@o-scl/be-stream';
import type { UsersSource } from 'open-users/connect';
import * as v from 'valibot';
import {
  DATA_FILES,
  DATA_MODULES,
  REQUIRED_FILES,
  STREAM_RECORDS_FILE,
  STUDENT_GOAL_REPORTS_FILE,
  STUDENT_RECORDS_FILE,
} from '../data-layout';
import { OldUserRecord } from './old-user-record';

/** Что аудиту нужно от `*ModuleDef`: имя и схема `state` каждого агрегата. */
type AuditedModule = {
  readonly aggregates: readonly {
    readonly name: string;
    readonly state: v.GenericSchema;
  }[];
};

const MODULES: readonly AuditedModule[] = DATA_MODULES;

const FILES: Readonly<Record<string, string>> = DATA_FILES;

/** Вторые файлы агрегатов: `DATA_FILES` держит по одному. Уборка — D-DEBT-80. */
const SECOND_FILES: Readonly<Record<string, string>> = {
  'student-report': STUDENT_GOAL_REPORTS_FILE,
};

/**
 * Школьные половины потоков — не агрегаты, в `DATA_FILES` их нет. Файла нет —
 * потоки ещё не перешли в polis или откатаны; пускать ли бота — дело стража.
 */
const HALVES: readonly (readonly [string, v.GenericSchema])[] = [
  [STREAM_RECORDS_FILE, StreamRecordState],
  [STUDENT_RECORDS_FILE, StudentRecordState],
];

const REQUIRED: ReadonlySet<string> = new Set(
  REQUIRED_FILES.map((name) => DATA_FILES[name]),
);

/**
 * Вид находки: `missing` — нет обязательного файла; `unreadable` — не JSON или не
 * список; `invalid` — запись не по схеме; `empty` — людей ни одного; `old` —
 * записи людей прежнего вида; `twins` — uuid или номер Telegram у двух людей.
 */
export type AuditIssueKind =
  | 'missing'
  | 'unreadable'
  | 'invalid'
  | 'empty'
  | 'old'
  | 'twins';

/** Чем каталог не годен: без `index` — о файле целиком. */
export type AuditIssue = {
  readonly kind: AuditIssueKind;
  readonly file: string;
  /** Сколько записей прежнего вида — только у `old`. */
  readonly count?: number;
  readonly index?: number;
  readonly uuid?: string;
  readonly message: string;
};

export type AuditFile = {
  readonly file: string;
  readonly missing: boolean;
  readonly records: number;
};

export type AuditReport = {
  readonly ok: boolean;
  readonly files: readonly AuditFile[];
  readonly issues: readonly AuditIssue[];
};

/**
 * Годен ли каталог данных — единственное правило о нём: обязательные файлы есть
 * (`REQUIRED_FILES`), люди есть и не прежнего вида, каждая запись каждого файла
 * из `DATA_FILES` — по схеме `state` своего агрегата, как читает repo; у людей —
 * ни двойников, ни лишних полей: иначе `open-users` не прочтёт весь файл. Люди в
 * сервисе (`people` — адрес) — их файла в каталоге нет, и смотреть в него незачем.
 * Школьные половины потоков — если лежат. Находки — в порядке файлов
 * `DATA_MODULES`, люди первыми, половины последними. Не пишет и не бросает.
 * Инварианты уровня repo (`CourseProgramInvariant`) не проверяются.
 */
export class DataDirAudit {
  constructor(
    private readonly dbDir: string,
    private readonly people: UsersSource,
  ) {}

  /** Все файлы или только файлы агрегатов `only`. */
  async run(only?: readonly (keyof typeof DATA_FILES)[]): Promise<AuditReport> {
    const files: AuditFile[] = [];
    const issues: AuditIssue[] = [];
    for (const aggregate of MODULES.flatMap((m) => m.aggregates)) {
      if (only?.every((name) => name !== aggregate.name)) continue;
      const file = FILES[aggregate.name];
      if (file === undefined) {
        issues.push({
          kind: 'missing',
          file: aggregate.name,
          message: 'нет пути в DATA_FILES',
        });
        continue;
      }
      if (file === DATA_FILES.user && 'url' in this.people) continue;
      files.push(this.audit(file, aggregate.state, issues));
      const second = SECOND_FILES[aggregate.name];
      if (second !== undefined) {
        files.push(this.audit(second, aggregate.state, issues));
      }
    }
    if (only === undefined) {
      for (const [file, schema] of HALVES) {
        files.push(this.audit(file, schema, issues));
      }
    }
    return { ok: issues.length === 0, files, issues };
  }

  private audit(
    file: string,
    schema: v.GenericSchema,
    issues: AuditIssue[],
  ): AuditFile {
    const path = join(this.dbDir, file);
    if (!existsSync(path)) {
      if (REQUIRED.has(file)) {
        const message =
          file === DATA_FILES.user
            ? 'нет файла; люди в сервисе — задай USERS_URL'
            : 'нет файла';
        issues.push({ kind: 'missing', file, message });
      }
      return { file, missing: true, records: 0 };
    }
    let rows: unknown;
    try {
      rows = JSON.parse(readFileSync(path, 'utf8'));
    } catch (e) {
      issues.push({
        kind: 'unreadable',
        file,
        message: `не JSON: ${(e as Error).message}`,
      });
      return { file, missing: false, records: 0 };
    }
    if (!Array.isArray(rows)) {
      issues.push({
        kind: 'unreadable',
        file,
        message: 'ожидается массив записей',
      });
      return { file, missing: false, records: 0 };
    }
    rows.forEach((row: unknown, index) => {
      const result = v.safeParse(schema, row);
      if (result.success) return;
      const uuid = DataDirAudit.uuidOf(row);
      issues.push({
        kind: 'invalid',
        file,
        index,
        ...(uuid === undefined ? {} : { uuid }),
        message: result.issues
          .map((i) => `${v.getDotPath(i) ?? '(запись)'}: ${i.message}`)
          .join('; '),
      });
    });
    if (file === DATA_FILES.user) {
      DataDirAudit.auditPeople(rows, schema, issues);
    }
    return { file, missing: false, records: rows.length };
  }

  /**
   * Своё у файла людей: хотя бы один человек, ни одной записи прежнего вида, ни
   * лишних полей, ни двойников. Прежний вид — находка одна: такой файл разбирает
   * переезд, а не школа.
   */
  private static auditPeople(
    rows: readonly unknown[],
    schema: v.GenericSchema,
    issues: AuditIssue[],
  ): void {
    const file = DATA_FILES.user;
    if (rows.length === 0) {
      issues.push({ kind: 'empty', file, message: 'ни одной записи' });
    }
    const count = OldUserRecord.count(rows);
    if (count > 0) {
      const message = `записей прежнего вида: ${count}`;
      issues.push({ kind: 'old', file, count, message });
      return;
    }
    rows.forEach((row, index) => {
      const extra = DataDirAudit.extraFields(schema, row);
      if (extra.length === 0) return;
      const uuid = DataDirAudit.uuidOf(row);
      issues.push({
        kind: 'invalid',
        file,
        index,
        ...(uuid === undefined ? {} : { uuid }),
        message: `лишние поля: ${extra.join(', ')}`,
      });
    });
    DataDirAudit.auditTwins(rows, issues);
  }

  /** Поля, которых нет в разобранной записи; запись не по схеме — уже находка. */
  private static extraFields(schema: v.GenericSchema, row: unknown): string[] {
    const parsed = v.safeParse(schema, row);
    if (!parsed.success) return [];
    const known = Object.keys(parsed.output as object);
    return Object.keys(row as object).filter((field) => !known.includes(field));
  }

  /** Один uuid или номер Telegram у двух записей; сам номер в сообщение не идёт. */
  private static auditTwins(
    rows: readonly unknown[],
    issues: AuditIssue[],
  ): void {
    for (const [field, label] of [
      ['uuid', 'uuid'],
      ['telegramId', 'номер Telegram'],
    ] as const) {
      const first = new Map<unknown, number>();
      rows.forEach((row, index) => {
        const value = (row as Record<string, unknown> | null)?.[field];
        if (value === undefined) return;
        const same = first.get(value);
        if (same === undefined) first.set(value, index);
        else {
          const message = `${label} — тот же, что у записи ${same}`;
          issues.push({ kind: 'twins', file: DATA_FILES.user, index, message });
        }
      });
    }
  }

  private static uuidOf(row: unknown): string | undefined {
    if (typeof row !== 'object' || row === null || !('uuid' in row)) {
      return undefined;
    }
    return typeof row.uuid === 'string' ? row.uuid : undefined;
  }
}
