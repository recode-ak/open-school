# Сдача 3 — специалисты и карта ссылок (2026-12-14)

Исполнитель в шляпе documentalist, отдельная комната; бриф — [part-3.md](../briefs/part-3.md). База — `b4c1b982f`; поставка — `dmg-core` `0.21.8`, `dmg-ui` `0.39.0` (`node_modules/<пакет>/package.json:3`). Правлено 29 файлов (`git diff --shortstat`: 51 строка добавлена, 55 снято), перестроек нет. Лист для Нурболата — [specialists.md](../specialists.md).

**Как собрана картина.** Листы охвата — `find docs/product docs/guides platform/domain/docs platform/ui/docs docs/roadmap -name '*.md'` — 100 файлов. Входящие и исходящие ссылки — разовым скриптом по `git ls-files -co --exclude-standard -- '*.md' '*.txt' '*.ts' '*.json'` без `node_modules`, `docs/state`, `work/archive`, `data` (3192 файла): ссылки Markdown и пути кодом `docs/…`, `platform/…`, `work/…`. Ссылки листов основы — тем же приёмом по `node_modules/dmg-core/docs/product/**` и `node_modules/dmg-ui/docs/product/**` (32 файла): битых нет, кроме примеров в блоках кода `extending.md`.

**Счёт брифа.** «Тринадцать листов» `dmg-core` — это двенадцать специалистов и общий блок (`ls node_modules/dmg-core/docs/product/people/`: 14 файлов с `index.md`). Шестнадцать специалистов — 12 ядра, 3 слоя UI, voice школы.

## 1. Специалисты

Колонка «Навык пакета» — лист, по которому специалист делает своё дело; «нет» — пробел основы (раздел 4).

