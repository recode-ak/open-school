#!/usr/bin/env bun
/**
 * rehearsal — новая версия школы на копии живых данных: кому и сколько она
 * напишет. Живым людям не уходит ничего: Telegram — заменитель, выход в сеть
 * закрыт, polis — пробный, на 127.0.0.1.
 *
 * Использование:
 *   bun run scripts/rehearsal.ts <копия data> --polis http://127.0.0.1:<порт>
 *     [--minutes N] [--shift часы] [--feed-port порт] [--bot каталог]
 *
 * Часы бота встают за 5 минут до ровного часа (`--shift` — ещё вперёд): на нём
 * сводка дел, а шлют её с 9 до 21 по школе.
 *
 * Бот работает с самой копией и пишет в неё: на ней же проверяют и откат —
 * `--bot` запускает прежнюю версию из её каталога. Итог — числа; тексты, люди и
 * журналы — в `<копия>/rehearsal/<время>/`, читает их только хозяин.
 *
 * Код 1 — прогон негоден: бот не поднялся или не узнал человека из копии,
 * изменились дела перенесённых анкет или прежние файлы, обязательное задание
 * (`rehearsal/required-jobs.ts`) не шло или кончилось отказом, час — не тот, в
 * который шлют сводку дел. Порядок — docs/guides/ops/rounds-move.md.
 */
import { join, resolve } from 'node:path';
import { RehearsalCallLine } from './rehearsal/call-line';
import { CopyDir } from './rehearsal/copy-dir';
import { Rehearsal } from './rehearsal/rehearsal';
import { TerminalIo } from './terminal-io';

const io = new TerminalIo();
const args = new RehearsalCallLine(process.argv.slice(2)).parsed();
if (args === undefined) {
  io.error(RehearsalCallLine.USAGE);
  process.exit(2);
}
const path = resolve(args.copy);
const bot = args.bot === undefined ? undefined : resolve(args.bot);
// `data` — отдельно: она может лежать в другом месте, а здесь быть ссылкой
const live = [
  ...['/srv/open-school', '/srv/open-school/data'],
  join(import.meta.dir, '../data'),
];
const copy = new CopyDir(path, bot ? [...live, join(bot, 'data')] : live);
const refusal = copy.refusal();
if (refusal !== undefined) {
  io.error(`Репетиция не начата: ${refusal}`);
  process.exit(1);
}
const about = { ...args, copy: path, ms: args.minutes * 60_000 };
const run = copy.run(Date.now());
process.exit(
  await new Rehearsal({ ...about, ...(bot && { bot }) }, copy, run, io).play(),
);
