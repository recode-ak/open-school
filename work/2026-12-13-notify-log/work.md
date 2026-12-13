# Дефект кода уведомления — одна строка в логе: C-DEBT-111 (2026-12-13)

Малая работа технического долга; поручение Нурболата 2026-12-13 (терминал): «технические долги — гонять без моего участия». Исполнитель — своя сессия в копии `~/dev/worktrees/open-school/notify-log` (ветка `notify-log`).

**Вид** — баг-фикс эксплуатации (людям не видно; админы получают одно сообщение вместо двух; `node_modules/dmg-core/docs/product/processes/bugfix.md`). **Масштаб** — малая работа.

## Рамка (product)

- **Чья боль:** админов и эксплуатации: дефект кода уведомления пишется в лог дважды — `UiNotifier` пишет сам (D-UI-171, JSDoc `LoggedUiObserver` пакета), и `LoggedUiObserver`, переданный и беседе, и `UiNotifier` в `runners/bot/src/ui/open-school-bot.ts`, даёт вторую строку `error`; на проде — две записи и два сообщения админам через `TelegramLogger`.
- **Должно быть:** критерий снятия C-DEBT-111 (`docs/roadmap/debt/code.md`): дефект кода уведомления — одна строка в логе; дефекты экранов беседы — в лог, как сейчас; наблюдатель из `spec.observer` (тесты, `MemoryUiObserver`) по-прежнему видит записи `UiNotifier` (`notified`, `refused`, `defect`). Запись долга удалена.
- **Не входит:** правка `dmg-ui` (если без пакета нельзя — описать координатору); живые данные.

## Бриф (tech-lead)

Утверждения — с источником.

- `UiNotifier.guard` на бросок пишет запись `defect` наблюдателю **и** `logger.error` «дефект кода уведомления» (`node_modules/dmg-ui/packages/core/src/server/ui-notifier.ts`, `guard`).
- `LoggedUiObserver` на запись `defect` делает `logger.error` (источник `dmg-ui`); JSDoc: `UiNotifier` дефект пишет сам — ему наблюдатель дал бы вторую строку (`node_modules/dmg-ui/packages/core/src/server/logged-ui-observer.ts`).
- Сборка бота отдаёт один `observer = spec.observer ?? new LoggedUiObserver(logger)` и `Conversations`, и `UiNotifier` (`runners/bot/src/ui/open-school-bot.ts`, конструктор) — отсюда две строки `error` на дефект.
- Пример пакета даёт `UiNotifier` наблюдатель `{ record: () => {} }`, беседе — `LoggedUiObserver` (`node_modules/dmg-ui/packages/example/src/runners/tg-bot/example-bot.ts`); готового «тихого» наблюдателя пакет не экспортирует (`node_modules/dmg-ui/packages/core/src/server/index.ts`).
- Другой сборки `UiNotifier` / `LoggedUiObserver` в репо нет (`grep -rn "new UiNotifier\|LoggedUiObserver"` вне `node_modules`) — на той же причине больше ничего.
- Дефект действий уведомления (нажатие кнопки) исполняет беседа — её наблюдатель остаётся `LoggedUiObserver`, лог дефектов экранов не меняется (JSDoc `LoggedUiObserver`).

**Решение:** правка только сборки бота, пакет не трогаем. `UiNotifier` получает `spec.observer`, если он задан (тесты видят `notified` / `refused` / `defect`), иначе — наблюдатель без записи (запись в лог — у `UiNotifier`). Беседа — как сейчас.

**Тест** (`runners/bot/src/ui/open-school-bot.notifier-log.test.ts`): сборка без `spec.observer`, событие `sessionReminder` с payload без полей (действие уведомления бросает `CodeDefect` в `inputFrom` до получателей) → в `MemoryLogger` ровно одна запись `error`; со `spec.observer = MemoryUiObserver` → наблюдатель видит `defect`.

## Задачи

- [ ] Бриф (tech-lead) — утверждения с источником
- [ ] Падающий тест (две строки → одна), затем исправление — TDD red → green
- [ ] Гейт работы (`bun run check`)
- [ ] Ревью — отдельная комната
- [ ] Итог, фасилитация (обкатка «утверждение — с источником»), коммит в ветку

## Журнал

| Когда | Шаг | Формат, участники | Итог |
|---|---|---|---|
