# Ревью т25 «Литералы в тестах кода экранов» — `13cefb4cc..65e937d77`

Ревьюер — отдельная комната (Opus), снимок `scode-literals-review` (HEAD `65e937d77`). Режим — «поведение сохраняется»: меняются тест и документы, код экранов не меняется.

## Что проверено (своими прогонами)

- Разведка воспроизведена копией сканера (зона — только `frontend/*/logic/src/**/*.scode.test.ts`, `KNOWN` пуст; входы — `git show <rev>:…`): main `13cefb4cc` — 30 литералов в 13 файлах из 57; HEAD — 27; `study-pause` `0ea0571c3` — 34. Строки совпали с таблицей брифа и со списком «Паузы» (`pause-term.scode.test.ts:151,204,290,310`, `shared/study-hub.scode.test.ts:824,825`).
- Разбор по группам: 10 + 3 + 5 + 2 = 20 «имена и данные», 1 + 4 + 2 + 3 = 10 «строки кода» — сходится.
- Мутация кода экрана: `stream-next.scode.ts:153` `preference[preference]` → `preference.wants_next` — `stream-next.scode.test.ts`: 18 pass, 7 fail, среди них все три теста с `UNDECIDED`. Без мутации — 25 pass. Откат правкой файла.
- Обратная сторона: слово в `stream-next-data.ts:25` изменено — `open-school-bot.preview.test.ts`: 7 fail (см. находку 4); `scode`-тест — 25 pass. Откат правкой файла. Без мутации — 503 pass.
- Пример берёт ту же строку: `stream-next.screen.ts:95,110,139` — `STREAM_NEXT_TEXTS.preference.undecided`.
- Ссылки брифа файл:строка сверены: `questionnaire-world.test-kit.ts:73,190`, `option-line.ts:16`, `option-line.test.ts:13`, `catalog-title.ts:23`, `catalog-title.test.ts:27`, `stream-fields.ts:31`, `stream-invite.scode.ts:68`, `stream-invite.view.ts:14`, `stream-status.ts:44`, `stream-card.screen.ts:62`, `study-record-marks.ts:39`, `study-record-marks.test.ts:64`, `study-hub.scode.test.ts:38`, `snapshot-literal-scanner.test.ts:120`, `rules.md:40`, `.snap:1186` — верны. У `StreamStatusMarks` своего теста нет (`git grep StreamStatusMarks -- '*.test.ts'` — только `legend()` в `stream-catalog.scode.test.ts:67`).
- Границы: `.snap` не менялись (`git diff --stat` — 5 файлов, снимков нет); тесты «Паузы» и код экранов не тронуты; сканер — только комментарий шапки; случай «логика экрана — вне зоны» уже есть (`snapshot-literal-scanner.test.ts:120`).
- `bun run tslint` — exit 0; `bun run arch:check` — 0 нарушений; `bun run docs:check` — 0 нарушений (191 документ). Бриф — 6529 знаков (≤ 10 КБ).
- Дерево снимка после мутаций чистое (`git status --short` пусто).

## Находки

### Замечания

1. **`docs/decisions.md:456` (пункт «Зона — без тестов кода экрана»), бриф «Решение о зоне» → довод «без имён мира сканер не отличит — у литерала нет признака» неверен; «храповик на 20» занижен.** Проверено: `git grep -F "<литерал>" -- 'frontend/**/*.test-kit.ts'` по каждому из 30 — 13 литералов имён и содержимого анкеты дословно лежат в мире своего пакета (`profile-world.test-kit.ts`, `peer-review-campaigns.test-kit.ts`, `questionnaire-world.test-kit.ts`, `learning-world.test-kit.ts`, …), ни одна из 10 строк кода экрана там не лежит. Признак есть — продолжение правила эха (литерал есть во входе мира теста). Вывод о зоне от этого не меняется: и с таким эхом осталось бы 17 срабатываний (10 строк кода, 5 строк формата `OptionLine`/`CatalogTitle`, 2 подписи поля домена), из них по самому разбору убирать надо только 3. Решает другое: посылка сканера «нашёлся в `.snap` — значит держит снимок» для `scode` ложна, потому что данные снимка — из примеров. Кроме того, «войти целиком» дало бы храповик не на 20, а на 27 литералов (30 − 3): 7 оставшихся строк кода тоже никто не уберёт — по разбору они единственная связь кода с примером. Чинить: главный довод — ложная посылка, довод «нет признака» заменить; вариант «эхо через мир пакета» внести в отвергнутые. Критерий — «решение о зоне с доводом» из рамки; сценарий: следующая работа переиграет решение, опираясь на ложный довод, или наоборот, не увидит дешёвого варианта. Причина: `не применено` (довод не сверен поиском).

