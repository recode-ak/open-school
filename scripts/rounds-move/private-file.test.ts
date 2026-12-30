import { describe, expect, it } from 'bun:test';
import { readdir, stat } from 'node:fs/promises';
import { useTempDir } from 'dmg-core/testing';
import { PrivateFile } from './private-file';

const dir = useTempDir('private-file-');
const names = () => readdir(dir().path);

/** Запись, которую оборвали посреди файла. */
async function* torn(): AsyncGenerator<string> {
  yield '{ "rounds": [';
  throw new Error('место кончилось');
}

describe('PrivateFile', () => {
  it('записан целиком, права 600, рядом ничего не осталось', async () => {
    const path = dir().file('rounds.json');
    await new PrivateFile(path).write('слова');

    expect(await Bun.file(path).text()).toBe('слова');
    expect((await stat(path)).mode & 0o777).toBe(0o600);
    expect(await names()).toEqual(['rounds.json']);
  });

  it('обрыв записи не оставляет ни файла, ни куска; повтор проходит', async () => {
    const path = dir().file('rounds.json');
    const file = new PrivateFile(path);

    await expect(file.write(torn())).rejects.toThrow('место кончилось');
    expect(await names()).toEqual([]);

    await file.write('слова');
    expect(await Bun.file(path).text()).toBe('слова');
  });

  it('готовый файл не тронут; кусок убитого запуска убран', async () => {
    const path = dir().file('rounds.json');
    await Bun.write(path, 'прежний');
    await Bun.write(`${path}.part`, 'кусок');

    const again = new PrivateFile(path).write('новый');
    await expect(again).rejects.toThrow('EEXIST');
    expect(await Bun.file(path).text()).toBe('прежний');
    expect(await names()).toEqual(['rounds.json']);
  });
});
