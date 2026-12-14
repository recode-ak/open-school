# Ревью 1 — шаг 3, первая часть (2026-12-14)

Специалист — reviewer, отдельная комната, не автор. Проверено: `git diff` рабочего дерева против `c23a78de6` (27 файлов), заказ — [input.md](../input.md), рамка — [work.md](../work.md). Слой — документация; кода работа не трогает.

**Вердикт: принято с замечаниями** — принять после правок В1–В4. Блокирующего нет. Утверждения раздела «Роли» с кодом сходятся, `tech-stack.md` на вопрос «какой стек и зачем» отвечает, проверки зелёные; важное — потеря знания при чистке `release-check.md`, `README.md` с прежними ролями и два места в `product.md`.

## Важные

**В1. `docs/guides/testing/release-check.md` — вместе с блоками релизов `0.20.0`–`0.27.0` ушло знание, которого больше нигде нет, и архив работ теперь ссылается в пустой раздел.** Причина: нет правила (лист не говорит, куда уходит блок «Порядка» после выкатки, — поэтому блоки копились и поэтому чистка их удалила целиком).

Удалённые блоки — `git show c23a78de6:docs/guides/testing/release-check.md`, строки 31–45. Что было только там:

- Ловушка живого скрипта рассылки (блок `0.21.0`): «скрипт останавливается на 5 `chat not found` подряд и предлагает `--from` с начала той же серии — повтор встаёт там же; если скрипт понадобится снова — сначала считать `chat not found` постоянным отказом, как 403». Код по-прежнему такой: постоянный отказ — только 403 (`runners/moved-bot/src/telegram-moved-sender.ts:38`), прочие отказы идут в счёт остановки (`runners/moved-bot/src/moved-broadcast.ts:50`). В шапке `runners/moved-bot/scripts/broadcast.ts` и в `runners/moved-bot/README.md` этого нет (`grep -rn "chat not found" --include=*.md .` — только `CHANGELOG.md` о dev-персонах).
- Сбой выпуска (блок `0.27.0`): первый запуск `release.sh` упал на `check` при зелёном `test` под нагрузкой соседних сессий, причина не установлена. В очереди, долге и архиве не записано (`grep -rn "release.sh" work/archive/2026-12-14-*/ work/queue.md work/index.md work/observations.md docs/roadmap/debt/` — пусто).
- Непроверенное (блок `0.23.0`): «живой путь на проде не проверен» — анкет «в работе» на проде не было. Сам лист требует обратного: «Непроверенный пункт „Порядка“ остаётся здесь до проверки» (`docs/guides/testing/release-check.md:5`).
- Итог записи признака на проде (блок `0.22.0`: защищённый снимок `data/backup/2026-12-12T133013Z-before-d-debt-39`, копия лога операций `data/backup-adhoc/2026-12-12T133047Z-d-debt-39`, `requestId`) и итог рассылки (блок `0.21.0`: 438 адресатов, доставлено 326, 403 — 71, `chat not found` — 41). Архив на это ссылается как на место итога: `work/archive/2026-12-12-d-debt-39/work.md:39` («итог — `docs/guides/testing/release-check.md`»), `work/archive/2026-12-12-open-school-rename/work.md:50` («подробности — `release-check.md`, „Порядок“»). Ссылка по пути жива (`docs:links` зелёный), по содержанию — пуста.

Проверка на проде из блока `0.24.0` (служебная строка при первом исключении) не потеряна: `work/archive/2026-12-12-platform-upgrade/summary.md:68`.

Предлагаю: (1) ловушку рассылки — в `runners/moved-bot/README.md` рядом со строкой о `broadcast.ts` (лист, не код); (2) сбой `release.sh` — строкой в `work/queue.md` или наблюдением; (3) непроверенный путь `0.23.0` — вернуть в «Порядок» одной строкой или записать в `work/index.md`; (4) в `work/archive/index.md` рядом с абзацем о старом процессе — строка «итоги выкаток `0.20.0`–`0.27.0` — `git show c23a78de6:docs/guides/testing/release-check.md`», тогда ссылки архива ведут к содержанию; (5) в `release-check.md:5` дописать правило: блок «Порядка» после выкатки уходит в итог работы-владельца, непроверенное остаётся строкой.

**В2. `README.md:45` — раздел «Роли пользователей» (таблица до строки 54) спорит с новым разделом «Роли» и с кодом; лист рядом должен был измениться и не изменился.** Причина: не на пути (README не назван в перечне шага).

