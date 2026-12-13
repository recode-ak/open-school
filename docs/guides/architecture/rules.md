# Правила в проекте

**Назначение:** как каталог правил платформы применяется в open-school. Сам каталог с ID (ARC, DOM, MAN, ERR, API, CODE, TST) — в пакете: [rules.md](../../../node_modules/dmg-core/docs/reference/rules.md). Своих ID правил у проекта нет: строка с ID решения (`D-OS-N`) — проверка проекта по этому решению; правило меняется через решение D-NN ([decisions.md](../../decisions.md) проекта или пакета).

---

## Где проверяется

- **lint** — `biome.json` корня (`overrides`; у пакета — свой `biome.json` в его репо), плагины — `node_modules/dmg-core/biome-plugins/*.grit` (правила DMG принадлежат пакету; корень подключает их из установленного пакета); тест правил проекта — `scripts/lint-rules.test.ts` на фикстурах `lint-fixtures/`, правил на коде пакета — `scripts/lint-rules.test.ts` на `lint-fixtures/` в репо пакета.
- **test** — `bun run arch:check` (`scripts/arch-check.ts`, конфиг проверок из входа графа, `scripts/domain-arch.ts`) и контрактные тесты; всё входит в `bun run check`.
- **снимок** — `bun run docs:gen --check`: объявленное (состав модуля, `callers`, переходы, метки) держит `docs/state/`, тест его не переписывает (тест состава модуля в open-school не пишется — снимок есть); diff снимка читает ревью.
- **review** — ревью по правилам слоя: `docs/product/people/reviewer.md` и каталоги правил пакетов.

## Что блокирует, что нет

Блокируют проверки всего кода проекта: домен, модули, корень сборки, раннеры, описание и пакеты фронта (`platform/ui`, `frontend/*/*`) и оболочка канала (CODE-02 — lint и на них); код пакета проверяется в его репо. ARC-04, ARC-06…08, ARC-13…16 и UI-28…UI-34 (слои `dmg-ui`) — `arch:check` (`LayerChecker`, `UnitChecker` пакета), lint их не дублирует. В UI (stories, рендереры) DOM-01 проверяется review: stories и экраны принимают решения только через доменный API, поля state/`view()` — только для рендеринга (D-72, DOM-18 — review).

## Привязка правил к пакетам проекта

