# Генератор в проекте

**Назначение:** как генератор пакета работает в open-school. Сокращения, структура, имена и сам генератор — документация платформы: [naming.md](../../../node_modules/dmg-core/docs/reference/naming.md), генератор — [gen.md](../../../node_modules/dmg-core/docs/reference/gen.md).

---

## Команда и раскладка

`bun run gen …` проекта — это `dmg-core gen …` из документации пакета. Раскладка — секция `gen` в [`.dmg/config.json`](../../../.dmg/config.json) (до `dmg-core` 0.9.0 — `dmg-core.json`, D-113 пакета):

| Поле | Значение в проекте |
|---|---|
| `kernel` | `platform/kernel/src` |
| `domain` | `platform/domain/src/{m}` |
| `backend` | `backend/{m}/src` (до 0.8.0 — `app`; старый ключ — ошибка, D-106 пакета) |
| `assembly` | `runners/assembly/src` — сборка (D-OS-4) |
| `domainImport` | `@o-scl/domain/{m}` |
| `package` | `@o-scl/be-{m}` — имя прикладного пакета; `gen module` объявляет его в `runners/assembly/package.json` |
| `appDef` | `platform/domain/src/open-school.app.ts` — генератор вставляет новый модуль в `modules` |

**Имя приложения — `open-school`** (`AppDef`, корневой сегмент `id` графа): так называется платформа, корневой пакет (`open-school`) и репозиторий; scope пакетов — `@o-scl` (правило пакета: имя приложения — имя пакета без scope). «U7 School» — физическая школа, объект в данных, а не приложение.

Из того же файла `arch:check` берёт каталоги слоёв (`OpenSchoolArch` в `scripts/domain-arch.ts`: `gen` — `GenLayout.dirs()`, места слоёв фронта — `layers`, `GenLayout.layerDirs()`; слой поставщика без места — ARC-13), поэтому генератор и проверка не расходятся. Сквозную приёмку делает `scripts/gen-e2e.e2e.ts` (`bun run gen:e2e`, шаг `check`): срез `genprobe` во временной копии проекта со ссылками `node_modules` → biome, tsc, тесты, `ArchChecker`; рабочее дерево не меняется. Виды `dmg-ui` в `gen:e2e` не входят: их приёмка — тесты пакета `dmg-ui`.

## Фронт

Фронт — три дерева (D-OS-7): описание `platform/ui` (`@o-scl/ui`: Def набора, UI-модулей, сторис и экранов), код модуля `frontend/<m>/logic` (`@o-scl/fe-<m>`: реестр, код экранов, тип и тестовые данные сборки), канал модуля `frontend/<m>/<канал>` (`@o-scl/fe-<m>-<канал>`, сейчас `chat`: реестр представлений и представления). Генератор фронта — виды поставщика `dmg-ui` (`providers` в `.dmg/config.json`, D-UI-123 пакета): `ui-module <m> [<раннер>…]`, `story <m> <сторис> <экран>`, `screen <m> <папка> <экран>`, `notification <m> <папка> <уведомление>`; гайд — `node_modules/dmg-ui/docs/guides/gen-kinds.md`. Места и имена пакетов видов — секция `layers` того же файла:

| Слой | Место | Пакет |
|---|---|---|
| `ui` | `platform/ui/src` | `@o-scl/ui` |
| `fe-logic` | `frontend/{m}/logic/src` | `@o-scl/fe-{m}` |
| `fe-chat` | `frontend/{m}/chat/src` | `@o-scl/fe-{m}-chat` |
| `fe-app` | `frontend/app/src` | `@o-scl/fe-app` |
| `chat-kit` (пакета пока нет) | frontend/chat-kit/src (будет) | `@o-scl/chat-kit` |

Виды, суффиксы, дерево — `node_modules/dmg-ui/docs/reference/naming.md`, пакет канала, тесты и генератор — `naming-package.md`, проверка `NM-01` — `naming-check.md`; здесь — только привязка к монорепо.

