import { describe, expect, test } from 'bun:test';
import { StepStatus } from './step-status';

// Статус шага у студента — подпись с тем же значком, что у `ProgramMarks`:
// «Пройден», «В процессе», «Закрыт»; у текущего шага не учащейся записи (ушёл,
// закрыта) признак `stopped` из данных экрана — «📍 Остановился здесь» («⏸» —
// только пауза, SC-14).

describe('статус шага в карточке', () => {
  test.each([
    ['completed', '✅ Пройден'],
    ['current', '▶️ В процессе'],
    ['locked', '🔒 Закрыт'],
  ] as const)('%s — «%s»', (status, text) => {
    expect(StepStatus.of(status).text).toBe(text);
  });

  test('текущий шаг не учащейся записи: «📍 Остановился здесь» вместо «▶️ В процессе»', () => {
    const stopped = StepStatus.of('current', true).text;
    expect(stopped.startsWith('📍')).toBe(true);
    const label = (line: string) => line.slice(line.indexOf(' ') + 1);
    expect(label(stopped)).not.toBe(label(StepStatus.of('current').text));
  });

  test('stopped есть, а статус не «текущий»: подпись статуса прежняя', () => {
    expect(StepStatus.of('completed', true).text).toBe('✅ Пройден');
    expect(StepStatus.of('locked', true).text).toBe('🔒 Закрыт');
  });
});