| Специалист (откуда) | Вопрос | Навык пакета | Листы школы («Знания проекта») | Находки |
|---|---|---|---|---|
| user (ядро) | есть ли у человека боль и по чему он поймёт, что она снята | гайда нет: шаги — `node_modules/dmg-core/docs/product/processes/stages/modeling.md`; формы файла персоны в поставке нет | `docs/product/about/personas/index.md`, `traits.md` | чисто; пробел формы персоны известен (R-39, строка 5) |
| product (ядро) | чью боль снимаем, зачем и что не входит | моделирование и разработка продукта основы; листа «как описать продукт» нет (R-39, строка 5) | ценности, основатель, определение продукта, персоны, «Куда растёт продукт», планы, нумерация, учебный контент | снят пересказ правил выбора персон (было `docs/product/people/product.md` § «Дополнительно к „На что смотришь“»; владелец — `docs/product/about/personas/index.md:23`, основа уже отсылает к нему — `node_modules/dmg-core/docs/product/people/product.md:14`); подпись «Определения продукта» была темой; **не снято:** «Ценности — на страже» (`docs/product/people/product.md:18`) пересказывает `docs/product/about/values.md` § 1–3, 6, хотя основа говорит «остальные ценности — по его листу ценностей» (`node_modules/dmg-core/docs/product/people/product.md:25`) — раздел ждёт просмотра Нурболата в работе `values-voice` |
| domain-modeler (ядро) | что происходит в системе, чьё это и как связано | `node_modules/dmg-core/docs/guides/index.md` (гайды видов), `node_modules/dmg-core/docs/reference/domain-modeling.md` | состояние, концепции доменных модулей | чисто |
| architect (ядро) | выдержит ли устройство | **нет своего листа:** «вход пакета → оглавление → лист» (`node_modules/dmg-core/docs/product/people/architect.md:37`); в навыках слоя он не упомянут (`grep -n -i architect node_modules/dmg-core/docs/guides/*.md node_modules/dmg-ui/docs/guides/layer-*.md` — пусто) | стек, «Куда растёт продукт», релиз, данные, бэкап | «втором канале» повторяло основу (`…/architect.md:16`) — снято; основа требует запись в стек «с датой» (`…/architect.md:58`) — спорит с листом стека школы |
| tech-lead (ядро) | что уже есть, куда кладётся, какими фазами | `node_modules/dmg-core/docs/guides/layer-review.md` § 1–2, `node_modules/dmg-ui/docs/guides/layer-review.md`; проектирование основы | раскладка, именование, правила проекта, состояние, долг | пункт «места — поиском по понятию» общий, взят платформой (R-39, строка 8) — стоит до подъёма; из примера сняты имена работ и фаз |
| test-designer (ядро) | какими случаями закрепить поведение | `node_modules/dmg-core/docs/guides/layer-code.md` и `node_modules/dmg-core/docs/reference/testing.md` § 3; для UI — `node_modules/dmg-ui/docs/reference/testing.md` | маршрут тестирования, тестовые миры | путь навыка называл только ядро — добавлен слой UI; основа называет «навык тестирования слоя» без ссылки (`node_modules/dmg-core/docs/product/people/test-designer.md:34`) |
| developer (ядро) | как сделать заказанное просто и как здесь принято | `node_modules/dmg-core/docs/guides/layer-code.md`, `node_modules/dmg-ui/docs/guides/layer-code.md` → гайд вида | раскладка, именование, команды и гейт, **правила проекта — добавлены** | правила проекта (`docs/guides/architecture/rules.md`) были только у reviewer и tech-lead, а проверки проекта роняют гейт у автора кода; пункт «класс, а не функция-помощник» — второе место правила (`AGENTS.md`, «Код и платформа», первый пункт списка) — не трогал: `AGENTS.md` правит подъём; из пункта снято имя работы |
| reviewer (ядро) | сделано ли заказанное и можно ли с этим жить | `node_modules/dmg-core/docs/guides/layer-review.md` § 5, каталоги правил обоих пакетов | правила проекта | путь каталога правил называл только ядро — добавлен слой UI; основа называет «правила слоя» без ссылки (`node_modules/dmg-core/docs/product/people/reviewer.md:32`) |
| data-keeper (ядро) | что станет с лежащими данными | `node_modules/dmg-core/docs/guides/layer-review.md` § 4 | данные, бэкап, `AGENTS.md` «Данные пользователей» | чисто; ссылка на `AGENTS.md` оставлена — там запреты |
| security-auditor (ядро) | можно ли этим злоупотребить | `node_modules/dmg-core/docs/guides/layer-access.md`, `node_modules/dmg-ui/docs/guides/layer-access.md` | ценности, состояние (Policy), данные | пункт о пути файла повторял основу (`node_modules/dmg-core/docs/product/people/security-auditor.md:18`) — оставлена привязка: каталог `data/` |
| documentalist (ядро) | найдёт ли следующий то, что теперь известно | `node_modules/dmg-core/docs/reference/docs-format.md`, `node_modules/dmg-core/docs/product/extending.md` | «Где лежит документация», проверка ссылок, каталоги истории | чисто |
| facilitator (ядро) | что в нашей работе привело к этому | `node_modules/dmg-core/docs/product/processes/stages/facilitation.md` | дополнения нет; `work/observations.md` называет основа | чисто |
| ux (слой UI) | как дойти до результата коротким путём | таблица гайдов в листе (`node_modules/dmg-ui/docs/product/people/ux.md:42`) | принципы пути, голос, концепции UI-модулей | чисто; принципы пути по умолчанию придут из пакета (R-39, Т24) |
| ui (слой UI) | что человек видит на шаге | `node_modules/dmg-ui/docs/guides/channel-package-view.md` § 5, `messenger-package.md`, `frontend-tasks-fields.md`, `frontend-tasks-form.md` | чат, принципы пути, голос | чисто |
| tester (слой UI) | что человек увидит на самом деле | `node_modules/dmg-ui/docs/guides/story-screen-notification-run.md` § 9, `telegram-checks.md`, `web-channel-checks.md` | проверка релиза, тестовые миры, виды проверки бота | раздел «Дополнительно к „Живой прогон“» повторял основу (`node_modules/dmg-ui/docs/product/people/tester.md:34`) — снят; привязка (dev-бот, `KEEP_WORLD=1`, пример) перенесена владельцу — `docs/guides/testing/live-run.md` § 4 |
| voice (школа) | как платформа говорит с человеком | нет: специалист школы без основы (R-39, Т26) | ценности, голос, чат | не трогал: лист переедет в `dmg-ui`; шесть ссылок на `docs/product/about/voice.md` — по одной на раздел |
| общий блок (ядро → слой UI → школа) | — | «Слои и навыки», «Где искать» | персоны, ценности, определение продукта, фронт проекта, **UI-модуль проекта — добавлен** | `docs/guides/architecture/ui-module.md` не был назван ни в одном дополнении (только оглавление навыка); строки «как и чем тестировать» и «какой командой проверить» (`docs/product/people/common.md:23`) — общие вопросы, в основе их нет |

