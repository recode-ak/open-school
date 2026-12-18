# Ревью т31 — `lock:check` в `check` и гейте фазы

Проверка, отдельная комната (reviewer, Opus 5.5), 2026-12-18. Артефакт — `git diff 957c66a2c..HEAD` (`fb76c3d92`, `788aaa0eb`): `package.json`, `scripts/agent-gate.ts`, `docs/guides/ops/commands.md`, запись работы. Против чего — «Рамка» записи. Режим — новое поведение (гейт).

## Что проверено и чем

- **Паритет с выкаткой** (`scripts/deploy.sh:99` — `bun install --frozen-lockfile` в корне, без других флагов). Временная копия `git archive HEAD` в scratchpad, на каждый случай — свежая копия; `CI=true bun install --frozen-lockfile --dry-run` против `CI=true bun install --frozen-lockfile` (bun 1.4.4):

  | Случай | dry-run | выкатка | `bun install` без флага меняет `bun.lock` |
  |---|---|---|---|
  | lock свежий, без `node_modules` | 0, 6 мс | — | — |
  | A: корень, `valibot` `^1.5.0` → `^1.6.0` | 1 | 1 | — |
  | E: `backend/course`, `dmg-core#v0.25.1` → `#v0.25.0` | 1 | 1 | да |
  | D: маркер конфликта слияния в `bun.lock` | 1 (ParserError) | 1 | да |
  | B: `backend/course` + `"@o-scl/kernel": "workspace:*"` | 0 | 0 | да |
  | C: `backend/course` без `valibot` | 0 | 0 | да |
  | F: `backend/course`, `valibot` `^1.0.0` → `^1.1.0` | 0 | 0 | да |

  Паритет — во всех семи случаях. В A, C, E, B, D `bun.lock` после dry-run не изменился, `node_modules` не создан.
- **Сеть.** Пустой кэш (`BUN_INSTALL_CACHE_DIR`), реестр `http://127.0.0.1:9/`, `GIT_SSH_COMMAND=false`: свежий lock — 0 за 16 мс (сети не трогает); A — 1, «ConnectionRefused … valibot@^1.6.0 failed to resolve»; C — 0. Ложного красного без сети на свежем lock нет.
- **Рабочая копия не меняется.** `bun run lock:check` в этой копии: код 0; `sha1sum bun.lock` до и после одинаковый; `find . -newer <метка> -not -path './.git/*'` — 0 файлов; `git status` чист.
- **Красный шаг виден.** `CI=true bun run lock:check` в копии A: код 1, в выводе «lockfile had changes, but lockfile is frozen» и «valibot changed from ^1.5.0 to ^1.6.0» — stderr не заглушён, `> /dev/null` убирает только список пакетов.
- **Гейт фазы.** `flock /tmp/open-school-check.lock bun run scripts/agent-gate.ts`: зелёный, 61,0 с; `lock:check` — 0,1 с, путь к времени — `test` (61,0 с). Шаг гейт получил сам: `CheckSteps` (`scripts/agent-gate.ts:102`) разбирает имя `lock:check` (`/^[\w:.-]+$/`), перенаправление внутри скрипта разбору не мешает. Тест `scripts/agent-gate.test.ts:147` («корневой check … кончается тестами») — по-прежнему верен.
- **Документы.** `docs/guides/ops/commands.md`: строка команды, «девять шагов» (сверено с `package.json:48` — девять имён), абзац «Снимок для ревью»; комментарий `scripts/agent-gate.ts:6`. Поиск других описаний состава `check`: `git grep -n "arch:check" -- docs README.md AGENTS.md` и `git grep -n "gen:e2e test"`.
- **Правила.** Кода TS не добавлено (только скрипт `package.json` и комментарий) — правила классов и `*.types.ts` (`docs/guides/architecture/rules.md`) не задеты; «Новая проверка проекта» (там же, § «Новая проверка проекта») — про проверки кода (`arch:check`, линтер), к шагу гейта не относится.
- **Граница рамки.** Зависимости не менялись (`git diff 957c66a2c..HEAD -- package.json` — только `scripts`), код продукта не тронут.

## Находки

1. **Заметка — документ шире поведения.** `docs/guides/ops/commands.md:14` — «`bun.lock` сходится с `package.json`»; `docs/guides/ops/commands.md:63` — «`bun install` в снимке изменил `bun.lock` — … выкатка … упадёт; гейт ловит это раньше шагом `lock:check`». Случаи B, C, F выше: `bun install` lock меняет, а выкатка и `lock:check` зелёные. Шаг ловит ровно то, что не примет выкатка (это и требует рамка), но не всякий отставший lock; читатель решит, что снимок для ревью больше не нужен как сигнал. Сценарий: убрали или добавили зависимость в workspace-пакете без `bun install` — гейт зелёный, `bun.lock` молча отстаёт до первого `bun install` в чужой работе (шумный дифф lock). Предложение: строка 14 — «`bun.lock` примет выкатка (`--frozen-lockfile --dry-run`)…», абзац 63 — «если выкатка его не примет — гейт ловит раньше шагом `lock:check`; удалённую зависимость или новую связь workspace-пакетов `lock:check` не видит». Вне рамки — строгая сверка текста lock (`--lockfile-only` во временной копии и сравнение) — не кандидат: выкатке не мешает. → менеджеру.
2. **Заметка — описание `check` в README отстало.** `README.md:241` перечисляет шаги `check` (`docs:check, docs:links, docs:gen:check, lint, tslint, arch:check, gen:e2e, test`) — без `lock:check`. Файла нет в границе рамки («скрипты гейта, `package.json`, `docs/guides/ops/commands.md`») — вне границ: добавить одно имя здесь же или оставить — решение менеджера/координатора. → менеджеру.
3. **Заметка — доказательства в брифе.** `work.md:15`: «`check` — восемь шагов» и «предпроверка свежей копии смотрит только наличие `node_modules`, `.dmg/graph.json`, `data/fixtures/`» — без `файл:строка` (есть: `package.json:47` до правки — в `957c66a2c`, `scripts/agent-gate.ts:114`); дополнение ревьюера школы, «Доказательства на месте». Утверждения верны (сверено). → менеджеру.
4. **Вопрос — версия bun на сервере.** Паритет замерен на bun 1.4.4 локально; выкатка идёт тем bun, что стоит на сервере. При разных версиях разбор `bun.lock` и правило `--frozen-lockfile` могут разойтись — тогда `lock:check` зелёный, а выкатка красная (или наоборот). Совпадает ли версия — в записи не сказано; закреплять проверкой не предлагаю (D-DEBT-58), достаточно строки в итоге, если версия известна. → менеджеру.

Блокирующих и важных нет. Повторяющихся замечаний (кандидат в машинную проверку) нет.

**ревьюер:** замечание — рамка выполнена: `lock:check` (`bun install --frozen-lockfile --dry-run > /dev/null`) краснеет в гейте работы и гейте фазы ровно там, где краснеет выкатка (7 случаев, паритет), `bun.lock` и `node_modules` рабочей копии не меняет, гейт +0,1 с; формулировка `commands.md:14` и `:63` шире поведения (случаи B, C, F), `README.md:241` без `lock:check`, в брифе нет `файл:строка` у двух утверждений → менеджеру
