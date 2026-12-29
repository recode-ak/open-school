import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import { TasksMoveCallLine } from './args';

const SCHOOL = testUuid('polis:школа');
const URL = 'http://127.0.0.1:1';
const parsed = (line: string) =>
  new TasksMoveCallLine(line.split(' ').filter(Boolean)).parsed();
const at = `--polis ${URL} --school ${SCHOOL}`;

describe('TasksMoveCallLine', () => {
  it('шаг, адрес, полис школы и файл — в любом порядке', () => {
    expect(parsed(`write --write --file f.json ${at}`)).toEqual({
      ...{ mode: 'write', polisUrl: URL, schoolPolisId: SCHOOL },
      ...{ file: 'f.json', write: true },
    });
    expect(parsed(`plan ${at} --file f.json`)?.write).toBeFalse();
  });

  it('откату файл не нужен', () => {
    expect(parsed(`back ${at} --write`)).toMatchObject({
      ...{ mode: 'back', file: '', write: true },
    });
    expect(parsed(`back ${at} --file f.json`)).toBeUndefined();
  });

  it('счёт только читает: ни файла, ни записи', () => {
    expect(parsed(`count ${at}`)).toMatchObject({
      ...{ mode: 'count', file: '', write: false },
    });
    expect(parsed(`count ${at} --file f.json`)).toBeUndefined();
    expect(parsed(`count ${at} --write`)).toBeUndefined();
  });

  it.each([
    ['шага нет', at],
    ['шаг незнаком', `sync ${at} --file f`],
    ['план с записью', `plan ${at} --file f --write`],
    ['нет файла', `write ${at}`],
    ['нет адреса', `check --school ${SCHOOL} --file f`],
    ['полис школы не uuid', `check --polis ${URL} --school f6ff --file f`],
    ['лишнее слово', `check ${at} --file f --yes`],
    ['адрес дважды', `check ${at} --polis ${URL} --file f`],
    ['у флага нет значения', `check ${at} --file --write`],
  ])('%s — вызов неверен', (_, line) => {
    expect(parsed(line)).toBeUndefined();
  });
});