Все листы «Знаний проекта» существуют — `bun run docs:links` зелёный. Подписи — ситуации, кроме трёх исправленных («Определение продукта» в общем блоке, у product и в дополнении разработки).

## 2. Листы: кто ведёт, находки, что сделано

Строка — лист или группа однотипных; «вход, оглавление, специалисты» — кто приводит по пути загрузки.

| Лист | Кто ведёт | Находка | Что сделано |
|---|---|---|---|
| `docs/product/about/founder.md` | product, общий блок, моделирование | **ни в одном оглавлении** | строка в `docs/index.md`, «Продукт» |
| `docs/product/about/personas/index.md` и 12 файлов под ним | общий блок, product, user; три дополнения процесса | **оглавление персон не названо ни в одном оглавлении**; у файлов персон нет «Назначения» | строка в `docs/index.md`; шапки персон не трогал — форма придёт из пакета (R-39, строка 5) |
| `docs/product/about/voice.md` | ui, ux, voice, общий блок, приёмка | в оглавлении стоял ссылкой внутри подписи ценностей | своя строка в `docs/index.md`; ссылка на лист специалиста в шапке оставлена — содержание голоса |
| `docs/product/about/values.md` | общий блок, product, security-auditor | раздел «Кто следит» — ссылки вверх на специалистов | не трогал: содержание ценностей |
| `docs/product/about/product.md` | `docs/index.md`, общий блок, product, разработка | раздел «Стиль общения» — повтор строки раздела «Ценности» того же листа | раздел снят |
| `docs/product/about/ux.md` | `docs/index.md`, ux, ui | строка о выборе набранным текстом неточна | раздел 5 сдачи |
| `docs/product/about/tech-stack.md` | `docs/index.md`, architect, реализация | — | — |
| `docs/product/index.md`, `people/index.md`, `manager.md` | `llms.txt`, `AGENTS.md` | — | — |
| `docs/product/people/*.md` (16) | `people/index.md` | раздел 1 | раздел 1 |
| `docs/product/processes/development.md` | `docs/product/index.md`, `AGENTS.md` | ссылка вверх на `AGENTS.md` в «Знаниях проекта»; две подписи-темы; очереди, нумерация и команды названы и здесь, и в `manager.md` | ссылка снята, подписи — ситуации; повтор с менеджером оставлен (сомнения) |
| `docs/product/processes/stages/modeling.md` | `docs/product/index.md` | пункт «актор и рядом, и на расстоянии» — пересказ листа персон, на который ведёт строка «Знаний» | пункт снят |
| `docs/product/processes/stages/acceptance.md`, `implementation.md` | `docs/product/index.md` | у приёмки ссылка на голос дважды | вторая снята |
| `docs/guides/architecture/index.md` и 8 листов | `docs/index.md`, общий блок; developer, tech-lead, reviewer, product, documentalist | `rules.md:12` — путь вверх на лист reviewer; `layout.md:29` — пересказ листа релиза и ссылка на `README.md`; `ui-module.md` назван ещё и в навыке тестирования (с разделом) | ссылка вверх снята; пересказ заменён ссылкой; двойное упоминание оставлено — оно с разделом и по делу |
| `docs/guides/channels/chat.md` | `docs/index.md`, ui, voice | назван ещё в навыке контента строкой «не сюда» | оставлено |
| `docs/guides/ops/index.md` и 4 листа | `docs/index.md`, `llms.txt` (команды); developer, architect, data-keeper, security-auditor, менеджер | навыки эксплуатации и тестирования называют друг друга; три листа ссылаются на `AGENTS.md` «Данные пользователей» | оставлено: переход между навыками нужен, запреты данных — у `AGENTS.md` |
| `docs/guides/testing/index.md`, `release-check.md` | `docs/index.md`, test-designer, tester | `release-check.md:39` — ссылка на дополнение разработки (что остаётся в архиве) | оставлена: нужна тому, кто закрывает выпуск |
| `docs/guides/testing/live-run.md` | навык тестирования, tester | ссылка вверх «лист tester школы» | заменена знанием: сверка шага с концепцией модуля, пример, `/start` dev-боту |
| `docs/guides/testing/test-worlds.md` | навык тестирования, test-designer, tester | шапка «концепция… вместо ручных JSON-фикстур» — не вопрос листа; две ссылки-повтора в «Связанных файлах» | шапка — один вопрос; повторы сняты |
| `docs/guides/content/` (8 листов) | `docs/index.md`, product, разработка | запрет переменных-заменителей — и в навыке, и в `AGENTS.md` | не трогал: листы контента |
| `platform/domain/docs/` (7), `platform/ui/docs/` (5) | `docs/index.md`, domain-modeler, ux | у всех «Назначение» и «Текущее состояние»; ссылки — вбок, с разделом | — |
| `docs/roadmap/index.md` | `llms.txt`, `docs/index.md`, общий блок, product, менеджер, разработка | двенадцать подписей — темы («концепция системы вклада») | подписи — ситуации |
| `docs/roadmap/stages.md` | оглавление планов, architect, product | ссылка вверх на своё оглавление | снята |
| шесть заготовок: `content-management.md`, `contribution-system.md`, `course-module-history.md`, `schools-system.md`, `sessions-system.md`, `tasks-system.md`; седьмая — `metrics/digital-passport.md` | оглавление планов, `stages.md` | нет «Назначения»; у двух — путь вверх (процесс, `stages.md`) | «Назначение» одним вопросом; пути вверх сняты; статус-цитаты под шапкой не трогал |
| `docs/roadmap/metrics/metrics-system.md`, `metrics-conception.md`, `peer-review-system.md` | оглавление планов, `stages.md` | «Связанные документы»: общие ссылки на продукт, концепцию и реестр решений без ID | у `metrics-system.md` и `digital-passport.md` сняты; остальные «Связанные документы» оставлены (сомнения) |
| `docs/roadmap/deferred-features.md`, `my-profile.md` | оглавление планов, менеджер | шапки и разделы со сделанным | не трогал — раздел 7 |
| `docs/roadmap/debt/README.md`, три реестра, `discussion.md` | оглавление планов, tech-lead, менеджер | реестры долга названы только в README долга, оглавление планов ведёт на README | оставлено: README — вход каталога; § 1–4 не трогаются |

