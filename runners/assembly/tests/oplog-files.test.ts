import { describe, expect, test } from 'bun:test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { useTempDir } from 'dmg-core/testing';
import { OplogFiles } from './oplog-files';

describe('OplogFiles', () => {
  const dir = useTempDir('oplog-files-');

  test('строка, которую приложение ещё дописывает, не читается', async () => {
    mkdirSync(dir().file('oplog'));
    writeFileSync(
      dir().file('oplog', '2026-12-22.jsonl'),
      '{"op":"a"}\n{"op":"b"}\n{"op":"c',
    );

    const records = await new OplogFiles(dir().path).records();
    expect(records.map((r) => r.op)).toEqual(['a', 'b']);
  });

  test('лога ещё нет — пусто', async () => {
    expect(await new OplogFiles(dir().path).lines()).toEqual([]);
  });
});
