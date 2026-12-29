import { join } from 'node:path';
import type { MemoryBotApi } from 'dmg-ui/tg-bot/testing';
import type { BotApiSide } from './full-world.types';

const HOST = 'api.telegram.org';
const ME = {
  // Тот же id, что у `TestUpdates` (`botAdded`): иначе `my_chat_member` — чужой бот
  id: 7_350_007_777,
  is_bot: true,
  first_name: 'Open School',
  username: 'open_school_test_bot',
};
/** Ответы на методы, которых у `MemoryBotApi` нет. */
const ANSWERS: Readonly<Record<string, unknown>> = {
  getMe: ME,
  getChat: { id: 0, type: 'supergroup', title: 'Группа', is_forum: true },
};
/** Сколько держать `getUpdates` без апдейтов: 40 раз по 25 мс. */
const POLLS = 40;
const POLL_MS = 25;

type Tunnel = { up?: Bun.Socket<undefined> };

/**
 * `api.telegram.org` на `127.0.0.1`. В коде бота шва нет: он ходит через прокси
 * из `HTTPS_PROXY` и верит сертификату из `NODE_EXTRA_CA_CERTS`. Прокси пускает
 * только на этот адрес, остальные отклоняет и помнит.
 */
export class TelegramStandIn {
  /** Куда бот просился, кроме Telegram. */
  readonly strangers: string[] = [];
  private queue: { update_id: number }[] = [];
  private lastUpdate = 0;
  private open = 0;
  private side: BotApiSide = async () => ({ ok: true, result: true });

  private constructor(
    private readonly cert: string,
    private readonly server: Bun.Server<undefined>,
    private readonly proxy: Bun.TCPSocketListener<Tunnel>,
  ) {}

  /** Нет `openssl` — отказ до подъёма процессов. */
  static start(dir: string): TelegramStandIn {
    if (Bun.which('openssl') === null) {
      throw new Error(
        'Мир: нет openssl в PATH — без него не сделать сертификат заменителя Telegram',
      );
    }
    const cert = join(dir, 'telegram-cert.pem');
    const key = join(dir, 'telegram-key.pem');
    const made = Bun.spawnSync(
      [
        ...['openssl', 'req', '-x509', '-newkey', 'ec', '-nodes'],
        ...['-pkeyopt', 'ec_paramgen_curve:prime256v1', '-days', '2'],
        ...['-subj', `/CN=${HOST}`],
        ...['-addext', `subjectAltName=DNS:${HOST}`],
        ...['-keyout', key, '-out', cert],
      ],
      { stdin: 'ignore' },
    );
    if (!made.success) throw new Error(`openssl: ${made.stderr.toString()}`);
    let self: TelegramStandIn;
    const server = Bun.serve({
      hostname: '127.0.0.1',
      port: 0,
      idleTimeout: 60,
      tls: { key: Bun.file(key), cert: Bun.file(cert) },
      fetch: (req) => self.answer(req),
    });
    const proxy = Bun.listen<Tunnel>({
      hostname: '127.0.0.1',
      port: 0,
      socket: {
        open: (socket) => {
          socket.data = {};
        },
        data: (socket, bytes) => self.tunnel(socket, bytes),
        close: (socket) => void socket.data.up?.end(),
      },
    });
    self = new TelegramStandIn(cert, server, proxy);
    return self;
  }

  /** `MemoryBotApi` вызовами по имени метода; чужой метод — готовый ответ. */
  static of(api: MemoryBotApi): BotApiSide {
    const known = api as unknown as Record<
      string,
      ((params: unknown) => Promise<unknown>) | undefined
    >;
    return async (method, params) =>
      typeof known[method] === 'function'
        ? known[method](params)
        : { ok: true, result: ANSWERS[method] ?? true };
  }

  /** Окружение процессу бота. */
  get env(): Record<string, string> {
    return {
      HTTPS_PROXY: `http://127.0.0.1:${this.proxy.port}`,
      NODE_EXTRA_CA_CERTS: this.cert,
    };
  }

  /** Кто отвечает на вызовы бота. */
  serve(side: BotApiSide): void {
    this.side = side;
  }

  /** Апдейты боту, по порядку; номера — свои. */
  push(updates: readonly unknown[]): void {
    for (const update of updates) {
      this.lastUpdate += 1;
      this.queue.push({ ...(update as object), update_id: this.lastUpdate });
    }
  }

  /** Сколько апдейтов бот ещё не подтвердил и вызовов не дождался. */
  get pending(): number {
    return this.queue.length + this.open;
  }

  stop(): void {
    this.proxy.stop(true);
    void this.server.stop(true);
  }

  async perform(
    method: string,
    params: Record<string, unknown>,
  ): Promise<unknown> {
    if (method === 'getUpdates') return this.updates(Number(params.offset));
    this.open += 1;
    try {
      return await this.side(method, params);
    } finally {
      this.open -= 1;
    }
  }

  private async tunnel(
    socket: Bun.Socket<Tunnel>,
    bytes: Buffer,
  ): Promise<void> {
    const { up } = socket.data;
    if (up) return void up.write(bytes);
    const [line = ''] = bytes.toString().split('\r\n');
    if (!line.startsWith(`CONNECT ${HOST}:443`)) {
      this.strangers.push(line.split(' ')[1] ?? line);
      return void socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    }
    socket.data.up = await Bun.connect({
      hostname: '127.0.0.1',
      port: this.server.port ?? 0,
      socket: {
        data: (_, answer) => void socket.write(answer),
        close: () => void socket.end(),
      },
    });
    socket.write('HTTP/1.1 200 OK\r\n\r\n');
  }

  private async answer(req: Request): Promise<Response> {
    const method = new URL(req.url).pathname.split('/').at(-1) ?? '';
    // grammy под Bun шлёт тело сжатым
    const bytes = new Uint8Array(await req.arrayBuffer());
    const isGzip = req.headers.get('content-encoding') === 'gzip';
    const body = new TextDecoder().decode(
      isGzip ? Bun.gunzipSync(bytes) : bytes,
    );
    return Response.json(await this.perform(method, JSON.parse(body || '{}')));
  }

  private async updates(offset = 0) {
    const from = Number.isNaN(offset) ? 0 : offset;
    this.queue = this.queue.filter((it) => it.update_id >= from);
    for (let i = 0; i < POLLS && this.queue.length === 0; i += 1) {
      await Bun.sleep(POLL_MS);
    }
    return { ok: true, result: [...this.queue] };
  }
}
