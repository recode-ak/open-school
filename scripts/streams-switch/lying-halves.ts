import type { HalfFiles, StreamRows } from '@o-scl/be-stream';
import { HalfRows } from './half-rows';
import type { FilePair } from './streams-switch.types';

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
      // Испорченный файл записей не даёт: он просто другой.
      const half = HalfRows.of(text ?? '');
      const count = half?.ahead(new HalfRows(rows)) ?? 0;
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
}