- «**MENTOR** — наставник, создающий курсы и управляющий потоками; создание и управление модулями…» (`README.md:53`). По коду роль записи `MENTOR` прав не даёт: создаёт поток ментор школы по списку сборки (`platform/domain/src/stream/stream/stream.policy.ts:27`, `platform/domain/src/user/user/user.ar.ts:142`), чтение роли вне модуля `user` запрещено D-OS-12 (`docs/guides/architecture/rules.md:37`); UC модуля `course` контент только читают (`docs/product/about/product.md:22`).
- «Платформа поддерживает иерархию ролей» (`README.md:47`) — в `product.md` три источника прав, иерархии нет. Нет `AUTHOR`, ролей школы, ментора потока.
- «**ADMIN** — полный доступ: … заявками» (`README.md:54`) — по заявкам в поток решает только ментор потока (`platform/domain/src/stream/student/student.policy.ts:78`).

Предлагаю: таблицу заменить двумя строками и ссылкой на `docs/product/about/product.md`, «Роли» (один источник — без второй копии); `README.md:107` (`"roles": ["ADMIN", "MENTOR"]` в примере записи) — оставить `ADMIN`, если пример не про старые данные.

**В3. `docs/product/about/product.md:31` («Участие», до строки 34) и `:38` — два определения «участия» в одном листе спорят.** Причина: не применено (соседний абзац не сведён с новым разделом).

- Новый раздел: «Участие — факт в данных модуля, а не роль», и права из него следуют: ментор потока «управляет им и решает по заявкам» (`product.md:34`; код — `stream.policy.ts:96`, `:105`).
- Абзац ниже: «Участие — факты (🎓 студент, 🧭 ментор, ✍️ автор…), а не права доступа» (`product.md:38`). Читатель получает «участие даёт права» и «участие — не права» через три строки.
- Видов участия в абзаце три, в разделе два: автора модуля в «Участии» нет, хотя это тот же факт в данных (`platform/domain/src/course/module/module.ar.ts:75`), он даёт права (`platform/domain/src/course/module/module.policy.ts:61`, `:70`) и показан в профиле (`frontend/profile/chat/src/shared/participation-text.ts:32`). Сейчас он упомянут вскользь в строке роли `AUTHOR` (`product.md:22`).

Предлагаю: в «Участие» третьим пунктом — «Автор модуля — видит свой неопубликованный модуль и тело его шагов», из строки `AUTHOR` убрать; в абзаце «Профиль и участие» вместо «а не права доступа» — про показ: «в профиле участие показано фактами: у каждого вида своё окно».

**В4. `docs/product/about/product.md:24` — нерешённое выдано за решённое: «`GUEST`, `SUBSCRIBER` и `MENTOR`: прав они не дают и уходят чисткой (D-DEBT-48, D-DEBT-20)».** Причина: не применено.

Для `MENTOR` долг говорит иначе: «кандидат… снимать ли её — решение Нурболата при погашении» (`docs/roadmap/debt/product.md:130`, критерий — «судьба роли записи `MENTOR` решена», `:133`). В заказе про `MENTOR` — вопрос, а не указание («есть ли роль mentor? Он используется?», `input.md`). Предлагаю: «`GUEST` и `SUBSCRIBER` уходят чисткой (D-DEBT-48, D-DEBT-20); `MENTOR` прав не даёт (D-OS-12), снимать ли — решается там же».

## Замечания

**З1. `docs/product/about/product.md:36` — «Человек без ролей и участия».** В записи роль есть всегда: новый — `GUEST` (`platform/domain/src/user/user/user.ar.ts:97`), снятая последняя роль возвращает `GUEST` (`user.ar.ts:193`). Строкой выше лист сам называет `GUEST`. Предлагаю: «Человек без прав по роли и без участия (в записи — `GUEST`)».

**З2. `docs/product/about/product.md:21`, `:29` — права названы неполно.** По группе студентов решает организатор школы **или администратор** (`platform/domain/src/stream/group-participant/group-participant.policy.ts:41` и `:42`); организатор решает ещё и по выпускникам — пересмотр (`platform/domain/src/stream/student/uc/keep-alumni.uc.ts:22`, `dismiss-alumni.uc.ts:24`; `platform/domain/docs/school.md:70`). «Точные права — Policy» это покрывает, но раз организатор расписан, администратор в той же строке читается как «не решает». Предлагаю: в `ADMIN` добавить «решает по группе студентов наравне с организатором», у организатора — «и по выпускникам».

**З3. `docs/product/about/product.md:42` и перечень с `:44` — «Модули» рядом с правкой устарели** (до этой работы, но в правленом листе): «пока есть лист `course.md`» — концепций пять (`ls platform/domain/docs`: `course`, `questionnaire`, `school`, `stream`, `task`); в перечне модулей нет `task` (`platform/domain/src/open-school.app.ts:27`). Предлагаю поправить заодно или записать в задачу «у листа одна ответственность».

