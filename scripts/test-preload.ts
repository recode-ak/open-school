/**
 * Preload `bun test` (bunfig.toml): точка входа тестов.
 *
 * ConsoleLogger в тестах — с уровня WARN: INFO-логи каждого UC
 * («Обработан запрос …») иначе дают тысячи строк вывода. Подробные логи
 * для отладки — `LOG_LEVEL=debug bun test …`.
 *
 * `USERS_URL` из `.env` разработчика тестам не достаётся: скрипты под тестом
 * пошли бы к живому сервису людей.
 */

import { ConsoleLogger, LogLevel, parseLogLevel } from '@o-scl/assembly';

delete process.env.USERS_URL;
delete process.env.POLIS_URL;

ConsoleLogger.defaultLevel =
  parseLogLevel(process.env.LOG_LEVEL ?? '') ?? LogLevel.WARN;
