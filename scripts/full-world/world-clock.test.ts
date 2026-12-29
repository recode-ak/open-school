import { describe, expect, test } from 'bun:test';
import { writeFileSync } from 'node:fs';
import { useTempDir } from 'dmg-core/testing';
import { WorldClock } from './world-clock';

const tmp = useTempDir('world-clock-');
const HOUR = 3_600_000;

/** Процесс под часами мира печатает час и по таймеру на 2 часа — «пора». */
const CODE = `
  console.log('сдвиг', Math.round((Date.now() - ${'REAL'}) / ${HOUR}));
  console.log('новая дата', new Date().getTime() === Date.now() || 'почти');
  setTimeout(() => { console.log('пора'); process.exit(0); }, 2 * ${HOUR});
`;

const run = (clock: WorldClock) =>
  Bun.spawn(
    [
      process.execPath,
      ...clock.preload,
      '-e',
      CODE.replace('REAL', String(Date.now())),
    ],
    {
      env: clock.env,
      stdin: 'ignore',
      stdout: 'pipe',
      stderr: 'ignore',
      timeout: 5000,
    },
  );

describe('WorldClock', () => {
  test('процесс живёт по часам мира; перевели за срок — таймер сработал', async () => {
    const clock = new WorldClock(tmp().file('clock.json'), 'Asia/Oral');
    clock.by(24 * HOUR);
    const proc = run(clock);
    const reader = proc.stdout.getReader();
    const first = new TextDecoder().decode((await reader.read()).value);
    expect(first).toContain('сдвиг 24');
    // Писатель застигнут посреди записи: сдвиг прежний, процесс жив
    writeFileSync(clock.file, '{"clockOff');
    await Bun.sleep(120);
    clock.by(3 * HOUR);
    let rest = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      rest += new TextDecoder().decode(value);
    }
    expect(rest).toContain('пора');
    expect(await proc.exited).toBe(0);
  });

  test('until — время школы в день мира, счёт от настоящего', () => {
    const clock = new WorldClock(tmp().file('clock.json'), 'Asia/Oral');
    const today = clock.day();
    clock.by(clock.until(1, '22:00'));
    expect(clock.text()).toContain(`${clock.day()} 22:00`);
    expect(clock.day()).not.toBe(today);
    expect(() => clock.until(0, '09:00')).toThrow('не вперёд');
  });

  test('untilNext — ближайший такой день недели, но не сегодня', () => {
    const clock = new WorldClock(tmp().file('clock.json'), 'Asia/Oral');
    for (const weekday of [0, 3, 6] as const) {
      const before = Date.parse(clock.day());
      clock.by(clock.untilNext(weekday, '10:00'));
      const after = new Date(clock.day());
      expect(after.getUTCDay()).toBe(weekday);
      expect(clock.text()).toContain(' 10:00');
      const days = (after.getTime() - before) / (24 * HOUR);
      expect(days).toBeGreaterThanOrEqual(1);
      expect(days).toBeLessThanOrEqual(7);
    }
  });

  test('файл с другими полями не портит', async () => {
    const file = tmp().file('world.json');
    writeFileSync(file, '{"name":"мир"}');
    new WorldClock(file, 'Asia/Oral').by(HOUR);
    expect(await Bun.file(file).json()).toEqual({
      name: 'мир',
      clockOffsetMs: HOUR,
    });
  });
});
