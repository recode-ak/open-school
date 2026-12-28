import type { HalfFiles, StreamRows } from '@o-scl/be-stream';
import type { FilePair, HalfRow } from './streams-switch.types';

/**
 * Лежащие половины против тех, что переход собрал бы из прежних файлов сейчас.
 * Другие — либо `v0.35.0` писала после перехода, и половины устарели, либо новая
 * версия уже работала, и в них работа людей: убирать можно только первые.
 */
export class LyingHalves {
  constructor(
    private readonly paths: HalfFiles,
    private readonly prior: StreamRows,
  ) {}

  /** Отличия и что с ними делать; файла нет — отличия нет. */
  problems(
    [streams, students]: FilePair,
    built: readonly [string, string],
  ): readonly string[] {
    const { streamFile, studentFile } = this.paths;
    const files = [
      { path: streamFile, text: streams, rows: this.prior.streams },
      { path: studentFile, text: students, rows: this.prior.students },
    ];
    const other = files.filter(
      ({ text }, i) => text !== undefined && text !== built[i],
    );
    if (other.length === 0) return [];
    const worked = other.flatMap(({ path, text, rows }) => {
      const count = LyingHalves.newer(text, rows);
      return count === 0
        ? []
        : [`${path}: записей свежее, чем в прежних файлах, — ${count}`];
    });
    if (worked.length > 0) {
      return [
        ...worked,
        'новая версия уже работала: половин не трогать, в них работа людей. Назад — data.md, «После шага 7»',
      ];
    }
    return [
      ...other.map(
        ({ path }) => `${path} — не то, что переход собрал бы сейчас`,
      ),
      'новую версию ещё не запускали — убери половины в сторону и повтори переход: data.md, «До шага 7»',
      'уже запускали — половин не трогать: в них работа людей. Назад — data.md, «После шага 7»',
    ];
  }

  /** Сколько записей половины моложе прежних или в прежних их нет. */
  private static newer(
    text: string | undefined,
    prior: readonly HalfRow[],
  ): number {
    const known = new Map(prior.map((it) => [it.uuid, it]));
    return LyingHalves.rows(text).filter((it) => {
      const was = known.get(it.uuid);
      if (was === undefined) return true;
      return (
        it.updatedAt > was.updatedAt || (it.version ?? 0) > (was.version ?? 0)
      );
    }).length;
  }

  /** Испорченный файл записей не даёт: он просто другой. */
  private static rows(text: string | undefined): readonly HalfRow[] {
    try {
      const rows: unknown = JSON.parse(text ?? '');
      return Array.isArray(rows) ? rows.filter((it) => it !== null) : [];
    } catch {
      return [];
    }
  }
}
