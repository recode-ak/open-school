/**
 * PM2 Ecosystem Config — production-запуск o-school-bot и старого бота
 * o-school-moved-bot (D-DEBT-38: на любое сообщение — «бот переехал»;
 * выпилить через 6–12 месяцев после переезда — удалить app и runners/moved-bot).
 *
 * Использование:
 *   pm2 start pm2.config.cjs --env production
 *   pm2 start pm2.config.cjs --env production --update-env
 *   pm2 stop    pm2.config.cjs
 *   pm2 restart pm2.config.cjs --update-env
 *   pm2 logs    o-school-bot
 *   pm2 save
 *   pm2 startup  # автозапуск после перезагрузки
 */

module.exports = {
  apps: [
    {
      name: 'o-school-bot',
      script: '/home/admin/.bun/bin/bun',
      args: 'run --env-file .env.production runners/bot/src/main.ts',
      interpreter: 'none',
      cwd: __dirname,

      // ══ Окружение ══
      // Конфиг — только прод. По умолчанию тоже production: `--env-file` не
      // перезаписывает заданный процессу NODE_ENV, и запуск без
      // `--env production` молча шёл в development (D-DEBT-14, 0.10.0).
      env: {
        NODE_ENV: 'production',
      },
      env_production: {
        NODE_ENV: 'production',
      },

      // ══ Производительность ══
      instances: 1,
      exec_mode: 'fork', // т.к. Bun + Telegram не поддерживают кластеризацию

      // ══ Логирование ══
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      error_file: './logs/o-school-bot-error.log',
      out_file: './logs/o-school-bot-out.log',
      merge_logs: true,

      // ══ Поведение ══
      max_restarts: 10,
      min_uptime: '10s',
      restart_delay: 5000,
      // Больше срока остановки бота — SHUTDOWN_DEADLINE_MS
      // (runners/bot/src/infra/bot-shutdown.ts), 65 с
      kill_timeout: 75_000,
      listen_timeout: 15_000,
      watch: false,
    },
    {
      // Старый бот @u7_school_bot: OLD_BOT_TOKEN, long polling, данных не трогает.
      name: 'o-school-moved-bot',
      script: '/home/admin/.bun/bin/bun',
      args: 'run --env-file .env.production runners/moved-bot/src/main.ts',
      interpreter: 'none',
      cwd: __dirname,
      env: {
        NODE_ENV: 'production',
      },
      env_production: {
        NODE_ENV: 'production',
      },
      instances: 1,
      exec_mode: 'fork',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      error_file: './logs/o-school-moved-bot-error.log',
      out_file: './logs/o-school-moved-bot-out.log',
      merge_logs: true,
      max_restarts: 10,
      min_uptime: '10s',
      restart_delay: 5000,
      watch: false,
    },
  ],
};
