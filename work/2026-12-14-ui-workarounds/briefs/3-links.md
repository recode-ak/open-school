# Бриф Ф3. Подписи ссылок уведомлений и адрес группы в ветке записи

## 1. Цель и режим

Кнопка-ссылка трёх уведомлений говорит, что сделать (D-UI-175, «своя подпись ссылки»); строка «кнопка — что за ней» называет ту же подпись. Адрес группы экрана «✅ Запись прошла» — в ветке записи `enrolled|active` (путь ссылки проходит ветви варианта, UI-43). Режимы: подписи — дефект; `streamEnrolled` — поведение сохраняется.

## 2. Границы

- Уведомления `questionnaireContinue`, `enrollmentApproved`, `studentReinstated` (Def — `platform/ui/src/…`, пути — `plan.md` § 2), строка кнопок `frontend/streams/chat/src/shared/enrolled-buttons-text.ts`, представления «принял» и «вернул».
- Экран `streamEnrolled`: `platform/ui/src/streams/shared/enroll-data.ts` (`StreamEnrolledFields`), Def (`link`), код `frontend/streams/logic/src/enroll-in-stream/stream-enrolled.scode.ts`, представление `frontend/streams/chat/src/enroll-in-stream/stream-enrolled.view.ts`.
- Вне фазы: `questionnaireInvited` (его ссылка «Анкета» — не в рамке), карточка потока (`groupInviteUrl` в `stream-data.ts` — другой экран, не обход), тексты уведомлений.

## 3. Было → станет

| Где | Было | Станет |
|---|---|---|
| `questionnaireContinue.links` | `[QuestionnaireScreenDef]` → «Анкета» | `[{ screen: QuestionnaireScreenDef, label: '▶️ Продолжить анкету' }]` |
| `enrollmentApproved.links` | `[StudyHubScreenDef]` → «🎓 Моя учёба» | `[{ screen: StudyHubScreenDef, label: '🎓 Начать учёбу' }]` |
| `studentReinstated.links` | то же | `[{ screen: StudyHubScreenDef, label: '🎓 Продолжить учёбу' }]` |
| `EnrolledButtonsText.lines(hasInvite, study)` | `StudyHubScreenDef.label — study.` | подпись ссылки из Def уведомления (`NotificationDef.linkLabel(StudyHubScreenDef)`) — один источник; «вернул» — «с того места, где остановился» (без повтора «продолжить») |
| `StreamEnrolledFields` | `groupInviteUrl` на верхнем уровне | в ветке `enrolled|active`; `link: 'enrolled.groupInviteUrl'` |

## 4. Что уже есть

- `NotificationDef.linkLabel(screen)` — `node_modules/dmg-ui/packages/core/src/manifest/notification-def.ts:92`.
- Подпись «▶️ Продолжить анкету» — та же, что у действия карточки «Моих задач» (`platform/ui/src/tasks/view-my-tasks/my-tasks.screen.ts`, `continueQuestionnaire`).
- Долг: DISC-OS-51, DISC-OS-52 закрываются (запись — при закрытии работы); D-DEBT-45 — снимок уведомления без кнопок: подписи держат e2e и тесты бота, не снимок.

## 5. Контракты

Формы выше. Сигнатура строки кнопок — на усмотрение developer (подпись — параметром, а не чтением `StudyHubScreenDef.label`).

## 6. Сохраняемое поведение (`streamEnrolled`)

Снимки превью `streamEnrolled` (все примеры) — без изменений; тесты кода экрана — те же ожидания по смыслу (поле — в записи).

## 7. Случаи

1. `runners/bot/src/ui/open-school-bot-questionnaire.test.ts:257` («продолжим») — кнопка «▶️ Продолжить анкету», нажатие открывает вопрос; приглашение (`questionnaireInvited`) — прежняя «Анкета».
2. `runners/bot/tests/e2e/streams-enroll.e2e.test.ts:457`, `:573` — кнопка перехода «🎓 Начать учёбу» / «🎓 Продолжить учёбу»; текст содержит строку с той же подписью.
3. Снимки превью уведомлений `enrollmentApproved`, `studentReinstated` — строка «🎓 Начать учёбу — первый шаг и программа модуля.» / «🎓 Продолжить учёбу — с того места, где остановился.».
4. `stream-enrolled.scode.test.ts` — `groupInviteUrl` внутри `enrolled`; характеризация снимков — зелёная до и после.

## 8. Критерии приёмки фазы

spec 7, 8. `arch:check` (UI-13, UI-43, CH-01) — без нарушений; гейт фазы зелёный.

## 9. Документы

`docs/state/` — `bun run docs:gen`. Концепции модулей: `git grep -n "Моя учёба\|«Анкета»" -- platform/ui/docs` — упоминание подписи ссылки привести.

## 12. Комнаты

В комнате брифа; ритм — пачкой.

## Вердикты

- **tech-lead:** согласен.
- **test-designer:** согласен — подписи кнопок держат тесты бота и e2e (снимок их не видит).

## 14. Сдача

**Статус:** готово (комната брифа).

**Сделано:** `links` трёх уведомлений — `{ screen, label }`; описания и комментарии Def — с новой подписью; `EnrolledButtonsText.lines(def, hasInvite, study)` берёт подпись из `def.linkLabel(StudyHubScreenDef)` (ссылки нет — бросок: дефект кода, не данные); «вернул» — «с того места, где остановился»; `groupInviteUrl` — в ветке `enrolled|active`, `link: 'enrolled.groupInviteUrl'`, код и представление — по записи; `docs/state/` (5 страниц).

**Отступления от брифа:** e2e `streams-enroll` (случай 2) сверяет подпись кнопки с `linkLabel` Def и «строка называет ту же кнопку» (`${open.text} — `), а не литералом: литерал строки — в снимке, D-OS-22 (`arch:check project`) его запрещает; точный текст строки держит снимок (случай 3). Концепции модулей (`platform/ui/docs/`) подписи ссылок этих уведомлений не называют — не затронуты.

**Проверки:** до кода — 13 красных (тесты бота анкеты: подпись `LINK` у напоминания; e2e записи и возврата; данные `streamEnrolled`); после — зелёные; снимки превью уведомлений `enrollmentApproved` (5) и `studentReinstated` (6) — только строка учёбы; снимки `streamEnrolled` — без изменений (характеризация); гейт фазы — зелёный, 33,2 с (первый прогон — красный `arch:check project` D-OS-22 и `tslint` в правке e2e, исправлено).

**Крайние случаи:** без ссылки на группу — строка учёбы одна (снимки `noLink`); заявка `requested` и «записи нет» — без кнопки, как прежде (тесты кода). **Лишних тестов** нет; удалённых нет.

**Сомнения ревьюеру:** приглашение к анкете (`questionnaireInvited`) по-прежнему ведёт кнопкой «Анкета» — вне рамки (spec, «Граница»); кандидат, если ux сочтёт тем же дефектом.

**Хвосты:** правило D-OS-22 не названо в брифе (tech-lead) — круг гейта.