| ID | В проекте |
|---|---|
| ARC-01 | платформа — `dmg-core`; общего пакета приложения нет: логгер и часы — сборка `@o-scl/assembly`, markdown — раннер (D-OS-3, D-OS-5); старый UI снят, вернуть нельзя — D-OS-14 |
| ARC-02 | домен — `@o-scl/domain` (`platform/domain`), под ним `@o-scl/kernel` (`platform/kernel`: `TimeZoneVo`, `LocalZone`; видит только корень `dmg-core` и `valibot` — lint, D-OS-3) |
| ARC-04 | контракт модуля — `@o-scl/domain/<m>/contract` (публичны только `contract` и `testing`); фронту (`platform/ui`, `frontend/*/*`) — тоже, плюс корень `@o-scl/domain` (`AppDef`); файлы вне слоёв (`scripts/`, вход графа) — тоже только `contract`: отступлений у правил фреймворка нет (D-111 пакета); модуль домена не импортирует корень `@o-scl/domain` — ARC-04, `LayerChecker` `dmg-core` 0.8.1 (D-112) |
| ARC-06 | прикладной пакет модуля — `backend/<m>` (`@o-scl/be-<m>`); чужие пакеты, сборка и раннеры — `arch:check` (`LayerChecker`, каталоги слоёв — `gen` и `layers` в `.dmg/config.json`, `OpenSchoolArch` в `scripts/domain-arch.ts`) |
| ARC-07 | сборка — `@o-scl/assembly` (`runners/assembly/src`, `gen.assembly`; ARC-08 к ней не применяется, D-OS-4): домен — только `contract`, прикладной пакет модуля — только вход `@o-scl/be-<m>` (`index`); `arch:check`, без масок lint |
| ARC-08 | раннеры-процессы — единицы `workspaces` под `runners/` и `authoring/` целиком (код, тесты, скрипты; `runners` в `OpenSchoolArch.at`, D-OS-6, D-OS-7); единица без оси — отказ `arch:check`; вызов операций — через приложение |
| ARC-13 | каталог на месте `{m}` шаблона `gen` без модуля в `AppDef` — нарушение (общее под доменом — `platform/kernel`, D-OS-3); слой поставщика графа без места в `layers` `.dmg/config.json` — тоже (`OpenSchoolArch`) |
| ARC-14…16 | единицы — пакеты `workspaces`: каждый импорт объявлен в `package.json` единицы (ARC-14), между пакетами — только `exports` (ARC-15; раннер бота без поверхности — `"exports": {}`), вход графа `scripts/open-school.graph.ts` не доходит до реализаций и сборки (ARC-16; вход графа видит описание `@o-scl/ui` и оболочку, сборок представлений нет — D-UI-118) |
| ARC-09 | окружение читает только `runners/*/src/main.ts` (lint на `platform/*/src` — в том числе домен и `kernel`, `backend/*/src`, `runners/*/src`, `frontend/*/*/src`); `authoring/*` и `scripts/` — отдельные утилиты, вне правила (на `authoring/*/src` из карты линтера включён только DOM-17: CODE-02, DOM-12, API-05 там не стоят — инструменты авторов без модулей DMG); данные школы — через резолвер (`resolve.school`) или, в коде на `dmg-ui`, данными при сборке кода экранов |
| D-OS-7 | описание и код модуля фронта импортируют из npm только `dmg-ui` (корень), `dmg-core`, `valibot`; канал — ещё `dmg-ui/chat-ui`; тесты — ещё `bun:test`, `dmg-ui/chat-ui` и тестовые входы — lint; пакеты проекта — слои UI-28…UI-34; канал оболочки (`runners/*/src/ui/`) не импортирует файлы раннера вне `src/ui/` (тесту — открыт `runners/<r>/tests/`); фронт и оболочка — без `MdText`, `init(resolve)`, полей с `!`, `AsyncLocalStorage` — `UiCodeScanner` |
| NM-01 | имена и места файлов UI — `scripts/ui-file-names.test.ts` (`UiNamesLayout`: описание, код, канал `chat`, оболочка `runners/bot/src/ui`) |
| ARC-10 | код приложения — `@o-scl/*` (отсекает белый список импортов в `biome.json` пакета) |
| TST-06 | `bun run check` и `bun run arch:check` |
| TST-08 | лишние тесты — признаки Б-n [каталога](../../roadmap/debt/README.md) § 3.1; что и на каком уровне проверять — пирамида пакета (`testing.md`); каждое удаление — строкой «что защищал → где покрыто / почему не нужно» |
| TST-09 | тесты `*.ui-app.test.ts`, `*.scode.test.ts`, `*.ncode.test.ts` не читают Def как данные (`…Def.entries`, `.outcomes`, `.actions`, `.screens`, `.stories`, `.notifications`, `.modules`, `.params`, `.leads`, `.normalize`, `Object.keys/values/entries(…Def`, `ids.screen/story/notification(`; `…Def.at(…)` открыт) — `UiAppTestScanner`; остальное TST-09 (состав, `callers`, метки, переходы) — снимок `docs/state/` и ревью, признаки Б-7, Б-21, Б-22 — [каталог](../../roadmap/debt/README.md) § 3.1 |
| D-OS-12 | роль MENTOR записи (`.isMentor()` или ссылка `.isMentor` — вызов с аргументом не в счёт; `.hasRole(…)`/`.roles.includes(…)` с литералом `MENTOR`) вне `platform/domain/src/user/`, тестов и комментариев — `MentorRoleScanner` |
| D-OS-14 | импорт снятого старого UI (каталог `legacy-ui`, `runners/<r>/src/{core,bridge,controllers}`, токен `bridge` в имени, файлы `bot-transport`, `json-bot-session-repo`, `short-id` и др.) относительным путём или по пакету раннера — из кода пакетов, `scripts/`, тестов и скриптов раннеров — `LegacyUiImportScanner` |
| D-OS-20 | одинаковый строковый литерал или кусок шаблона с кириллицей от 12 знаков в двух и более местах из `frontend/<m>/chat/src` и `frontend/app/src` (без тестов, комментариев, импортов; у шаблона с подстановкой — каждый статический кусок, знаки у разреза сняты); известные копии — список `KNOWN_TEXT_COPIES` (текст и модули) с записью долга, известный текст в другом наборе модулей и снятая копия в списке — тоже нарушения — `TextCopyScanner` |
| D-OS-21 | запись `work/` (кроме служебных) и карта `work/maps/` названы ссылкой в «В работе» или «Ждёт выпуска» `work/index.md`, ссылка оттуда ведёт на существующую запись — `WorkIndexCheck` |
| D-OS-22 | строковый литерал с кириллицей от 12 знаков в `expect(…)` (с цепочкой матчеров) теста `runners/bot`, `frontend/<m>/chat/src`, `frontend/app/src`, дословно найденный в `.snap` своего пакета или снимков бота, — нарушение; эхо входа (тот же литерал в файле вне `expect` и не в имени теста) — нет; известные — храповик `KNOWN_SNAPSHOT_LITERALS` (файл → число; пуст с 2026-12-13) — `SnapshotLiteralScanner` |

Тестирование бота — [ui-module.md](./ui-module.md) § 3 и [test-worlds.md](../testing/test-worlds.md).

## Новая проверка проекта

Какой уровень выбрать для нового свойства (тип, линтер, `arch:check`, снимок, тест, ревью) — правило выбора в разделе «Уровни проверки» [rules.md](../../../node_modules/dmg-core/docs/reference/rules.md) пакета. Общее для потребителей пакета — правило пакета (ID пакета); решение проекта ложится так:

1. Решение `D-OS-<n>` в [decisions.md](../../decisions.md) — признак, зона, проверка, цена, как переиграть.
2. Класс-сканер `scripts/<имя>-scanner.ts` (строки — наследник `LineScanner`, разбор импортов — `ImportTargets`) и его тест на файлах в памяти, не на настоящем дереве: дерево проверяет один шаг `arch:check`.
3. Вызов в `runProjectChecks` (`scripts/arch-check.ts`).
4. Строка в таблице «Привязка правил к пакетам проекта» выше — ID правила пакета или `D-OS-<n>`.
5. Линтер — вместо шагов 2–3: `override` в `biome.json` и фикстура в `lint-fixtures/` (`scripts/lint-rules.test.ts`).

Кандидат в машинную проверку — запись в [discussion.md](../../roadmap/discussion.md) (DISC-OS-12) со счётом повторов; третье замечание ревью одного вида — повод вернуться к правилу выбора.