**З4. `docs/product/about/tech-stack.md:5` — перечень workspaces неполон:** нет `frontend/app` (`package.json:57`). Перенесено из прежней версии.

**З5. `docs/product/about/tech-stack.md` — на «какой стек» отвечает не до конца:** нет хранилища (данные — JSON-файлы каталога `DB_DIR`, репозитории `backend/*/src/infra/*.json-repo.ts`, например `backend/stream/src/infra/stream.json-repo.ts:17`) и того, чем процесс живёт на проде (pm2 — `package.json:49`; вебхук — `Bun.serve`, `runners/bot/src/main.ts:260`). Вопрос «а где база?» лист оставляет без ответа. Из прежней версии без замены ушли две отсылки: вход тестов `dmg-core/testing` и «правила `UI`, `CH`, `TG`» — путь к тестам и правилам даёт `AGENTS.md`, «Где искать» (строки «как и чем тестировать» и «как сделать артефакт вида»), каталог правил слоя UI — `node_modules/dmg-ui/docs/product/people/common.md`, «Дополнительно к „Где искать“»; потерей не считаю. Раздел «Агентная инфраструктура» снят по сомнению заказчика — гейт назван в `AGENTS.md`, «Среда».

**З6. Остатки истории, найденные по признаку** (поиск по `docs/product`, `docs/guides`, `platform/domain/docs`, `platform/ui/docs`, `AGENTS.md`, `llms.txt`, `README.md`, `docs/index.md`):

- `docs/guides/architecture/ui-module.md:3` — «(треки `dmg-ui-school`, `school-stories-form`)» в той же строке, из которой снят хвост о переходе; `:9` — «прежние сценарии и тексты — источник сценариев, а не структуры» (правило времён переноса).
- `docs/guides/architecture/ui.md:3` — «эталон — один контроллер бота» (и спорит со строкой `:5`: эталон — UI-модуль `school`); `:36` — «Ручные `ui-spec.md` у контроллеров отставали от кода и сняты (D-80)».
- `docs/product/about/vision.md:3` — «после перехода на DMG»; `:47` — «`ui-spec.md` удалены».
- `docs/guides/ops/commands.md:90` — «шага в процессе нового формата пока нет».
- `docs/product/about/ux.md:96` — таблица «Где | Было | Стало»: колонка «Было» — прежние тексты и поведение («на 5-й день — „давно не занимаешься“»); подпись о треке снята, сама история осталась. Если это образец «не так / так» — так и назвать колонки; иначе — в правку `ux.md` (задача уже есть). `:73` — «с `0.38.0`».
- `docs/guides/architecture/naming.md:15` — «до 0.8.0 — `app`; старый ключ — ошибка»: живое здесь только «ключ `app` — ошибка (D-106 пакета)».
- `platform/ui/docs/profile.md:33` — «сняты до выкатки».
- `docs/guides/ops/backup.md:44`, `:48` — «С трека `questionnaire-redesign` (2026-12-07)», «решение Р-8 трека»: вопрос об удалении `data/bot/` в `work.md` записан, а формулировку можно снять сейчас, не решая про файлы («код их не читает; удаление — после `backup:adhoc`, с подтверждения Нурболата»).

Не находки (проверено): замеры гейта с датами (`docs/guides/ops/commands.md:47` и `:48`), имена каталогов бэкапа (`docs/guides/ops/backup.md:17`), старый бот как живой долг D-DEBT-38 (`docs/guides/ops/release.md:17`, `docs/guides/architecture/layout.md:17`, `README.md:143`), правило D-OS-14 с машинной проверкой (`docs/guides/architecture/rules.md:38`), «закрытые по простою раньше остаются закрытыми» — факт живых данных (`platform/domain/docs/questionnaire.md:45`).

**З7. `work/observations.md:28`, `:29`, `:30`, `:31` — пометка «подана заявкой agora R-39» спорит с условием выхода в той же строке** («на 2–3 работах — заявка с выводами», «Выход — после 2–3 работ с текстами: заявка `dmg-ui`», «Выход обязателен на третьей такой работе: … заявка `dmg-core`»). Заявка уже подана — счёт до заявки больше не правило. В строке `:30` адресат voice — `dmg-ui`, в R-39 (`/home/nur/dev/agora/requests/R-39-open-school-docs-boundary.md:112`) voice предложен в `dmg-core`. Предлагаю: условие выхода заменить на «по ответу R-39: принято — удалить строку после подъёма; отклонено — вопрос человеку», адресата в `:30` свести с заявкой.

**З8. `docs/product/about/product.md:29` — «получает уведомления школы».** По коду организаторы — адресаты уведомлений и дел о группе студентов и выпускниках (`backend/stream/src/group-participant/er/open-join-request-tasks.er.ts:41`, `runners/assembly/src/school/school-roster.ts:32`); «уведомления школы» шире. Мелочь: «получает уведомления и дела о группе».

