/** Боевые боты школы (D-DEBT-38): нынешний и прежний, «бот переехал». */
const PRODUCTION: readonly string[] = ['o_scl_bot', 'u7_school_bot'];
const ANSWER_MS = 10_000;

/** Чей токен достался живому миру: боевого бота он не поднимает. */
export class TestBot {
  constructor(
    private readonly token: string,
    private readonly api = 'https://api.telegram.org',
  ) {}

  /** Имя тестового бота; боевой или неузнанный — ошибка, токена в ней нет. */
  async name(): Promise<string> {
    const name = await this.ask();
    if (name === undefined) {
      throw new Error(
        'Живой мир: не узнали, чей это токен (getMe), — не поднимаю. Проверь сеть и BOT_TOKEN',
      );
    }
    if (PRODUCTION.includes(name.toLowerCase())) {
      throw new Error(
        `Живой мир: @${name} — боевой бот школы, а нужен тестовый`,
      );
    }
    return name;
  }

  private async ask(): Promise<string | undefined> {
    try {
      const res = await fetch(`${this.api}/bot${this.token}/getMe`, {
        signal: AbortSignal.timeout(ANSWER_MS),
      });
      const { result } = (await res.json()) as {
        result?: { username?: string };
      };
      return result?.username;
    } catch {
      return undefined;
    }
  }
}
