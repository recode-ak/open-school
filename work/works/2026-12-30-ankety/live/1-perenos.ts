/**
 * К сцене 1: прежние отзывы и анкеты — в polis живого мира теми же командами,
 * что в день переноса. Записи — посев мира, люди вымышленные.
 *
 *   bun work/works/2026-12-30-ankety/live/1-perenos.ts </tmp/open-school-world-…>
 */
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { findCoursePool } from '@o-scl/domain/wish/contract';
import { ServiceSource } from '../../../../scripts/full-world/service-source';

const [root = ''] = process.argv.slice(2);
const bot = join(root, 'bot');
if (!/^\/tmp\/open-school-world-\w+$/.test(root) || !existsSync(bot)) {
  throw new Error('Назови каталог живого мира: /tmp/open-school-world-…');
}
const REPO = join(import.meta.dir, '../../../..');
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const COURSE = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

type Row = Record<string, unknown> & { uuid: string; createdAt: number };
type Window = Row & { expiresAt: number };
type Review = Row & { campaignId: string };
const read = async <T>(file: string): Promise<T> => Bun.file(file).json();

// Каталог школы, какой она была до переноса
const old = join(root, 'prezhnee');
const file = join(root, 'rounds.json');
rmSync(old, { recursive: true, force: true });
rmSync(file, { force: true });
cpSync(bot, old, { recursive: true });
rmSync(join(old, 'peer-review/rounds-moved.json'), { force: true });

// Окно Олега в посеве ещё открыто, а переносят закрытые: сдвигаем на два дня назад
const windowsFile = join(old, 'peer-review/campaigns.json');
const reviewsFile = join(old, 'peer-review/reviews.json');
const windows = await read<Window[]>(windowsFile);
const reviews = await read<Review[]>(reviewsFile);
const now = Date.now();
const live = new Set(
  windows.filter((it) => it.expiresAt > now).map(({ uuid }) => uuid),
);
const BACK = 2 * DAY;
const moved = <T extends Row>(row: T, isLive: boolean): T =>
  isLive ? { ...row, createdAt: row.createdAt - BACK } : row;
await Bun.write(
  windowsFile,
  JSON.stringify(
    windows.map((it) =>
      live.has(it.uuid)
        ? { ...moved(it, true), expiresAt: it.expiresAt - BACK }
        : it,
    ),
  ),
);
await Bun.write(
  reviewsFile,
  JSON.stringify(reviews.map((it) => moved(it, live.has(it.campaignId)))),
);

// Анкеты «Тест. Курс»: Марина закончила, Данияр остановился на третьем вопросе
const people = await read<{ uuid: string; name: string }[]>(
  join(root, 'people.json'),
);
const personId = (name: string): string => {
  const person = people.find((it) => it.name === name);
  if (!person) throw new Error(`Нет в мире: ${name}`);
  return person.uuid;
};
const questions = findCoursePool(COURSE)?.questions;
if (!questions) throw new Error('У курса нет вопросов');
const began = Math.min(...windows.map((it) => it.createdAt)) - 10 * DAY;
const questionnaire = (
  uuid: string,
  name: string,
  said: { questionCode: string; answerCode: string; answerText?: string }[],
) => ({
  ...{ uuid, kind: 'standard', respondentId: personId(name) },
  ...{ createdAt: began, ownerInfo: { courseId: COURSE } },
  questionPool: { questions },
  answers: said.map((it, at) => ({
    ...it,
    answeredAt: began + (at + 1) * HOUR,
  })),
});
const goal = (answerText: string) => ({
  ...{ questionCode: 'goal_text', answerCode: 'text', answerText },
});
mkdirSync(join(old, 'questionnaires'), { recursive: true });
await Bun.write(
  join(old, 'questionnaires/questionnaires.json'),
  JSON.stringify([
    {
      ...questionnaire('5ca1ab1e-0000-4000-8000-000000000001', 'Марина', [
        { questionCode: 'experience_level', answerCode: 'middle' },
        goal('Хочу перейти в разработку'),
        { questionCode: 'study_format', answerCode: 'evening,weekend' },
      ]),
      ...{ status: 'completed', completedAt: began + 4 * HOUR },
    },
    {
      ...questionnaire('5ca1ab1e-0000-4000-8000-000000000002', 'Данияр', [
        { questionCode: 'experience_level', answerCode: 'novice' },
        goal('Хочу собрать сайт для семейной пекарни'),
      ]),
      status: 'in_progress',
    },
  ]),
);

const run = async (command: string[], env: Record<string, string>) => {
  const proc = Bun.spawn([process.execPath, ...command], {
    ...{ cwd: root, stdin: 'ignore', stdout: 'inherit', stderr: 'inherit' },
    env: { PATH: process.env.PATH ?? '', ...env },
  });
  const code = await proc.exited;
  if (code !== 0) throw new Error(`${command.join(' ')}: код ${code}`);
};
const moveStep = (...args: string[]) =>
  run([join(REPO, 'scripts/rounds-move.ts'), ...args], { DB_DIR: old });

const { catalog } = await read<{ catalog: Record<string, string> }>(
  join(REPO, 'package.json'),
);
const { rev } = ServiceSource.of(catalog, 'open-polis');
const polis = join(REPO, '.cache/full-world', `open-polis-${rev}`);
const mark = await read<{ polisUrl: string }>(
  join(bot, 'peer-review/rounds-moved.json'),
);
await moveStep('export', file);
await run(
  [
    ...['--preload', join(REPO, 'scripts/full-world/world-clock.preload.ts')],
    join(polis, 'backend/questionnaires/src/from-school.ts'),
    ...[join(root, 'polis'), file],
  ],
  { WORLD_CLOCK: join(bot, 'world.json') },
);
await moveStep('check', file, '--polis', mark.polisUrl);
