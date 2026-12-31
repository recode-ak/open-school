import { join } from 'node:path';
import type { Outbound, Route } from '../full-world/outbound';
import type { WorldClock } from '../full-world/world-clock';
import { WorldProcess } from '../full-world/world-process';

/** Копия данных велика, а машина занята: столько ждём запуска. */
const START_MS = 120_000;
/** Отказ стража данных: в нём пути и счёт, данных людей нет. */
const REFUSED = /^error: (Каталог данных не готов: .*)$/m;

type Spec = {
  /** Каталог версии школы. */
  readonly repo: string;
  readonly dbDir: string;
  readonly cwd: string;
  readonly polisUrl: string;
  readonly feedUrl: string;
  readonly clock: WorldClock;
  readonly network: Outbound;
  readonly telegram: { readonly route: Route; readonly env: Env };
  readonly onLine: (line: string) => void;
};
type Env = Readonly<Record<string, string>>;

/**
 * Бот школы на копии: как на сервере, `production`, а людям и чужим сервисам не
 * дотянуться. Окружение — только этот список: `.env*` не читается, настоящих
 * токенов, ключей и администраторов у процесса нет.
 */
export class SchoolBot {
  /** Закрытый порт: людей бот берёт из копии `users/users-copy.json`. */
  static readonly USERS_URL = 'http://127.0.0.1:9';

  private constructor(readonly process: WorldProcess) {}

  /** Порт занят — люди пришли бы оттуда, а не из копии. */
  static async checkNoUsers(): Promise<void> {
    const { USERS_URL } = SchoolBot;
    const isTaken = await fetch(USERS_URL).then(
      () => true,
      () => false,
    );
    if (isTaken) throw new Error(`${USERS_URL} занят, а должен быть закрыт`);
  }

  static envOf({
    dbDir,
    polisUrl,
    feedUrl,
  }: Pick<Spec, 'dbDir' | 'polisUrl' | 'feedUrl'>) {
    return {
      NODE_ENV: 'production',
      DB_DIR: dbDir,
      USERS_URL: SchoolBot.USERS_URL,
      POLIS_URL: polisUrl,
      FEED_URL: feedUrl,
      BOT_TOKEN: '1:rehearsal',
      COMMUNITY_GROUP_URL: 'https://t.me/rehearsal',
      COMMUNITY_GROUP_ID: '-1',
      STUDENT_GROUP_ID: '-2',
      STUDENT_GROUP_INVITE: 'https://t.me/+rehearsal',
    } as const;
  }

  static spawn(spec: Spec): SchoolBot {
    const { repo, cwd, clock, network, telegram, onLine } = spec;
    return new SchoolBot(
      new WorldProcess({
        ...{ name: 'bot', cwd, onLine },
        command: [...clock.preload, join(repo, 'runners/bot/src/main.ts')],
        env: {
          ...network.env('bot', telegram.route),
          ...telegram.env,
          ...clock.env,
          ...SchoolBot.envOf(spec),
        },
      }),
    );
  }

  /** За сколько секунд поднялся; не поднялся — исключение с причиной. */
  async started(): Promise<number> {
    const from = performance.now();
    try {
      await this.process.said(/Бот запущен в режиме polling/, START_MS);
    } catch {
      const why = REFUSED.exec(this.process.text())?.[1] ?? 'причина в журнале';
      throw new Error(`Бот не запустился: ${why}`);
    }
    return Math.round((performance.now() - from) / 100) / 10;
  }

  /** Работает `ms`; вышел раньше сам — исключение. */
  async works(ms: number): Promise<void> {
    const died = this.process.died();
    const code = await Promise.race([died, Bun.sleep(ms)]);
    if (code !== undefined) throw new Error(`Бот вышел сам, код ${code}`);
  }
}
