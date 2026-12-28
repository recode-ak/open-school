import type { HalfFiles, StreamRows } from '@o-scl/be-stream';
import { HalfRows } from './half-rows';
import type { FilePair } from './streams-switch.types';

/**
 * Прежние файлы, в которые после перехода писала `v0.35.0`: откат заменил бы эту
 * работу содержимым половин. Собранная откатом запись держит версию половины,
 * поэтому повтор оборванного отката помехой не считается.
 */
export class FreshOld {
  constructor(
    private readonly paths: HalfFiles,
    private readonly prior: StreamRows,
  ) {}

  /** Что откат потерял бы и что делать; нечитаемую половину назовёт сам откат. */
  problems([streams = '', students = '']: FilePair): readonly string[] {
    const { streamFile, studentFile } = this.paths;
    const files = [
      { path: streamFile, old: this.prior.streams, half: HalfRows.of(streams) },
      {
        path: studentFile,
        old: this.prior.students,
        half: HalfRows.of(students),
      },
    ].flatMap(({ path, old, half }) => {
      if (half === undefined) return [];
      const rows = new HalfRows(old);
      return [{ path, late: rows.ahead(half), worked: half.ahead(rows) > 0 }];
    });
    const late = files.filter((it) => it.late > 0);
    if (late.length === 0) return [];
    const isBoth = files.some(({ worked }) => worked);
    return [
      ...late.map(
        ({ path, late }) =>
          `${path}: записей свежее, чем в половине, — ${late}`,
      ),
      ...(isBoth
        ? [
            'после перехода писали обе версии: ничего не убирать, разобрать — работа людей и там, и там',
          ]
        : [
            'новую версию не запускали — откат не нужен: data.md, «До шага 7»',
            'запускали — ничего не убирать, разобрать: работа людей может быть и там, и там',
          ]),
    ];
  }
}
