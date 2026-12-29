import { describe, expect, it } from 'bun:test';
import { testUuid, useTempDir } from 'dmg-core/testing';
import { BegunRecords } from './begun-records';

const STREAM = testUuid('поток');
const STUDENT = testUuid('запись');
const begun = { action: 'drop', at: 1, calledAt: 1 };

const dir = useTempDir('begun-records-');
const put = (name: string, rows: unknown) =>
  Bun.write(dir().file(`streams/${name}-records.json`), JSON.stringify(rows));

describe('BegunRecords', () => {
  it('называет поток и запись с начатым действием', async () => {
    await put('stream', [
      { uuid: STREAM, begun: { ...begun, action: 'launch' } },
      { uuid: testUuid('спокойный') },
    ]);
    await put('student', [
      { uuid: STUDENT, streamId: STREAM, begun },
      { uuid: testUuid('спокойная'), streamId: STREAM },
    ]);

    expect(await new BegunRecords(dir().path).lines()).toEqual([
      `поток ${STREAM}: начато launch`,
      `запись ${STUDENT} потока ${STREAM}: начато drop`,
    ]);
  });

  it('файлов нет — начатого нет; файл не разобран — исключение', async () => {
    expect(await new BegunRecords(dir().path).lines()).toEqual([]);

    await put('student', { rows: [] });

    await expect(new BegunRecords(dir().path).lines()).rejects.toThrow();
  });
});
