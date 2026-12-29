// Проба: api.telegram.org на 127.0.0.1. Бот ходит через HTTPS_PROXY, сертификат
// знает по NODE_EXTRA_CA_CERTS — в его коде шва нет. Прокси пускает только на
// этот адрес и помнит остальные попытки: «дальше 127.0.0.1 никто не ходил».
import { join } from 'node:path';
import { MemoryBotApi, TestUpdates } from 'dmg-ui/tg-bot/testing';

const HOST = 'api.telegram.org';
const ME = {
  id: 7_350_007_777,
  is_bot: true,
  first_name: 'Open School',
  username: 'open_school_test_bot',
};

type Tunnel = { up?: Bun.Socket<undefined> };

export class ProbeTelegram {
  readonly api = new MemoryBotApi();
  readonly updates = new TestUpdates();
  /** Куда просились, кроме Telegram. */
  readonly strangers: string[] = [];
  /** Методы, которых у `MemoryBotApi` нет. */
  readonly own = new Set<string>();
  private readonly queue: { update_id: number }[] = [];

  private constructor(
    readonly cert: string,
    private readonly server: Bun.Server<undefined>,
    private readonly proxy: Bun.TCPSocketListener<Tunnel>,
  ) {}

  static start(dir: string): ProbeTelegram {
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
    if (!made.success) throw new Error(made.stderr.toString());
    let self: ProbeTelegram;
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
        data: async (socket, bytes) => {
          const { up } = socket.data;
          if (up) return void up.write(bytes);
          const [line = ''] = bytes.toString().split('\r\n');
          if (!line.startsWith(`CONNECT ${HOST}:443`)) {
            self.strangers.push(line);
            return void socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
          }
          socket.data.up = await Bun.connect({
            hostname: '127.0.0.1',
            port: server.port ?? 0,
            socket: {
              data: (_, answer) => void socket.write(answer),
              close: () => void socket.end(),
            },
          });
          socket.write('HTTP/1.1 200 OK\r\n\r\n');
        },
        close: (socket) => void socket.data.up?.end(),
      },
    });
    self = new ProbeTelegram(cert, server, proxy);
    return self;
  }

  /** Окружение процессу бота. */
  get env() {
    return {
      HTTPS_PROXY: `http://127.0.0.1:${this.proxy.port}`,
      NODE_EXTRA_CA_CERTS: this.cert,
    };
  }

  say(chat: number, text: string): void {
    this.queue.push(this.updates.text(chat, text));
  }

  /** Нажимает кнопку последнего сообщения с такой кнопкой. */
  press(chat: number, label: string): void {
    for (const line of this.api.chat(chat).toReversed()) {
      const button = line.keyboard
        .flat()
        .find((it) => it.text.includes(label) && 'callback_data' in it);
      if (button && 'callback_data' in button) {
        const { callback_data: data } = button;
        this.queue.push(this.updates.press(chat, data, line.message_id));
        return;
      }
    }
    throw new Error(`нет кнопки «${label}»\n${this.last(chat)}`);
  }

  texts(chat: number): string[] {
    return this.api.chat(chat).map(({ text }) => text);
  }

  last(chat: number): string {
    const line = this.api.chat(chat).at(-1);
    const keys = line?.keyboard.flat().map((it) => `[${it.text}]`) ?? [];
    return `${line?.text ?? '—'}\n${keys.join(' ')}`;
  }

  stop(): void {
    this.proxy.stop(true);
    void this.server.stop(true);
  }

  private async answer(req: Request): Promise<Response> {
    const method = new URL(req.url).pathname.split('/').at(-1) ?? '';
    // grammy под Bun шлёт тело сжатым.
    const bytes = new Uint8Array(await req.arrayBuffer());
    const isGzip = req.headers.get('content-encoding') === 'gzip';
    const body = new TextDecoder().decode(
      isGzip ? Bun.gunzipSync(bytes) : bytes,
    );
    const params = JSON.parse(body || '{}') as { offset?: number };
    return Response.json(await this.perform(method, params));
  }

  private async perform(method: string, params: { offset?: number }) {
    const known = this.api as unknown as Record<
      string,
      ((params: unknown) => Promise<unknown>) | undefined
    >;
    if (typeof known[method] === 'function') return known[method](params);
    this.own.add(method);
    if (method === 'getUpdates') return this.pending(params.offset ?? 0);
    const result = {
      getMe: ME,
      getChat: { id: 0, type: 'supergroup', title: 'Группа', is_forum: true },
    }[method];
    return { ok: true, result: result ?? true };
  }

  private async pending(offset: number) {
    for (let i = 0; i < 40; i += 1) {
      const result = this.queue.filter((it) => it.update_id >= offset);
      if (result.length > 0) return { ok: true, result };
      await Bun.sleep(25);
    }
    return { ok: true, result: [] };
  }
}
