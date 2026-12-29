import { type Feed, HttpFeed } from 'dmg-core/app';

/**
 * Шина, по которой polis сообщает о делах школы: `url` (`FEED_URL`) есть —
 * сервис, нет или пусто — шины нет. Читает её только бот: второй читатель от
 * имени школы забрал бы часть вестей. В production адрес требует конфиг бота.
 * Функция, а не класс: выбор без состояния, поведение — у `HttpFeed` пакета.
 */
export function feedSource(url: string | undefined): Feed | undefined {
  if (url === undefined || url === '') return undefined;
  if (!URL.canParse(url) || !/^https?:$/.test(new URL(url).protocol)) {
    throw new Error(`FEED_URL — адрес шины, http(s)://…, а задано «${url}»`);
  }
  return new HttpFeed({ url });
}
