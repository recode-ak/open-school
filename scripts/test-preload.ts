/**
 * Preload `bun test` (bunfig.toml): точка входа тестов.
 *
 * ConsoleLogger в тестах — с уровня WARN: INFO-логи каждого UC
 * («Обработан запрос …») иначе дают тысячи строк вывода. Подробные логи
 * для отладки — `LOG_LEVEL=debug bun test …`.
 *
 * `USERS_URL`, `POLIS_URL` и `FEED_URL` из `.env` разработчика тестам не
 * достаются: скрипты под тестом пошли бы к живым сервисам.
 */

import { ConsoleLogger, LogLevel, parseLogLevel } from '@o-scl/assembly';

delete process.env.USERS_URL;
delete process.env.POLIS_URL;
delete process.env.FEED_URL;

ConsoleLogger.defaultLevel =
  parseLogLevel(process.env.LOG_LEVEL ?? '') ?? LogLevel.WARN;