**Листов вне дерева нет:** `bunx dmg-core docs --check` без предупреждений DOC-05; по карте у каждого листа есть входящая ссылка с пути загрузки. Без оглавления были три листа продукта — включены.

## 3. Снятые ссылки

Восемнадцать ссылок и пять пересказов.

| Где | Что | Причина |
|---|---|---|
| `docs/product/about/product.md`, «Стиль общения» | раздел со ссылкой на голос | повтор внутри листа |
| `docs/guides/architecture/rules.md`, «Где проверяется» | путь на лист reviewer | вверх: лист знаний → специалист |
| `docs/guides/architecture/layout.md`, «Состояние» | `README.md` «Релизы и деплой» и фраза о релизе с миграцией | вверх и пересказ `docs/guides/ops/release.md:15`; «шаг с данными — с подтверждения Нурболата» держит `AGENTS.md`, «Данные пользователей», на него ведёт `docs/guides/ops/release.md:3` |
| `docs/guides/testing/live-run.md` § 4 | «лист tester школы» | вверх; знание внесено на место |
| `docs/guides/testing/test-worlds.md`, «Связанные файлы» | `ui-module.md` § 3, `lesson-design` | повторы строкой выше и § 6 |
| `docs/product/people/product.md` | раздел о выборе персон и якорь основы | пересказ листа персон |
| `docs/product/people/tester.md` | раздел «Дополнительно к „Живой прогон“»: якорь основы, `live-run.md` § 3 | повтор основы; привязка — у владельца |
| `docs/product/processes/development.md` | `AGENTS.md` | вверх: процесс → вход |
| `docs/product/processes/stages/acceptance.md` | вторая ссылка на голос | повтор внутри листа |
| `docs/product/processes/stages/modeling.md` | пункт об акторе рядом и на расстоянии | пересказ листа персон |
| `docs/roadmap/stages.md` | своё оглавление | вверх |
| `docs/roadmap/metrics/metrics-system.md` | продукт, концепция, реестр решений без ID | вверх, без адреса |
| `docs/roadmap/metrics/digital-passport.md` | продукт, «роли и ключевые функции» | вверх; раздела о ключевых функциях в листе нет (`grep -n -i ключев docs/product/about/product.md` — пусто) |
| `docs/roadmap/content-management.md` | путь на дополнение разработки | вверх: план → процесс |
| `docs/roadmap/course-module-history.md` | «трек создаётся из `stages.md`» | вверх к листу, который сам ведёт сюда |

