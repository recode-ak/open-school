import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as v from 'valibot';
import { DATA_FILES, DATA_MODULES, REQUIRED_FILES } from '../data-layout';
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

const REQUIRED: ReadonlySet<string> = new Set(
  REQUIRED_FILES.map((name) => DATA_FILES[name]),
);

/**
 * Вид находки: `missing` — нет обязательного файла; `unreadable` — не JSON или не
 * список; `invalid` — запись не по схеме; `empty` — людей ни одного; `old` —
 * записи людей прежнего вида.
 */
export type AuditIssueKind =
  | 'missing'
  | 'unreadable'
  | 'invalid'
  | 'empty'
  | 'old';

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
 * из `DATA_FILES` — по схеме `state` своего агрегата, как читает repo. Находки —
 * в порядке файлов `DATA_MODULES`, люди первыми. Не пишет и не бросает.
 * Инварианты уровня repo (`CourseProgramInvariant`) не проверяются.
 */
export class DataDirAudit {
  private readonly dbDir: string;

  constructor(dbDir: string) {
    this.dbDir = dbDir;
  }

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
      files.push(this.audit(file, aggregate.state, issues));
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
        issues.push({ kind: 'missing', file, message: 'нет файла' });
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
    if (file === DATA_FILES.user) DataDirAudit.auditPeople(rows, issues);
    return { file, missing: false, records: rows.length };
  }

  /** Своё у файла людей: хотя бы один человек и ни одной записи прежнего вида. */
  private static auditPeople(
    rows: readonly unknown[],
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
    }
  }

  private static uuidOf(row: unknown): string | undefined {
    if (typeof row !== 'object' || row === null || !('uuid' in row)) {
      return undefined;
    }
    return typeof row.uuid === 'string' ? row.uuid : undefined;
  }
}
