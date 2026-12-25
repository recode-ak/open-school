#!/usr/bin/env bun
/**
 * Проба агента с живой моделью — ПЛАТНАЯ, до $1 на все прогоны вместе.
 * Ключ — в файле вне репо, его читает только этот процесс; `env -u` — потому
 * что ключ из окружения оболочки сильнее файла:
 *
 *   env -u DEEPSEEK_API_KEY \
 *     bun --env-file="$HOME/.config/open-school/agent-probe.env" \
 *     runners/bot/scripts/live-probe.ts --only us3-1,us7-1,closed-1
 *
 * Весь набор — `--all`; сравнение — `--thinking on|off`, `--max-tokens <число>`.
 * Отчёты и журнал расхода — `~/.local/state/open-school/agent-probe/`.
 */
import { homedir } from 'node:os';
import { join } from 'node:path';
import { LiveProbeCommand } from './live-probe-command';

const STATE_DIR = join(homedir(), '.local/state/open-school/agent-probe');

async function main() {
  const args = process.argv.slice(2);
  const command = LiveProbeCommand.parse(args, process.env, STATE_DIR);
  const { file, stopped } = await command.run();
  console.log(`Отчёт: ${file}`);
  if (stopped === undefined) return;
  console.error(`Остановлено: ${stopped}`);
  process.exitCode = 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
