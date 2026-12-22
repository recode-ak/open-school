# Старый бот — «бот переехал»

Процесс старого бота `@u7_school_bot` после переезда платформы Open School на свой бот (D-DEBT-38, `docs/roadmap/debt/product.md`). На любое сообщение, кнопку и `/start` в личке — одно сообщение: бот переехал, почему, кнопка «Открыть новый бот»; ключ старой ссылки `?start=<ключ>` переносится на ссылку нового бота. В группах молчит. Процесс данных не читает и не пишет.

**Временная вещь: выпилить через 6–12 месяцев после переезда** — срок и критерий в D-DEBT-38.

- `src/moved-bot.ts` — `MovedBot`: апдейт → ответ (текст здесь же).
- `src/moved-bot-start.ts` — `MovedBotStart`: токены из окружения (совпадение — отказ) и причины отказа для лога без токена.
- `src/main.ts` — процесс: `OLD_BOT_TOKEN` (старый бот), `BOT_TOKEN` (новый, username — `getMe`), long polling.
- `src/old-bot-relay.ts` — `OldBotRelay` (экспорт `@o-scl/moved-bot/relay`): запасная доставка. Работает в процессе основного бота обёрткой порта Bot API (`runners/bot/src/main.ts`): личное сообщение человеку, который новый бот не открывал, уходит от старого — со строкой о переезде и кнопкой «Открыть новый бот». Кто новый бот сам заблокировал, тому не пишем (Нурболат, 2026-12-22). Нет `OLD_BOT_TOKEN` — обёртки нет. Лог — `OldBotRelay: доставил старый бот`.
- Рассылка «бот переехал» всем пользователям — `runners/moved-bot/scripts/broadcast.ts` (`MovedAudience` — кому и в каком порядке, `MovedBroadcast` — темп и повторы, `TelegramMovedSender` — Bot API): только чтение `DB_DIR`, без `--send` — сухой прогон, `--from N` — продолжить с позиции; запуск на проде — шаг выкатки по «да» Нурболата (CHANGELOG, Migration).
- После рассылки: `MovedAudience` пропускает `directChannel: blocked` — после миграции выпуска 0.22.0 это все, кто не открыл новый бот, так что повторный `broadcast.ts` почти никому не напишет.
- Ловушка рассылки: скрипт останавливается на пяти отказах подряд (`failStreak` — `runners/moved-bot/scripts/broadcast.ts`, `runners/moved-bot/src/moved-broadcast.ts`), а `chat not found` считается отказом; он предлагает `--from` с начала той же серии — повтор встаёт там же: остаток проходится с пропуском таких серий. Понадобится скрипт снова — сначала считать `chat not found` постоянным отказом, как 403 (человек не открывал бота или удалён).
- Запуск — pm2 `o-school-moved-bot` (`pm2.config.cjs`), окружение — `.env.production`.
- Снять: `pm2 delete o-school-moved-bot`, удалить каталог, app из `pm2.config.cjs`, обёртку в `runners/bot/src/main.ts` (остаётся `new GrammyBotApi(bot.api)`) и `@o-scl/moved-bot` из `runners/bot/package.json`; миграции нет — критерий в записи D-DEBT-38.
