import { describe, expect, test } from 'bun:test';
import { TroubleLog } from './trouble-log';

const FEED = '[warn] feed: Список приложений не получен {"app":"x"}';
const REFUSED = '[warn] polis.getPolis: Сервис недоступен: нет ответа';

describe('TroubleLog', () => {
  test('обычные строки не копятся', () => {
    const log = new TroubleLog();
    log.note('bot', 'Бот запущен', []);
    expect([log.fresh, log.known()]).toEqual([[], []]);
  });

  test('известное сосчитано и названо, новое — отдельно и дословно', () => {
    const log = new TroubleLog();
    log.note('bus', FEED, []);
    log.note('bus', FEED, []);
    log.note('polis', '[error] файл не записан', []);
    expect(log.known()).toHaveLength(1);
    expect(log.known()[0]).toContain('bus');
    expect(log.known()[0]).toContain('2');
    expect(log.fresh).toEqual(['polis: [error] файл не записан']);
  });

  test('то же слово у другого процесса — новое', () => {
    const log = new TroubleLog();
    log.note('users', FEED, []);
    expect(log.fresh).toHaveLength(1);
  });

  test('«Сервис недоступен» ждём, только пока polis лежит', () => {
    const log = new TroubleLog();
    log.note('bot', REFUSED, ['polis']);
    expect(log.fresh).toEqual([]);
    log.note('bot', REFUSED, []);
    expect(log.fresh).toEqual([`bot: ${REFUSED}`]);
  });

  test('жалобы на погашенную шину и на polis — известные, только пока их нет', () => {
    const log = new TroubleLog();
    const silent = '[WARN] События издателя polis не приходят';
    const lines = [
      [`${silent}: нет ответа (x)`, 'bus'],
      [`${silent}: остановлен`, 'polis'],
      ["[WARN] Ошибка прогона job 'x': SERVICE_UNAVAILABLE", 'polis'],
    ] as const;
    for (const [line, service] of lines) log.note('bot', line, [service]);
    expect(log.fresh).toEqual([]);
    for (const [line] of lines) log.note('bot', line, []);
    expect(log.fresh).toHaveLength(lines.length);
  });

  test('ошибки среди новых — отдельно: слово error внутри предупреждения не в счёт', () => {
    const log = new TroubleLog();
    log.note('bot', '[2027-01-01] [WARN] [x] отказ {"error":{"code":"X"}}', []);
    log.note('bot', '[2027-01-01] [ERROR] [x] не записан', []);
    log.note('bus', 'error: Cannot find module', []);
    log.note('bot', `[ERROR] ${REFUSED}`, ['polis']);
    expect(log.fresh).toHaveLength(3);
    expect(log.errors).toEqual([
      'bot: [2027-01-01] [ERROR] [x] не записан',
      'bus: error: Cannot find module',
    ]);
  });
});