Добавлено шесть: персоны, основатель и голос — строками `docs/index.md`; правила проекта — developer; UI-модуль проекта — общий блок; пути слоя UI — reviewer и test-designer.

## 4. Кандидаты платформе

1. **У architect нет листа навыка.** Developer, tech-lead, reviewer, data-keeper, security-auditor получают лист слоя (`layer-code.md`, `layer-review.md`, `layer-access.md`); architect — «вход пакета → оглавление → лист» (`node_modules/dmg-core/docs/product/people/architect.md:37`).
2. **Основа называет лист без ссылки.** «Навык тестирования слоя» (`node_modules/dmg-core/docs/product/people/test-designer.md:34`) и «правила слоя — пакета» (`node_modules/dmg-core/docs/product/people/reviewer.md:32`); путь есть только через три перехода (`layer-code.md:30`, `:34`). Школа держит пути сама — `docs/product/people/test-designer.md:9`, `docs/product/people/reviewer.md:8`.
3. **«Где искать» ядра без двух общих строк:** «что правило запрещает и чем проверяется» (слой UI свою добавляет — `node_modules/dmg-ui/docs/product/people/common.md:19`) и «как и чем тестировать, что не повторять в тесте». Вторую и «какой командой проверить» школа держит у себя — `docs/product/people/common.md:23`, `:24`.
4. **«Стек — с датой и причиной»** (`node_modules/dmg-core/docs/product/people/architect.md:58`) ведёт к журналу в листе стека — тому, что владелец продукта попросил убрать (`work/works/2026-12-14-docs-order/input.md:11`). Предложение: «с причиной»; дата — git и сведения о выпуске.
5. **Шапка листа не описана форматом.** «Назначение» и «Когда брать» стоят в листах пакета по обычаю; в `node_modules/dmg-core/docs/reference/docs-format.md` слова «Назначение» нет, кроме его собственной шапки (`grep -n Назначени …/docs-format.md` — строка 10), проверки нет. У школы без шапки нашлось семь листов планов и тринадцать файлов персон.
6. **Подпись «Знаний проекта» — «ситуация, а не тема»** — правило есть (`node_modules/dmg-core/docs/product/extending.md:22`), проверка подписей смотрит только вход и оглавления (`node_modules/dmg-core/docs/reference/docs-format.md:36`).
7. Уже в R-39, подтверждено этой сверкой: форма персоны и описания продукта (строка 5), voice (строка 6), «места — поиском по понятию» (строка 8), панель живого прогона (`work/works/2026-12-14-docs-order/map.md`).

## 5. Строка о выборе набранным текстом (дополнение координатора)

`docs/product/about/ux.md:19` поправлена по коду пакета:

- одиночный выбор — номер или подпись кнопки целиком, подпись важнее номера: `node_modules/dmg-ui/packages/chat-ui/src/wizard/wizard-answer.ts:73`;
- набор делится по пробелу, запятой и точке с запятой, поэтому подпись из нескольких слов набирается только номером: `node_modules/dmg-ui/packages/chat-ui/src/wizard/wizard-answer.ts:8`, `:56`;
- набранный набор заменяет прежний целиком: `node_modules/dmg-ui/packages/chat-ui/src/wizard/wizard-answer.ts:64` (ядро формы — `node_modules/dmg-ui/packages/core/src/form/input-form.ts:216`); отказ при набранном пределе — только у нажатия: `node_modules/dmg-ui/packages/core/src/form/input-form.ts:272`.

