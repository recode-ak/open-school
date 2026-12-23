#!/usr/bin/env bun
/**
 * Рассылка «бот переехал» старым ботом всем участникам (D-DEBT-38): новый
 * бот первым писать не может. Порядок — студенты, начавшие или заполнившие
 * анкету, остальные; кто заблокировал бота, — пропуск и счёт.
 *
 * Только чтение `DB_DIR`: ничего не записывает; негодный каталог — отказ
 * (`DataDirGuard`), с `--send` — и тестовый мир. Без `--send` — сухой прогон:
 * число адресатов по группам и текст, без отправки.
 *
 * Использование (на сервере, из корня рабочей копии, после выкатки переезда):
 *   bun run --env-file .env.production runners/moved-bot/scripts/broadcast.ts
 *   bun run --env-file .env.production runners/moved-bot/scripts/broadcast.ts --send
 *   … --send --from 120   # продолжить с позиции после обрыва или остановки
 *
 * Окружение: `OLD_BOT_TOKEN` (шлёт он), `BOT_TOKEN` (username нового — `getMe`),
 * `DB_DIR` (по умолчанию `./data`), `USERS_URL` — сервис людей, с номерами Telegram
 * (без него — файл каталога, и `--send` отказывает: это не для production). Темп — 10 сообщений в секунду; 429, сбой
 * сети и 5xx — ожидание и до 3 повторов; 5 отказов подряд — остановка с
 * позицией для `--from`. Порядок адресатов при тех же данных один и тот же.
 * Повторный запуск без `--from` напишет всем ещё раз.
 */
import { join, resolve } from 'node:path';
import {
  DATA_FILES,
  DataDirGuard,
  SchoolPeople,
  usersSource,
} from '@o-scl/assembly';
import { Api } from 'grammy';
import { MovedAudience } from '../src/moved-audience';
import type {
  AudienceMember,
  AudienceQuestionnaire,
  AudienceStudent,
} from '../src/moved-audience.types';
import { MovedBot } from '../src/moved-bot';
import { MovedBotStart } from '../src/moved-bot-start';
import { MovedBroadcast } from '../src/moved-broadcast';
import { TelegramMovedSender } from '../src/telegram-moved-sender';

const send = process.argv.includes('--send');
const fromArg = process.argv[process.argv.indexOf('--from') + 1];
const from = process.argv.includes('--from') ? Number(fromArg) : 1;
if (!Number.isInteger(from) || from < 1) {
  throw new Error('--from: номер позиции с 1');
}
const dbDir = resolve(process.env.DB_DIR || './data');
// На неперенесённых записях и без файла участников «закрытых нет» — неправда:
// написали бы заблокировавшим. Отправка настоящим людям — как production.
const mode = send ? 'production' : 'development';
const source = usersSource(dbDir, process.env.USERS_URL);
await new DataDirGuard(dbDir, mode, source).ensureReady();
const start = new MovedBotStart(process.env);
const tokens = start.tokens();

/** Список записей файла данных; файла нет — пусто (обязательные проверил страж). */
async function records<T>(file: string): Promise<T[]> {
  const handle = Bun.file(join(dbDir, file));
  return (await handle.exists()) ? ((await handle.json()) as T[]) : [];
}

// Кому слать — участники: списка людей сервис не отдаёт. Он молчит — исключение:
// половине людей не напишем.
const members = await records<AudienceMember>(DATA_FILES.member);
const people = await new SchoolPeople(source, mode).byIds(
  members.map((member) => member.uuid),
);

const audience = new MovedAudience({
  users: people.users,
  members,
  students: await records<AudienceStudent>(DATA_FILES.student),
  questionnaires: await records<AudienceQuestionnaire>(
    DATA_FILES.questionnaire,
  ),
});

const recipients = audience.recipients();
const counts = audience.counts();
console.info(
  [
    `Каталог данных: ${dbDir}`,
    `Адресаты: ${recipients.length} — студенты ${counts.student}, анкета ${counts.questionnaire}, остальные ${counts.other}`,
    `Пропуск — заблокировали бота: ${audience.blocked()}, нет среди людей: ${members.length - people.users.length}`,
  ].join('\n'),
);

const me = (token: string, who: string) =>
  new Api(token).getMe().catch((error: unknown) => {
    throw new Error(`getMe ${who} — ${start.failure(error)}`);
  });
const target = await me(tokens.next, 'нового бота');
const sender = await me(tokens.old, 'старого бота');
// Перепутанные токены: рассылка шла бы от нового бота, и все отказы — 403.
if (sender.username === target.username) {
  throw new Error('OLD_BOT_TOKEN и BOT_TOKEN — один бот: нужен токен старого');
}
console.info(`Шлёт: @${sender.username} → ссылка на @${target.username}`);
const moved = new MovedBot({ username: target.username });
const preview = moved.announcement(0);
console.info(
  `\nТекст:\n${preview.text}\n[кнопка: ${preview.button.text} → ${preview.button.url}]`,
);

if (!send) {
  console.info(
    '\nСухой прогон: ничего не отправлено. Отправить — с флагом --send.',
  );
} else {
  const pace = { gapMs: 100, retries: 3, failStreak: 5 };
  const report = await new MovedBroadcast(
    {
      sender: new TelegramMovedSender(new Api(tokens.old), moved),
      pause: (ms) => Bun.sleep(ms),
      progress: (done, total) => {
        if (done % 25 === 0 || done === total) {
          console.info(`… ${done}/${total}`);
        }
      },
    },
    pace,
  ).run(recipients, from);
  console.info(
    `\nИтог: доставлено ${report.sent}, 403 (заблокировали, удалены или не писали) ${report.blocked}, отказ ${report.failed}`,
  );
  for (const [reason, count] of Object.entries(report.reasons)) {
    console.info(`  ${reason}: ${count}`);
  }
  if (report.stoppedAt !== undefined) {
    console.info(
      `\nОстановлено: ${pace.failStreak} отказов подряд. Продолжить: --send --from ${report.stoppedAt}`,
    );
  }
}
