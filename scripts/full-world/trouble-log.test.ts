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

  test('шина умолкла, пока лежит, — известное, сама по себе — новое', () => {
    const log = new TroubleLog();
    const silent = '[WARN] События издателя polis не приходят: нет ответа (x)';
    log.note('bot', silent, ['bus']);
    expect(log.fresh).toEqual([]);
    log.note('bot', silent, []);
    expect(log.fresh).toHaveLength(1);
  });

  test('шина без списка приложений знает только имя школы', () => {
    const log = new TroubleLog();
    const line = (app: string) =>
      `[warn] Приложение ${app} ещё не подключалось`;
    log.note('bus', line('open-school'), []);
    expect(log.fresh).toEqual([]);
    log.note('bus', line('open-shcool'), []);
    expect(log.fresh).toHaveLength(1);
  });

  test('polis попрощался с шиной — известное, только когда его погасил мир', () => {
    const log = new TroubleLog();
    const bye = '[WARN] События издателя polis не приходят: остановлен';
    log.note('bot', bye, ['polis']);
    expect(log.fresh).toEqual([]);
    log.note('bot', bye, []);
    expect(log.fresh).toHaveLength(1);
  });

  test('задание не достучалось до polis — известное, только пока он лежит', () => {
    const log = new TroubleLog();
    const line =
      "[WARN] Ошибка прогона job 'syncStreamTasks': SERVICE_UNAVAILABLE";
    log.note('bot', line, ['polis']);
    expect(log.fresh).toEqual([]);
    log.note('bot', line, []);
    expect(log.fresh).toHaveLength(1);
  });
});
