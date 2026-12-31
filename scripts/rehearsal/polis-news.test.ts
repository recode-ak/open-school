import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { join } from 'node:path';
import { SCHOOL_APP, TaskNoticeEvents } from '@o-scl/domain/projects/contract';
import { ok } from 'dmg-core';
import {
  ConsoleLogger,
  FeedReader,
  InProcEventBus,
  JsonFile,
  MemoryFeed,
} from 'dmg-core/app';
import { TempDir, testTrace, testUuid } from 'dmg-core/testing';
import { polisEvents } from 'open-polis/connect';
import { POLIS_FEED_FILE } from '../../runners/assembly/src/data-layout';
import { PolisNews } from './polis-news';

// Вести polis о закрытых делах бот обязан получить все: и первую, как бы поздно
// он ни дошёл до шины. Читатель здесь — настоящий, dmg-core.

const TIMES = { connectMs: 300, pollMs: 5 };

let tmp: TempDir;
let feed: MemoryFeed;
let run: string;

beforeEach(() => {
  tmp = TempDir.create('rehearsal-polis-news-');
  feed = new MemoryFeed({ clock: Date.now });
  run = crypto.randomUUID();
});
afterEach(() => tmp.dispose());

/** Партия polis; пустая — отметка «жив, отдавать нечего». */
const send = (...tasks: string[]) =>
  feed.send(polisEvents.name, {
    run,
    events: tasks.map((name) => ({
      from: polisEvents.name,
      envelope: {
        ...TaskNoticeEvents.settled.make({
          ...{ app: SCHOOL_APP, taskId: testUuid(name), outcome: 'expired' },
          ...{ polisId: testUuid('полис'), kind: 'вид', key: name },
        }),
        ...{ eventId: crypto.randomUUID(), occurredAt: Date.now() },
        aggregateId: testUuid(name),
        ...testTrace().toEnvelope(),
      },
      to: { app: SCHOOL_APP },
    })),
  });

/** Ключи дел, о закрытии которых узнал бот, запущенный сейчас. */
const heard = async (): Promise<string[]> => {
  const logger = new ConsoleLogger();
  const bus = new InProcEventBus(logger);
  const keys: string[] = [];
  bus.subscribe(TaskNoticeEvents.settled, async ({ payload }) => {
    keys.push(String(payload.key));
  });
  const reader = new FeedReader({
    app: SCHOOL_APP,
    api: { defs: [], reactionsTo: () => [], react: async () => ok() },
    context: { bus, logger, clock: Date.now },
    feed,
    publishers: [
      {
        ...polisEvents,
        progress: new JsonFile(join(tmp.path, POLIS_FEED_FILE)),
        resync: async () => ok(),
      },
    ],
  });
  await reader.catchUp();
  return keys;
};

const place = () => new PolisNews(feed, TIMES).placeIn(tmp.path);

describe('PolisNews: место бота на пустой шине', () => {
  it('весть раньше первого чтения бота доходит: место занято до его запуска', async () => {
    await send();
    const placed = place();
    await Bun.sleep(20);
    await send();
    await placed;

    await send('закрыто заданием бота');

    expect(await heard()).toEqual(['закрыто заданием бота']);
  });

  it('накопленное до прогона бот не слышит, хотя polis отдаёт его частями и не сразу', async () => {
    let isPlaced = false;
    const placed = place().then(() => {
      isPlaced = true;
    });
    await Bun.sleep(20);
    await send('старое 1');
    await Bun.sleep(20);
    await send('старое 2');
    await Bun.sleep(20);
    // Партия с вестью — ещё не конец накопленного
    expect(isPlaced).toBe(false);
    await send();
    await placed;

    await send('новое');

    expect(await heard()).toEqual(['новое']);
  });

  it('закладка прежней шины заменена: по ней бот встал бы в конец', async () => {
    await new JsonFile(join(tmp.path, POLIS_FEED_FILE)).write({
      cursor: { seq: 700, eventId: crypto.randomUUID() },
    });
    await send('старое');
    const placed = place();
    await Bun.sleep(20);
    await send();
    await placed;

    await send('новое');

    expect(await heard()).toEqual(['новое']);
  });

  it('polis не подключился в срок — отказ с причиной, а не молчаливый запуск', async () => {
    await expect(place()).rejects.toThrow('polis не подключился к шине');
  });

  it('накопленное не кончается — тоже отказ', async () => {
    await send('старое');

    await expect(place()).rejects.toThrow('polis не отдал накопленное');
  });
});

describe('PolisNews.lost: бот мог пропустить весть', () => {
  const at = '[2027-01-01T06:55:01.040Z]';

  it.each([
    `${at} [WARN] [feed-reader] События издателя polis не приходят: ещё не подключался к шине`,
    `${at} [WARN] [feed-reader] Место издателя polis в журнале шины не нашлось: встаём на конец`,
    `${at} [ERROR] [feed-reader] Файл закладки издателя polis не разбирается: начинаем с конца журнала`,
  ])('%s', (line) => {
    const said = line.split('[feed-reader] ')[1] ?? '';

    expect(PolisNews.lost(`${line}  {"publisher":"polis"}`)).toBe(said);
  });

  it.each([
    `${at} [INFO] [feed-reader] События издателя polis снова приходят  {"ms":10003}`,
    `${at} [WARN] [tasks] События издателя polis не приходят`,
    `${at} [INFO] [job] Прогон задания завершён`,
  ])('не о пропуске: %s', (line) => {
    expect(PolisNews.lost(line)).toBeUndefined();
  });
});
