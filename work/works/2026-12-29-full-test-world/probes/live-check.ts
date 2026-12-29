// Проба т60: команда живого мира без настоящего Telegram — тот же `LiveWorld`,
// тот же файл управления, а бот ходит к заменителю. Дальше руками:
// `bun run world:restart polis 2`, SIGINT этому процессу.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TEST_SCHOOL } from '@o-scl/assembly';
import { MemoryBotApi } from 'dmg-ui/tg-bot/testing';
import { Interruption } from '../../../../scripts/full-world/interruption';
import {
  LIVE_STAFF,
  LIVE_WORLD,
} from '../../../../scripts/full-world/live.world';
import { LiveWorld } from '../../../../scripts/full-world/live-world';
import { TelegramStandIn } from '../../../../scripts/full-world/telegram-stand-in';

const CACHE = join(import.meta.dir, '../../../../.cache/full-world');
const cert = mkdtempSync(join(tmpdir(), 'open-school-cert-'));
const telegram = TelegramStandIn.start(cert);
// Говорить не с кем: нужен только ответ на каждый метод
telegram.serve(TelegramStandIn.of(new MemoryBotApi()));
await new LiveWorld(
  {
    world: LIVE_WORLD,
    staff: LIVE_STAFF,
    bot: {
      mode: 'development',
      isOnline: false,
      route: telegram.route,
      env: {
        BOT_TOKEN: '1:probe',
        COMMUNITY_GROUP_URL: 'https://t.me/test',
        COMMUNITY_GROUP_ID: String(TEST_SCHOOL.communityGroup.id),
        STUDENT_GROUP_ID: String(TEST_SCHOOL.studentGroup.id),
        STUDENT_GROUP_INVITE: 'https://t.me/+test',
        DEV_TELEGRAM_ID: '990000077',
        ...telegram.env,
      },
    },
    sources: {
      polis: join(CACHE, 'open-polis-v0.21.0'),
      users: join(CACHE, 'open-users-v0.3.2'),
    },
    root: mkdtempSync(join(tmpdir(), 'open-school-world-')),
    say: (text) => console.log(text),
    signal: Interruption.listen(),
  },
  join(CACHE, 'live.json'),
).hold();
process.exit();
