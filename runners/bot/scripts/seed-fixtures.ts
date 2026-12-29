#!/usr/bin/env bun
/**
 * Скрипт dev-режима: материализует тестовый мир (по умолчанию core-education)
 * в директорию data/fixtures/.
 *
 * Поведение посева:
 *   - `bun run seed:fixtures` — материализует мир заново в data/fixtures/;
 *   - `WORLD=<имя> bun run seed:fixtures` — материализует указанный мир;
 *   - `KEEP_WORLD=1 bun run seed:fixtures` — если data/fixtures/ уже существует, посев пропускается.
 *
 * Использование:
 *   bun run runners/bot/scripts/seed-fixtures.ts
 *   DB_DIR=./data/fixtures DEV_TELEGRAM_ID=<твой tg> \
 *     bun run runners/bot/src/main.ts
 */

import { existsSync, rmSync } from 'node:fs';
import path from 'node:path';
import { seedWorldFixtures } from '../tests/worlds';

const DATA_DIR = path.resolve(import.meta.dir, '../../../data/fixtures');

function printRunHint() {
  console.log('');
  console.log('Запуск бота:');
  console.log(
    '  DB_DIR=./data/fixtures DEV_TELEGRAM_ID=<твой tg> bun run runners/bot/src/main.ts',
  );
}

/** Карта ручных путей — что проверять каждой персоной. */
function printWorldGuide() {
  console.log(`
🎭 Персонажи (переключение: /persona <ключ> в чате бота):
  • guest  — любопытный гость: не зачислен ни в один поток,
             чистый взгляд с точки зрения нового посетителя;
  • dev    — ментор Потока 2 (и остальных): хаб → автопровод
             «Отзыв: Олег» с уже написанным отзывом (перезапись ✏️);
             поток → итог Андрею → окно отзывов → задача об отзыве
             прилетит Андрею в чат → /persona andrey.
  • andrey — учится в Потоке 2: занятия, шаги, пауза, уход;
             после итога от ментора — своё окно отзывов.
  • marina — завершившая студентка: живых кампаний нет (участник —
             адресат, не автор); S07 с отзывом о себе.
  • oleg   — не прошёл (not_advanced), субъект живого окна c1:
             хаб → список (Андрей, Марина, Dev), 2/3 отзывов есть (✅).

Истёкшая кампания c4 (andrey, Поток 3) в хаб не попадает: хаб
показывает только открытые окна.
Отзывы, написанные живьём, переживают перезапуски только с
KEEP_WORLD=1; обычный запуск сеет свежий мир.`);
}

async function main() {
  const worldName = process.env.WORLD ?? 'core-education';
  const keepWorld = process.env.KEEP_WORLD === '1';

  if (keepWorld && existsSync(DATA_DIR)) {
    console.log('🌍 KEEP_WORLD=1 — текущий мир сохранён, посев пропущен.');
    printRunHint();
    return;
  }

  console.log(
    keepWorld
      ? `🔧 KEEP_WORLD=1, но мира ещё нет — материализую мир "${worldName}"…`
      : `🔧 Материализую dev-мир "${worldName}" из тестовых миров (сохранить текущий: KEEP_WORLD=1)…`,
  );

  // По умолчанию — полный пересев: накопленные данные не переживают запуск.
  rmSync(DATA_DIR, { force: true, recursive: true });

  // Бот живёт по настоящим часам — опора мира «сейчас», иначе окна кампаний
  // и сроки потоков отстают от реального времени (опора определения — для тестов).
  const manifest = await seedWorldFixtures({
    force: true,
    targetDir: DATA_DIR,
    worldName,
    anchorDate: new Date(),
  });

  console.log(
    `✅ Мир "${manifest.name}" материализован в data/fixtures/ (хеш: ${manifest.hash}).`,
  );
  printRunHint();
  printWorldGuide();
}

main().catch((err) => {
  console.error('❌ Ошибка:', err);
  process.exit(1);
});
