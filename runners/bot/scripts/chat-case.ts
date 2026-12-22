#!/usr/bin/env bun
/**
 * Кейс живого прогона (порядок — `docs/guides/testing/live-run.md`).
 *
 * Использование:
 *   bun run case:walk <файл> [стенограмма]   — предпрогон в мире `WORLD`
 *   bun run case:live <файл>                 — скрипт панели в вывод
 */

import { writeFileSync } from 'node:fs';
import { ChatCaseCommand } from './chat-case-command';

const USAGE =
  'Использование: bun run case:walk <файл> [стенограмма] | bun run case:live <файл>';

async function main() {
  const [mode, file, out] = process.argv.slice(2);
  if (file === undefined || (mode !== 'walk' && mode !== 'live')) {
    throw new Error(USAGE);
  }
  const command = await ChatCaseCommand.load(file);
  if (mode === 'live') {
    console.log(command.live());
    return;
  }
  const { transcript, failure } = await command.walk(
    process.env.WORLD || 'core-education',
  );
  if (failure !== undefined) {
    console.error(`${transcript}\n\n❌ ${failure}`);
    process.exitCode = 1;
  } else if (out === undefined) {
    console.log(transcript);
  } else {
    writeFileSync(out, `${transcript}\n`);
    console.log(`✅ Кейс прошёл. Стенограмма: ${out}`);
  }
}

main().catch((error) => {
  console.error(`❌ ${error instanceof Error ? error.message : error}`);
  process.exit(1);
});
