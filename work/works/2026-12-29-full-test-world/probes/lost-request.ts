// Проба т60: polis завёл дело о заявке в идущий поток, а ответ пропал —
// сколько дел и вестей получит ментор, когда студент повторит.
//   bun probes/lost-request.ts
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TEST_SCHOOL, U7_SCHOOL_STATIC } from '@o-scl/assembly';
import { Interruption } from '../../../../scripts/full-world/interruption';
import {
  MAIN_PATH_WORLD,
  STREAM,
} from '../../../../scripts/full-world/main-path.world';
import { CARD, PathSteps } from '../../../../scripts/full-world/path-steps';
import { StagedRun } from '../../../../scripts/full-world/staged-run';

const CACHE = join(import.meta.dir, '../../../../.cache/full-world');
const KIND = 'stream.enrollmentRequest';
const NEWS = 'Новая задача: Борис просится в поток';
const say = (text: string) =>
  console.log(`[${(performance.now() / 1000).toFixed(1)}] ${text}`);

const run = new StagedRun({
  world: MAIN_PATH_WORLD,
  staff: { mentors: U7_SCHOOL_STATIC.mentors, organizers: [] },
  bot: {
    mode: 'production',
    isOnline: false,
    env: {
      BOT_TOKEN: '1:probe',
      COMMUNITY_GROUP_URL: 'https://t.me/test',
      COMMUNITY_GROUP_ID: String(TEST_SCHOOL.communityGroup.id),
      STUDENT_GROUP_ID: String(TEST_SCHOOL.studentGroup.id),
      STUDENT_GROUP_INVITE: 'https://t.me/+test',
    },
  },
  start: { days: 1, time: '10:00' },
  sources: {
    polis: join(CACHE, 'open-polis-v0.21.0'),
    users: join(CACHE, 'open-users-v0.3.2'),
  },
  root: mkdtempSync(join(tmpdir(), 'open-school-world-')),
  say,
  signal: Interruption.listen(),
});

process.exit(
  await run.run(async (stage) => {
    const { world, gate, chats } = stage;
    const steps = new PathSteps(stage, say);
    const tell = async (when: string) => {
      const tasks = await world.polis.tasks(KIND);
      const about = tasks.map((it) => JSON.stringify(it.app));
      say(
        `${when}: дел ${tasks.length}, вестей ${steps.count('mentor', NEWS)}`,
      );
      for (const it of about) say(`  ${it}`);
    };
    await steps.walk({ who: 'mentor', say: '/start' });
    await steps.walk({
      who: 'boris',
      path: [...CARD, '📝 Записаться'],
      expect: 'кодовое слово',
    });
    const isCut = gate.cut('openAppTask', 'answer', () =>
      world.crashService('polis'),
    );
    await steps.walk({ who: 'boris', say: STREAM.keyword });
    say(
      `обрыв был: ${isCut()}; Борису: ${chats.person('boris').lines().at(-1)?.text}`,
    );
    await world.resumeService('polis');
    await tell('после подъёма');
    await steps.walk({ who: 'boris', press: '✅ Отправить' });
    say(`Борису: ${chats.person('boris').lines().at(-1)?.text}`);
    await Bun.sleep(12_000);
    await tell('после повтора');
    await steps.later(65);
    await Bun.sleep(12_000);
    await tell('после часовой сверки');
  }),
);
