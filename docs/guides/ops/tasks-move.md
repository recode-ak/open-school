# Выкатка: задачи школы в polis

**Назначение:** порядок выпуска, с которым открытые задачи школы («📋 На мне») хранит polis, — перенос, сверка, запуск, возврат на `v0.38.0` (уборка — D-DEBT-73). Читается на сервере, при работе с записями живых людей. Переносят один раз, пока бот стоит, до запуска новой версии: без отметки о переносе она не стартует. Перенос тихий — о задачах, которые у людей уже есть, им не пишут. Задачу в polis можно закрыть, но не удалить: след в истории останется.

Всё — на сервере, из `/srv/open-school`, в `tmux`; пропала сессия — блок ниже ввести заново. `on_copy` и `on_live` выбирают, с чем работают `move`, `back` и `history_ok`; не выбрано — все откажут. Шаг не вышел — дальше не идти. **[да]** — шаг ждёт «да» Нурболата.

```bash
NEW=X.Y.Z     # номер выпуска
LIVE=/srv/open-school; POLIS=/srv/open-polis; CODE="$HOME/tasks-move"; PBUN="$POLIS/.tools/node_modules/.bin/bun"
export NO_PROXY=127.0.0.1
on_copy() { DATA="${COPY:?}/school"; PDATA="$COPY/polis"; URL=http://127.0.0.1:4630; PLAN="$COPY/tasks-move.json"; }
on_live() { DATA="$LIVE/data"; PDATA="$POLIS/data"; URL=http://127.0.0.1:4530; PLAN="$HOME/tasks-move.json"; }
tool() { (cd "${CODE:?}" && DB_DIR="${DATA:?}" bun --env-file="$LIVE/.env.production" scripts/tasks-move.ts "$@" --polis "${URL:?}" --school f6ff5b1f-72d7-4608-9a11-d8f4930b4f64); echo "code=$?"; }
move() { tool "$@" --file "${PLAN:?}"; }
back() { tool back "$@"; }
# Читается ли история каждого объекта polis — та же проверка, что в его выкатке. Только читает.
history_ok() { (cd "${POLIS:?}" && D="${PDATA:?}" "$PBUN" --no-env-file -e '
import { EventFile } from "./backend/app/src/index.ts";
import { checkRecords } from "./backend/history/src/index.ts";
import { PolisJsonRepo } from "./backend/polis/src/index.ts";
import { ProjectJsonRepo, TaskJsonRepo } from "./backend/projects/src/index.ts";
const at = (name) => `${process.env.D}/${name}`;
const repos = [new PolisJsonRepo(at("polis.polis.json")), new ProjectJsonRepo(at("projects.project.json")), new TaskJsonRepo(at("projects.task.json"))];
const all = (await Promise.all(repos.map((repo) => repo.findAll()))).flat();
await checkRecords(new EventFile(at("events.json")), all.map(({ uuid }) => uuid));
console.log("история читается, объектов", all.length);' < /dev/null); echo "code=$?"; }
```

## Бот работает