## Проверки (мой прогон, 2026-12-14)

- `bun run docs:links` — 2121 файл, нарушений нет (в журнале `work.md` — 2120: за время ревью в каталоге работы появился неотслеживаемый `map.md` — `git status --short`; он в это ревью не входил); с файлом этого ревью — 2122, нарушений нет.
- `bunx dmg-core docs --check` — 175 документов, нарушений нет.
- `bun run arch:check` — нарушений 0 (open-school и project).

## Проверено и верно

- **`product.md`, «Роли»:** роли записи выдаёт и снимает администратор (`platform/domain/src/user/user/user.policy.ts:22`; UC `add-role-to-user.uc.ts:21`, `remove-role-from-user.uc.ts:21`); `ADMIN` видит неопубликованное и управляет потоками (`module.policy.ts:60`, `stream.policy.ts:97`); `AUTHOR` видит тело шагов (`module.policy.ts:72`), автор модуля — без роли (`module.policy.ts:61`); роли школы в записи не хранятся (`user.ar.ts:75`), источник — `runners/assembly/src/school/school-roster.ts:25`; ментор школы создаёт потоки и видит тело шагов (`stream.policy.ts:27`, `module.policy.ts:71`); организатор решает по заявкам и участникам без основания, правит потоки (`group-participant.policy.ts:41`, `stream.policy.ts:114`); ментор потока — создатель потока (`backend/stream/src/stream/uc/create-stream.uc.ts:93`), управляет и решает по заявкам (`stream.policy.ts:96`, `:105`); `GUEST`, `SUBSCRIBER`, `MENTOR` ни одной Policy не читаются (девять файлов `*.policy.ts` в `platform/domain/src` прочитаны целиком). «Для кого» с разделом не спорит.
- **`tech-stack.md`:** зависимости сходятся с `package.json` корня и пакетов (grammy — `runners/bot/package.json:42`; `markdown-to-telegram` — `runners/bot/src/shared/markdown.ts:1`; `@valibot/to-json-schema` `^1.8.0` — `package.json:6`; `openai`, `cheerio`, `turndown` — `authoring/w3school/package.json`); D-61, D-OS-2, D-OS-7, D-119 существуют (`bunx dmg-core docs show <ID>`); плагины — `biome.json:347`. На строку подъёма в стеке никто больше не ссылается (`grep -rn "tech-stack"` по репо, `node_modules/dmg-*/docs`, agora `knowledge/`).
- **Удаления без потери:** `AGENTS.md` — «Где старое» перенесено в `work/archive/index.md:5`, коммиты и тег существуют (`git cat-file -t 6bb335f69`, `ac3beaf5e`; `git ls-tree --name-only cbd80c792^ conductor/archive/` — 196 записей); `platform/domain/docs/school.md` — id служебных тем код не читает (поиск `serviceTopic|служебн… тем` по `*.ts` — пусто); `platform/domain/docs/stream.md:110` — признак `reconstructed` жив (`platform/domain/src/stream/student/student.state.ts:69`), скрипта миграции в `scripts/` нет, имя скрипта — `CHANGELOG.md:464`; `platform/ui/docs/school.md` — моста нет: исходы хаба школы ведут на экраны `dmg-ui` (`frontend/school/logic/src/explore-school/school-hub.scode.ts:24` и четыре строки ниже), каталогов `legacy-ui`, `bridge` в `runners/bot/src` нет; `frontend.md:10` — все снятые из перечня классы есть во входе `frontend/app/src/index.ts` (28 экспортов, перечень уже отставал: `ModuleOutcomeWords`); `frontend.md:31` сходится с `runners/bot/src/ui/stale-buttons.ts:36`; `rules.md:41` — храповик пуст (`scripts/snapshot-literal-scanner.ts:52`); `commands.md:74` — шаг подъёма цел, `dmg-core sync` нигде больше не упомянут.
- **Связи:** «§ 4» `frontend.md` — ссылается только `docs/guides/architecture/ui-module.md:11`, раздел на месте; на «Среда нового формата» и «Где старое» живые листы и agora не ссылаются; «обкатка до заявки» в `docs/product/` не осталось — четыре места ведут на R-39, запрос существует и покрывает их (строки 2, 5, 6, 8 таблицы запроса).

## Не просмотрено

`docs/roadmap/`, `docs/decisions.md`, `docs/research/`, `CHANGELOG.md`, `work/archive/` — по условию не чистятся; читались только как источник сверки. `work/works/2026-12-14-docs-order/map.md` — появился в ходе ревью, не читался.