2. **Сдача не оформлена** — `work/works/2026-12-18-scode-literals/work.md`: в брифе нет раздела «Сдача» (`node_modules/dmg-core/docs/product/processes/stages/implementation.md` § «Сдача»). Проверки есть, но разбросаны по журналу. Нет ответов на два вопроса (крайние случаи; лишние тесты — уместен: три теста по исходу частично повторяют `test.each` выбора `stream-next.scode.test.ts:169`, но проверяют весь `data`, так что не лишние). Нет «мутаций нет / мутации руками», «сомнений» и «хвостов». Нет признака мест правки (литерал «Пока не решил» в других `scode`-тестах — поиск с командой). Не блокирует: доказательства в журнале есть и воспроизводятся. Причина: `не применено`.

### Мелочи

3. **`docs/decisions.md:456`, `docs/guides/architecture/rules.md:40`, `scripts/snapshot-literal-scanner.ts:17-18` → «код экрана в снимок не попадает» / «снимок строится не из кода экрана» — неточно.** `ScreenPreview` зовёт код экрана для доступности и дверей: `node_modules/dmg-ui/packages/core/src/runtime/screen-preview.ts:32` — не зовутся только «порты, наблюдатель и `load`»; `node_modules/dmg-ui/packages/core/src/runtime/screen-unit.ts:260` — `present` берёт `availability` и `fields` у кода. В снимок от кода попадают состав кнопок и 🚫 (`.snap:473-478`, `streamInvite closed`: «[🚫 📝 Записаться]»). Не попадают данные `load` и тексты причин: рендерер печатает только текст и подписи, `runners/bot/tests/helpers/telegram-snapshot-renderer.ts:85-92`. Точнее так: «данные и тексты кода (`load`, причины доступности) в снимок не попадают». Там же в брифе `open-school-bot.preview.test.ts:660` названа как `ScreenPreview`, а там `ExamplePreview` — он оборачивает `ScreenPreview` (`node_modules/dmg-ui/packages/core/testing/preview/example-preview.ts:38`). На выводы это не влияет.

4. **Журнал, строка «правка теста и документы» → «обратная сторона — 5 fail» неверно.** Та же правка `stream-next-data.ts:25` (мой прогон `bun test src/ui/open-school-bot.preview.test.ts` в `runners/bot`) роняет 7 снимков: к пяти названным добавляются `alumniReview selected` и `alumniReview full` (слово есть в `.snap:4024`, `.snap:4048-4051`). Вывод «слово держит снимок» только крепче. Число без своего прогона — `common.md` § «Утверждение — с источником».

5. **`docs/decisions.md:456` → перечень «остальных строк кода» неполон.** Названы подпись статуса потока и причина «Записаться» — это 5 из 7. Не названы «Покинул учёбу» / «Перестал учиться» (`study-hub.scode.test.ts:744,745`): их текст держит свой тест (`study-record-marks.test.ts:64`). Из условия «убрать литерал можно, когда…» выпала вторая ветка брифа: тест сверяет загрузку с `examples.<имя>.data` (`study-hub.scode.test.ts:38`).

6. **Бриф, строка `stream-invite.scode.test.ts:234` → кандидат не назван по существу.** Причина `'Набор на поток закрыт'` (`stream-invite.scode.ts:68`) — копия `StudentErrors.ENROLLMENT_CLOSED.label` (`platform/domain/src/stream/student/student.errors.ts:17`, там с точкой). Соседние экраны берут причину из ошибок домена: `stream-next.scode.ts:106`, `stream-edit.scode.ts:112`, `stream-idle-term.scode.ts:63`. Конкретный кандидат для итога: причина из `StudentErrors.ENROLLMENT_CLOSED.label`, тогда тест ссылается на неё, как `NEXT_DISABLED` (`stream-next.scode.test.ts:40`). Это правка кода, вне границ работы. То же у «кандидат» в строках `stream-card` и `study-hub`: в итоге нужен текст кандидата, одного слова мало.

### Вопрос

7. **Где живёт знание «в `scode` — ссылка на константу, общую с примером»?** Машина его больше не напомнит (зона без `scode`), а `docs/guides/architecture/ui-module.md:68` (тесты кода экранов) о литералах `scode` молчит. Знание есть только в D-OS-22 и в шапке сканера. Нужна ли строка в `ui-module.md` § 3 или в `docs/product/people/test-designer.md:9` — или это кандидат к правилу «текст кода экрана — константой» из брифа? → менеджеру / tech-lead.

## Не просмотрено

`stream-card.scode.test.ts`, `student-card.scode.test.ts`, `profile-reviews.scode.test.ts`, `review-hub.scode.test.ts`, `program-project.scode.test.ts`, `step-done.scode.test.ts` — только строки литералов и их окрестность, не целиком. Классы «имя мира» я сверил по наличию литерала в мире пакета (находка 1), а не чтением каждого теста.

## Вердикт

**Принять после правок.** Правка теста (`stream-next.scode.test.ts`) верна, проверка поведения не потеряна (мутация кода экрана роняет все три теста, слово держит снимок). Решение «`scode` вне зоны» верно. До итога поправить довод в D-OS-22 и брифе (1), оформить сдачу (2); мелочи 3–6 и вопрос 7 — на усмотрение менеджера.