**1. Код. [да]** — на отправку выпуска и выкатку. [Проверенная копия](./verified-copy.md#проверенная-копия), затем код выпуска отдельно от рабочей копии:

```bash
git fetch origin --tags --prune && { [ -e "${CODE:?}" ] || git worktree add --detach "$CODE" "refs/tags/v${NEW:?}"; } && (cd "$CODE" && git checkout --detach "refs/tags/v${NEW:?}" && bun install --frozen-lockfile); echo "code=$?"
grep -E '^(POLIS_URL|USERS_URL)=' .env.production; grep '"version"' "${POLIS:?}/package.json"; cat "$POLIS/.tools/deployed"; git -C "$POLIS" rev-parse HEAD
bash scripts/deploy.sh "${NEW:?}" --dry-run
```

**Увидеть:** `code=0`; адреса `4530` и `4519`; polis — `0.21.0` или новее, оба хеша одинаковы; гейты пройдены.

**2. Шина.** Новая версия без `FEED_URL` не стартует, прежняя эту строку не читает — вписать можно при работающем боте. **[да]** — на правку `.env.production`.

```bash
grep '^FEED_URL=' .env.production "$POLIS/.env"
curl -s -o /dev/null -w 'шина: %{http_code}\n' http://127.0.0.1:4520/health
```

**Увидеть:** в обоих файлах `FEED_URL=http://127.0.0.1:4520`, шина — `200`. У школы строки нет — дописать в `.env.production`. Нет у polis — события не уходят никому: это включает его гайд `deploy-events.md`, без него выкатки нет.

**3. Репетиция на свежей копии. [да]** — на копию живых данных. Каждый раз перед живым переносом: задачи меняются каждый час. Живое только читается: пробный polis — отдельный процесс над копией, на своём порту, событий никому не шлёт.

```bash
bash scripts/backup.sh before-tasks-move; (cd "${POLIS:?}" && bash scripts/backup.sh manual)
```

Пути обоих снимков — из вывода:

```bash
SNAP=data/backup/<снимок>; PSNAP="$POLIS/db-backups/<снимок>"
COPY="$(mktemp -d)"; echo "копия: $COPY"
mkdir "$COPY/school" && rsync -a "${SNAP:?}"/ "$COPY/school"/ && cp -a "${PSNAP:?}/data" "$COPY/polis"; echo "code=$?"
probe() { (cd "${POLIS:?}" && exec env -i PATH="$PATH" HOME="$HOME" APP_MODE=development APP_DATA_DIR="${COPY:?}/polis" APP_PORT=4630 USERS_URL=http://127.0.0.1:4519 "$PBUN" --no-env-file runners/service/src/main.ts) >> "$COPY/polis.log" 2>&1 < /dev/null & PROBE=$!; sleep 5; tail -n 5 "$COPY/polis.log"; }
on_copy; probe
move plan
time move write --write
move write --write
history_ok
move check --write
back --write
kill "${PROBE:?}"; wait "$PROBE"
```

**Увидеть:**

- `plan` — помех нет, «Файл: …», `code=0`. На копии от 2026-12-29 задач 19 у 15 человек: `stream.studyStalled` 11, `stream.studentIdle` 3, `peer-review.mentorReview` 2, `peer-review.subjectReviews` 2, `questionnaire.complete` 1; числа сдвинутся, люди учатся.
- **Главное в `plan`** — «новые» и «больше не ждут»: чем сверка разошлась с прежним файлом. На копии оба 0. Единицы объясняются тем, что прежняя сверка ходит раз в сутки; каждую назвать Нурболату. Десятки или целый вид — разобрать, выкатки нет. «Ждут с другого мига» — разница до суток.
- первый `write` — «открыто» по видам, как в `plan`, «закрыто» — 0; время — секунды. Второй — «расхождений с файлом: 0».
- «история читается»; `check` — «расхождений 0», **«Первая сверка бота изменит задач: 0»**: столько новых сообщений о старых делах получили бы люди; «Перенос закончен».
- `back` — «открыто» в прежнем файле столько же, сколько было в polis, «Задач школы в polis не осталось».
- **Нет** — бот работает, живое прежнее: выкатки нет, разбирать на копии. Сошлось или нет — остановить пробный polis и удалить каталог из строки «копия:»: в нём данные людей.

## Бот стоит

**4. Остановка и снимки.** Не начинать за 20 минут до планового снимка (каждые 4 часа от 00:00 UTC) и перед самыми 9:00: утренние сообщения лучше отдать одной версии. **[да]** — на остановку, запись в polis, запуск, а если не выйдет — на возврат. До вопроса показать числа репетиции.

```bash
on_live
pm2 stop o-school-bot; pm2 status
bash scripts/backup.sh --name=before-tasks; echo "code=$?"
(cd "${POLIS:?}" && bash scripts/backup.sh manual); echo "code=$?"
pm2 pid open-polis; move plan
```

**Увидеть:** `o-school-bot` — `stopped`; снимок школы — `0`; снимок polis — `0` или `10` («данные те же», годится прошлый); номер процесса polis записать; числа — как в репетиции, помех нет. «Файл уже есть» — остался от прошлой попытки: удалить `~/tasks-move.json` и повторить `plan`.

**5. Запись. [да]** — если числа разошлись с показанными. Процесс polis до конца шага не перезапускать и не выкатывать.

```bash
pm2 pid o-school-bot; pm2 pid open-polis
move write --write
pm2 pid open-polis; history_ok
```

**До ответа «да» увидеть:** у `o-school-bot` номера процесса нет (пусто или `0`), у polis — тот, что записан. **После:** двенадцать строк «открыто …, закрыто 0», `code=0`; номер процесса polis прежний; «история читается».

- **Оборвался скрипт или сеть, номер процесса прежний** — та же команда тем же файлом, сколько угодно раз: записанное второй раз не откроется.
- **«polis молчит или сломался, записано ли — неизвестно» или номер процесса другой** — сначала `history_ok`. «История читается» — повторить `write` тем же файлом. «Объект …: ни одной записи» — дальше не идти, сказать Нурболату: polis такие данные при следующей выкатке не примет, руками не чинить.
- **«polis отказал» или «polis не взял»** — запись остановлена на названном виде, повтор даст то же. `POLIS_CLOSED` — полис потока уже закрыт, а задача в нём ждёт. Сказать Нурболату — «Назад», «До запуска».
- **«Прежний файл задач изменился после plan»** — бот работал. Остановить, удалить `~/tasks-move.json`, начать с `plan`.

**6. Сверка и отметка.**

```bash
move check --write
```

**До ответа «да» увидеть:** «расхождений 0», «Первая сверка бота изменит задач: 0», «„Уже напоминали“ перенести: …» (на копии 2). **После:** «Перенос закончен: новая версия запустится», появился `data/task/moved-to-polis.json`: по нему стартует новая версия и не пускает назад `deploy.sh`. Руками его не создавать. Первая сверка изменила бы больше нуля — эти люди получат новые сообщения: ответить «нет» и назвать задачи Нурболату.

**7. Запуск** — `bash scripts/deploy.sh "${NEW:?}"`. `pm2 start` руками нельзя: поднялась бы прежняя версия и писала бы в свой файл. Сорвалось — та же команда ещё раз. **Увидеть:** «✅ Деплой»; `pm2 status` — `online`, перезапусков не прибавляется. «Каталог данных не готов: перенос задач не закончен» — пропущен шаг 6.

**8. Проверить глазами.** «📋 На мне» у ментора и у студента с задачей — те же задачи, что до выкатки. Затем журнал — сразу и через час:

```bash
pm2 logs o-school-bot --lines 1000 --nostream | grep -E '\[(polis|projects|task|feed)[].]|polis отказал'
grep -c '"remindedAt"' data/task/marks.json; ls data/feed
```

**Увидеть:** ошибок нет; `data/feed/polis.json` есть — бот читает шину. Одна строка `warn` «Приложение open-school ещё не подключалось» — так и должно быть. Новых сообщений о старых делах нет ни в первый час, ни в 9:00; о настоящих новых — приходят. Удалить `~/tasks-move.json` — в нём имена студентов. `$CODE` держать, пока возможен откат, затем `git worktree remove "$CODE"`.

## Назад

Откат на `v0.38.0` возможен в любой день, но только через `back`: он переписывает прежний `data/task/tasks.json` по тому, что открыто в polis сейчас, снимает отметку и тихо закрывает задачи школы в polis — иначе они держали бы полисы потоков. Без него `deploy.sh` откажет. polis молчит — откат ждёт его. Ниже `v0.38.0` — запрещено ([release-check.md](../testing/release-check.md#откат-прежних-выпусков)).

**До запуска новой версии** (после шага 5 или 6) — `back --write`, затем `pm2 start o-school-bot`. После шага 5 прежний файл не меняется, после шага 6 `back` переписывает его теми же открытыми задачами.

**После запуска. [да]** — отдельно на откат:

```bash
on_live
pm2 stop o-school-bot; pm2 status
bash scripts/backup.sh --name=before-tasks-back; echo "code=$?"
back
back --write
history_ok
bash scripts/deploy.sh 0.38.0 --rollback
```

**Увидеть:** «Прежний файл: записей …, открыто …» — открытых столько, сколько назвал `back` без записи; «Задач школы в polis не осталось»; `code=0`. Оборвалось — та же команда. Снимок школы не восстанавливать: в нём нет того, что люди сделали после него. Для людей задачи и дни те же, новых сообщений нет. **Потеряется** чем кончились задачи, закрытые после переноса (в прежнем файле — «отменена», людям не видно), и пауза между сводками из-за них: в ближайшие 3 дня возможна одна сводка раньше срока. Окна отзывов, открытые на 3 дня, такими и останутся. `jobs/last-runs.json` править не нужно: файл задач уже сверен с polis, и прежней сверке менять нечего.

**Снова вперёд** — с шага 3: `~/tasks-move.json` удалить, `plan` считает заново.
