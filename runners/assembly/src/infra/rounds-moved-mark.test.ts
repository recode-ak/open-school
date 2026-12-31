import { describe, expect, test } from 'bun:test';
import { useTempDir } from 'dmg-core/testing';
import { RoundsMovedMark } from './rounds-moved-mark';

const tmp = useTempDir('rounds-moved-mark-');
const FILE = 'peer-review/rounds-moved.json';

const MOVED = {
  at: 1798700000000,
  polisUrl: 'http://127.0.0.1:4530',
  numbers: { rounds: 3, reviews: 2, questionnaires: 1, answers: 9 },
};

describe('RoundsMovedMark', () => {
  test('нет — ничего; поставлена — читается, снята — снова нет', async () => {
    const mark = new RoundsMovedMark(tmp().path);
    expect(await mark.read()).toBeUndefined();

    await mark.place(MOVED);
    expect(await mark.read()).toEqual(MOVED);
    expect(mark.path).toBe(tmp().file(FILE));

    await mark.remove();
    expect(await mark.read()).toBeUndefined();
  });

  test('стоит — вторая её не переписывает: миг переноса один', async () => {
    const mark = new RoundsMovedMark(tmp().path);
    await mark.place(MOVED);

    await expect(mark.place({ ...MOVED, at: MOVED.at + 1 })).rejects.toThrow(
      'уже стоит',
    );
    expect(await mark.read()).toEqual(MOVED);
  });

  test('миг переноса: из отметки; без неё в production — исключение, а не «не переносили»', async () => {
    const mark = new RoundsMovedMark(tmp().path);
    await expect(mark.movedAt('production')).rejects.toThrow(tmp().file(FILE));
    expect(await mark.movedAt('development')).toBeUndefined();

    await mark.place(MOVED);
    expect(await mark.movedAt('production')).toBe(MOVED.at);
  });

  test.each(['{', '{}', '{"at":"вчера"}'])(
    'не читается — исключение с путём: %s',
    async (text) => {
      await Bun.write(tmp().file(FILE), text);

      await expect(new RoundsMovedMark(tmp().path).read()).rejects.toThrow(
        tmp().file(FILE),
      );
    },
  );
});
