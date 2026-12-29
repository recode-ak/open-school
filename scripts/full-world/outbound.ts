type Peer = { up?: Bun.Socket<undefined> };

/** Адрес, за которым на самом деле стоит заменитель. */
export type Route = { readonly address: string; readonly port: number };

/**
 * Выход процессов мира в сеть: дальше `127.0.0.1` хода нет, а попытка записана —
 * кто и куда. У каждого процесса свой прокси, иначе их не различить. Видит он
 * `fetch`: другого клиента ни у бота, ни у сервисов нет, а `node:http` и сырое
 * соединение в Bun прокси не слушаются и прошли бы мимо.
 */
export class Outbound {
  /** Закрытые попытки, «кто → куда», без повторов. */
  readonly attempts = new Set<string>();
  private readonly proxies = new Map<string, Bun.TCPSocketListener<Peer>>();

  /** Окружение процессу `name`; `route` — единственный открытый ему адрес. */
  env(name: string, route?: Route): Record<string, string> {
    let proxy = this.proxies.get(name);
    if (proxy === undefined) {
      proxy = this.listen(name, route);
      this.proxies.set(name, proxy);
    }
    const url = `http://127.0.0.1:${proxy.port}`;
    return {
      HTTPS_PROXY: url,
      HTTP_PROXY: url,
      NO_PROXY: '127.0.0.1,localhost',
    };
  }

  stop(): void {
    for (const it of this.proxies.values()) it.stop(true);
    this.proxies.clear();
  }

  private listen(name: string, route?: Route): Bun.TCPSocketListener<Peer> {
    return Bun.listen<Peer>({
      hostname: '127.0.0.1',
      port: 0,
      socket: {
        open: (socket) => {
          socket.data = {};
        },
        data: async (socket, bytes) => {
          const { up } = socket.data;
          if (up) return void up.write(bytes);
          const address = Outbound.address(bytes);
          if (address !== route?.address) {
            this.attempts.add(`${name} → ${address}`);
            return void socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
          }
          socket.data.up = await Outbound.connect(route.port, socket);
          socket.write('HTTP/1.1 200 OK\r\n\r\n');
        },
        close: (socket) => void socket.data.up?.end(),
      },
    });
  }

  private static connect(
    port: number,
    socket: Bun.Socket<Peer>,
  ): Promise<Bun.Socket<undefined>> {
    return Bun.connect({
      hostname: '127.0.0.1',
      port,
      socket: {
        data: (_, answer) => void socket.write(answer),
        close: () => void socket.end(),
      },
    });
  }

  /** `CONNECT host:443` у https, `GET http://host/…` у http. */
  private static address(bytes: Buffer): string {
    const [line = ''] = bytes.toString().split('\r\n');
    const target = line.split(' ')[1] ?? line;
    if (!/^https?:/.test(target) || !URL.canParse(target)) return target;
    const { hostname, port } = new URL(target);
    return `${hostname}:${port || 80}`;
  }
}