Фразы «предел снимается снятием выбранного» у школы не было (`git grep -n -i 'снятием\|набранн' -- docs platform` — одна строка, эта). «Сверх предела набор принимается с замечанием схемы» в строку не вносил: это видно на экране замечанием у поля, строка и так уйдёт ссылкой на гайд формы.

## 6. Не сделано и почему

- **«Ценности — на страже» у product** — пересказ листа ценностей не снят: раздел написан работой `values-voice`, она ждёт просмотра Нурболата (`work/index.md`, «В работе»).
- **`AGENTS.md`** — повторы с дополнениями (правило о классах, «Где искать») не трогал: запрет брифа.
- **`docs/roadmap/deferred-features.md`, `my-profile.md`, `tasks-system.md`, `schools-system.md`** — шапки и разделы о сделанном («реализовано треком…», «сделано») не удалял: брифом не названо, а удаляется только названное. Оглавление планов говорит «сделанное — в `docs/` и архиве работ» (`docs/roadmap/index.md:3`) — листы с ним спорят.
- **Шапки персон** — содержание персон не трогается.
- **Строка «Кто берёт» четырёх навыков** (`docs/guides/architecture/index.md:18`, `ops/index.md:13`, `testing/index.md:15`, `content/index.md:11`) — не снял, сомнение ниже.

## 7. Сомнения

1. **«Кто берёт» у навыков** — обратный указатель «навык → специалисты», второе место того, что уже сказано «Знаниями проекта». Сейчас с дополнениями не расходится. Снять — четыре строки; оставил: не ссылка и может помогать тому, кто правит навык.
2. **«Связанные документы» в листах планов** (пять листов) повторяют ссылки из текста листа и карту инициатив `docs/roadmap/stages.md`. Оставил: читателю планов переход между концепциями нужен; владелец — product.
3. **`docs/roadmap/course-module-history.md`** — «отложено до окончания перехода на новую архитектуру»: переход закрыт (`docs/roadmap/deferred-features.md:5`). Актуальна ли заготовка и её условие — решает product.
4. **`docs/guides/architecture/layout.md`** — заголовок и назначение называют два вопроса (где лежит и что из приложения есть). Не резал: 29 строк, читатель один.
5. **`docs/guides/ops/commands.md`** — восемь разделов в одном листе; «Ветка работы» уйдёт подъёмом, остальное — команды.
6. **Очереди, нумерация и команды** названы в двух дополнениях подряд — `docs/product/manager.md:7`, `:9` и `docs/product/processes/development.md:19`: основа просит их в обоих местах.
7. **`docs/product/processes/stages/modeling.md:13`** и `docs/product/people/product.md:20` — одно правило («на страх персоны меняется способ показа») в двух дополнениях; владелец — лист ценностей, § 3.

## 8. Вопросы человеку

Новых нет. К просмотру специалистов Нурболатом — одно наблюдение из раздела 6: дополнение product повторяет лист ценностей; оставить проверочным списком у специалиста или держать только в листе ценностей — его решение по работе `values-voice`.

## 9. Проверки (мой прогон, 2026-12-14)

- `bun run docs:links` — 2118 файлов, нарушений нет (до правок — 2116: прибавились эта сдача и `specialists.md`);
- `bunx dmg-core docs --check` — нарушений нет, документов 170 (до правок — 170), предупреждений «вне дерева» нет;
- `bun run arch:check` — open-school: 0, project: 0;
- `flock /tmp/open-school-check.lock bun run check` — код выхода 0: `docs:check`, `docs:links`, `docs:gen:check` (расхождений нет, файлов 297), `lint`, `tslint`, `arch:check`, `gen:e2e` (5 тестов), `test` — 5834 теста в 574 файлах, 0 красных, 464 снимка.

Чужого красного нет. Коммит не делался; в рабочем дереве — 29 правленых файлов и три новых (бриф, эта сдача, `specialists.md`).