- `gen ui-module <m> runners/bot --write` пишет описание модуля, реестры `logic` и `chat`, их пакеты (`package.json`, `tsconfig.json` с `extends: ../../../tsconfig.json` и `include: ["src"]`, `exports` — только `"."`; состав — `gen-kinds.md` пакета, §3) и зависимости раннера; запись `workspaces` (`frontend/*/*`) уже есть — затем `bun install`. Руками: `package.json` пакетов — к виду `frontend/school/*` (`scripts` `lint`, `tslint`, `format`, `check`; генератор пишет только `test`), зависимости сверх `@o-scl/ui` и `dmg-ui` — по импортам (ARC-14).
- **Маркер `// gen:*` в существующих файлах — один: `// gen:exports` в конце `platform/ui/src/index.ts`** (экспорт нового UI-модуля генератор вставляет сам). В наборе `platform/ui/src/open-school-ui.set.ts`, модуле `school` и сборках оболочки `runners/bot/src/ui/open-school-bot-codes.ts`, `open-school-bot-views.ts` маркеров нет, и это норма: эти правки генератор не делает, а печатает «Подключи …» — подключение руками. Маркеры есть и в файлах, которые генератор создал сам (новый модуль после `ui-module --write`).
- **Заглушки** — тексты `TODO: …` и `load`, бросающий `Error('TODO…')`: `arch:check` красный (UI-13), пока тексты не заполнены, тесты падают на `load` — до `check` заполнить.
- **Имя экрана и уведомления — по смыслу экрана; префикс модуля — когда без него имя неоднозначно** (`school-hub` → `SchoolHubScreenDef`, `profile-reviews`, `stream-card`; без префикса — когда имя и так определяет экран: `group-request`, `student-card`, `my-tasks`). Генератор префикс не добавляет (`list` → `ListScreenDef`): решает автор. Ограничение — Def всех модулей экспортирует один `platform/ui/src/index.ts`, имя `<Имя>ScreenDef` уникально на весь набор: общее имя (`list`, `card`) двух модулей — конфликт экспорта, значит, одному из них нужен префикс.
- Папка сторис — в каждом из трёх деревьев; тип данных сборки — `*.types.ts`, данные для тестов — `*.test-kit.ts`.
- Реестр кода модуля, которому нужны данные сборки (сведения школы), — класс с фабрикой `<M>Codes.of(facts)` (`school-codes.ts` → `SchoolCodes`), сборка оболочки — так же (`OpenSchoolBotCodes.of(facts)`); в `naming.md` `dmg-ui` §1 и в выводе `gen ui-module` это функция `<m>Codes` — модулю с данными сборки её переписывают в класс. Имя файла то же, `NM-01` его принимает; отступление — ООП проекта (класс с API вместо функции-помощника). Реестр без данных сборки и реестр представлений — значения по пакету (`schoolChatViews`).
- Оболочка канала — в раннере: `runners/<r>/src/ui/` (приложение UI, точки входа, сборки `AppCodeLoaders`/`AppChatViews`, вход графа).
- **Новый канал модуля** (`frontend/<m>/<канал>`, например `web`) — кроме пакета: слои `fe-<канал>` и `<канал>-kit` в `layers` `.dmg/config.json` (поставщик графа объявляет оба; без места любого — ARC-13; по `fe-<канал>` `gen ui-module` пишет пакет канала новому модулю и только для каналов с шаблоном — `chat`, `web`; существующему модулю, как `school`, — руками), канал в `OPEN_SCHOOL_CHANNELS` (`runners/<r>/src/ui/open-school-bot.const.ts`), override D-OS-7 на `frontend/*/<канал>/src/**` и его тесты в `biome.json`, зона в `LAYOUT.channels` (`scripts/ui-file-names.test.ts`). Без override npm-импорты канала молча не проверяются; карта линтера (`frontend/*/*/src`) и `UiCodeScanner` новый канал видят сами. `frontend/<канал>-kit` — места слоёв объявлены в `layers` `.dmg/config.json`, а карта линтера, сканер (раскладка долга `DEBT_LAYOUT` в `scripts/arch-check.ts` — `frontend/*/*/src`), `workspaces` (`frontend/*/*`) и NM-01 их не знают: первый такой пакет добавляет себя во все пять мест — так сделал `frontend/app` (трек `streams-dmg-ui`, Ф7): карта линтера, `DEBT_LAYOUT`, `workspaces`, NM-01 (зона `kits` в `LAYOUT`: по `naming-check.md` §18 это «общие кирпичи канала», для `fe-app` подходит по проверкам — видов UI нет, тест рядом с файлом) и `LAYOUT` в `scripts/ui-file-names.test.ts`.

## Новый прикладной пакет

`bun run gen module <m> --write`, затем `bun install`. При `gen.package` (`.dmg/config.json`) генератор сам пишет пакет `backend/<m>/`: `package.json` (`@o-scl/be-<m>`, `exports` `"."` — `src/index.ts`, зависимости `dmg-core`, `valibot`, `@o-scl/domain`), `tsconfig.json` (`include: ["src"]`) и `@o-scl/be-<m>` в `runners/assembly/package.json` (`naming.md` пакета `dmg-core`, «Пакеты в `monorepo`»). Руками:

- в `package.json` — `scripts` как у соседних пакетов (`lint`, `tslint`, `format`, `check`); зависимости — ровно то, что пакет импортирует (ARC-14, D-OS-4): `valibot` — только при схемах; другие `be-*` не объявляются (ARC-06);
- `src/index.ts`: `export { create<M>Module, type <M>Deps } from './<m>.module';`
- фабрику модуля в `OpenSchoolApp` (`runners/assembly/src/open-school-app.ts`) — маркеров генератора в файле нет.

**Сборщик фактов — суффикс `.collector`** (суффикс проекта, в `naming.md` пакета его нет): класс прикладного слоя, который собирает для UC факты из нескольких портов в один объект для правила домена — `<что>.collector.ts`, класс `<Что>Collector`; образец — `backend/stream/src/group-participant/group-facts.collector.ts` (`GroupFactsCollector`). Генератор его не пишет.

 Маски ARC-06/07 в `biome.json` больше не пополняются: объявление держит ARC-14, границы — `LayerChecker`.

Вход модуля домена для других — `contract.ts` (D-45): генератор создаёт заготовку `contract.ts`, дальше он пишется по образцу `platform/domain/src/wish/contract.ts`. Второй вход — `testing.ts` (D-70): фикстуры владельца для тестов зависимых (`@o-scl/domain/<m>/testing`), импортирует только тестовый код; образец — `platform/domain/src/user/testing.ts`.
