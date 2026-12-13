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

- [x] Бриф (tech-lead) — утверждения с источником
- [x] Падающий тест (две строки → одна), затем исправление — TDD red → green
- [x] Гейт работы (`bun run check`)
- [x] Ревью — отдельная комната
- [x] Итог, фасилитация (обкатка «утверждение — с источником»), коммит в ветку

## Журнал

| Когда | Шаг | Формат, участники | Итог |
|---|---|---|---|
| 2026-12-13 | Бриф | tech-lead, менеджер сам | утверждения с источником (выше); правка только сборки бота |
| 2026-12-13 | Реализация | test-designer → developer, TDD | красный: две строки `error` (текст `CodeDefect` от `LoggedUiObserver` и «дефект кода уведомления»); зелёный после правки сборки |
| 2026-12-13 | Гейт работы | `bun run check` | зелёный: 5841 тест |
| 2026-12-13 | Ревью | отдельная комната: reviewer; Opus; ≈ 95 тыс. токенов, 3 мин | «принять»; заметки к тесту 1 (лишняя пауза по таймеру, Б-23) и 2 (проверка лога пакета во втором тесте, Б-9) — приняты, сделано; 3 снята вместе с 2; вне рамки — ниже |
| 2026-12-13 | слияние | координатор | `92c82a630` в `main`; `bun run check` на `main` зелёный (5841); расход сессии исполнителя (`bun run trails --worktree`): 11:41–11:49, 66 ходов, ≈ 219 тыс. новых токенов, из них ревью ≈ 106 тыс. |

## Итог

- **Сделано:** `UiNotifier` в сборке бота (`runners/bot/src/ui/open-school-bot.ts`) получает `spec.observer`, а без него — наблюдатель без записи; беседе — `LoggedUiObserver`, как было. Дефект кода уведомления — одна строка `error` (и одно сообщение админам через `TelegramLogger`); дефекты экранов беседы и действий уведомления — в лог, как было. Тест — `runners/bot/src/ui/open-school-bot.notifier-log.test.ts`. JSDoc `observer` в `open-school-bot.types.ts` уточнён.
- **Долг:** C-DEBT-111 снят — запись удалена из `docs/roadmap/debt/code.md`; новых записей нет.
- **Вне рамки (ревью):** 1) `logError` у `UiNotifier` (`dmg-ui`) не несёт `trace`/`correlationId` события — снятая строка `LoggedUiObserver` их несла; связать дефект уведомления с цепочкой запроса теперь можно только по `eventId` — кандидат в заявку `dmg-ui`, если это нужно эксплуатации. 2) В проекте нет теста, что без `spec.observer` дефект экрана беседы идёт в лог (`UiChatWorld` всегда передаёт `MemoryUiObserver`) — пробел был и до работы.

## Фасилитация

- **Почему процесс пропустил:** двойная запись появилась, когда сборка бота перешла на `LoggedUiObserver` пакета (JSDoc пакета прямо предупреждает про `UiNotifier`), а один наблюдатель уже раздавался и беседе, и уведомлениям. Ловить должно было ревью той работы — сверкой JSDoc зависимости с местом сборки; поймало ревью следующей (`work/archive/2026-12-13-platform-0-34/work.md`).
- **Обкатка «утверждение — с источником»:** бриф из шести утверждений с местами в коде; ревьюер сверил каждое по месту и сам дошёл до соседних путей (`Conversations` → `NotificationActions`, `UiChatWorld`) — ревью короткое, без вопросов к брифу. Издержка — одна опечатка в пути, поймана до ревью. Оставить: для баг-фикса дёшево и ускоряет приёмку.
