import type { OpenPolisSource } from 'open-polis/connect';

/**
 * Где школа держит полисы потоков: `url` (`POLIS_URL`) есть — сервис
 * `open-polis`, нет или пусто — память процесса; компании в неё сборка заносит
 * по файлам каталога (`PolisExamples`). Скрипты адрес не
 * передают: в живой polis пишет только бот; исключение — разовый перенос с
 * адресом во флаге (D-OS-27). В production память не годится —
 * адрес требует конфиг бота. Функция, а не класс: выбор без состояния,
 * поведение — у `polis(…)` и `projects(…)` пакета.
 */
export function polisSource(url: string | undefined): OpenPolisSource {
  if (url === undefined || url === '') {
    return { companies: [], app: 'open-school' };
  }
  if (!URL.canParse(url) || !/^https?:$/.test(new URL(url).protocol)) {
    throw new Error(`POLIS_URL — адрес polis, http(s)://…, а задано «${url}»`);
  }
  return { url, app: 'open-school' };
}
