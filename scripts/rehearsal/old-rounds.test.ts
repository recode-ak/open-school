import { expect, it } from 'bun:test';
import { OLD_ROUND_FILES } from '@o-scl/assembly';
import { useTempDir } from 'dmg-core/testing';
import { OldRounds } from './old-rounds';

const dir = useTempDir('rehearsal-old-');

it('видно, какой прежний файл изменился или появился', async () => {
  const [first = '', second = ''] = Object.values(OLD_ROUND_FILES);
  await Bun.write(dir().file(first), '[]');
  const old = new OldRounds(dir().path);
  await Bun.write(dir().file('прочее.json'), '[]');
  expect(old.changed()).toEqual([]);

  await Bun.write(dir().file(first), '[ ]');
  await Bun.write(dir().file(second), '[]');
  expect(old.changed()).toEqual([first, second]);
});
