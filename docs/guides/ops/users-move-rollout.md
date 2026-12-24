# Переезд людей в сервис: выкатка

**Назначение:** шаги выкатки выпуска, с которым людей школы принимает сервис `open-users`, — от копии до запуска. До первой команды — [users-move.md](./users-move.md): запреты, переменные (`move`, `people`, `aside`, `where`), «Где мы», помехи. Шаг сорвался до границы (шаг 11) — [«Возврат»](./users-move-back.md#возврат-до-запуска), после неё — [«Откат»](./users-move-back.md#откат).

## Бот работает

**1. «Да» № 1 и сервис.** Нужно «да» Нурболата на отправку в GitHub, выкатку установку сервиса людей и чтение живых записей предпросмотром — одним вопросом; выкатки polis и бота u7-dev — не в нём, их спрашивают они сами. Выпуск отправлен — [`scripts/release.sh`](./release.md#релиз). Сервис уже стоит — первую строку пропустить.
```bash
git clone git@github.com:recode-ak/open-users.git "${SERVICE:?}" && install -d -m 700 "$SERVICE/data"
(cd "${SERVICE:?}" && bash scripts/deploy.sh "${HASH:?}"); echo "code=$?"; ls "$SERVICE/data"
```
**Увидеть:** «Код на месте, людей нет», `code=0`, каталог пуст. **Отказ:** школа не тронута; причина — в [гайде сервиса](https://github.com/recode-ak/open-users/blob/main/docs/guides/deploy.md). Люди в каталоге есть — остановиться: это [второй переезд](./users-move-back.md#второй-переезд) или чужой приём.

**2. Копия, код, адрес, ворота.** Сначала [проверенная копия](./verified-copy.md#проверенная-копия) живых данных. Затем код обеих версий — отдельно от рабочей копии, и адрес сервиса: `v0.31.0` его не читает.
```bash
git fetch origin --tags --prune && git worktree add --detach "${CODE:?}" "refs/tags/v${NEW:?}" && (cd "$CODE" && bun install --frozen-lockfile); echo "code=$?"
git worktree add --detach "${PRIOR:?}" "refs/tags/v${OLD:?}" && (cd "$PRIOR" && bun install --frozen-lockfile); echo "code=$?"
grep -q '^USERS_URL=' .env.production || printf '\nUSERS_URL=%s\n' "$URL" >> .env.production; grep '^USERS_URL=' .env.production
bash <(git show "v${NEW:?}:scripts/deploy.sh") "$NEW" --dry-run
grep -rnE 'users/users\.json|pm2' ~/server-ops --include='*.sh' --include='*.env' --include='*.ts' < /dev/null
```
**Увидеть:** дважды `code=0`; `USERS_URL=http://127.0.0.1:4519`; «✅ Сухой прогон: гейты пройдены» (совет «настоящий ход» не выполнять); последняя команда — пусто или строки, которые остановленного бота не поднимут (`restart`, `reload`, `start`) и `users.json` не потребуют: прочесть каждую; нашлась такая — остановиться, это правка server-ops со своим «да». **Отказ:** бот работает, данные прежние. «already exists» — копия уже есть: `git -C "$CODE" describe --tags` называет нужный тег — идти дальше, нет — `git worktree remove "$CODE"` и повторить.

**3. Предпросмотр.** Только читает.
```bash
move members "${SKIP[@]}" 2>&1 | tee "${OUT:?}/members-1.txt"
people import "$DATA/users/users.json" "${SKIP[@]}" 2>&1 | tee "$OUT/import-1.txt"
grep -hE '^(Участников будет|Людей):' "$OUT/members-1.txt" "$OUT/import-1.txt"
```
**Увидеть:** «Каталог данных: /srv/open-school/data»; о каждом пропуске — прежние роли, личка, «ссылок — 0»; дважды `code=0`; «Отброшено» — только `roles` и `directChannel`; «Участников будет» = «Людей». **Отказ:** бот работает, данные прежние; [помехи](./users-move.md#помехи). Числа разошлись — выкатки сегодня нет.

Есть ли в списке сам Нурболат: без записи бот u7-dev завёл бы его заново. Номер Telegram — его нынешний, вводится отдельной вставкой и на экран не выходит.
```bash
read -rsp 'Номер Telegram Нурболата: ' ME; echo
```
```bash
ME="${ME:?}" bun --env-file=/dev/null -e 'const all = await Bun.file(process.argv[1]).json(); const own = all.filter((u) => String(u.telegramId) === process.env.ME); console.log(`записей: ${own.length}`, ...own.map((u) => u.uuid))' "$DATA/users/users.json"; cat "$OUT/skip"
```
**Увидеть:** «записей: 1» и uuid, которого нет в списке пропусков под ним. **Отказ:** бота не останавливать: ноль — сверить номер; записи нет или их две — вопрос Нурболату, сообщить polis.

**4. «Да» № 2** — по числам, пока бот работает: на остановку, приём людей сервисом, запись участников, переименование прежнего файла, запуск — и на возврат до запуска, если шаг не выйдет. Показать Нурболату: людей и участников; модераторов и авторов — сколько, и uuid; личка закрыта, открыта, неизвестна; кого пропускаем, с ролями и личкой; «Имя непригодно» — сколько (ждём единицы); бот простоит 10–15 минут — оценка с чтением вывода, самим командам хватает двух. Кандидат `ae00f3f6-…` или `ece150f7-…` среди модераторов или авторов — отдельно, решает он; его собственный uuid — и что его получит polis для себя и бота u7-dev. Нет «да» — ничего не изменено.

## Бот стоит

Не начинать за 15 минут до планового снимка (каждые 4 часа от 00:00 UTC) и до 21:00 UTC (задание удаляет темы потоков). На вопрос скрипта отвечать `да`.

**5. Остановка, снимок, сверка.**
```bash
date -u +%H:%M; date +%s > "${OUT:?}/stopped"; pm2 stop o-school-bot; pm2 status
bash scripts/backup.sh --name=before-users-move; echo "code=$?"
SNAP="$(ls -1d "$DATA"/backup/*-before-users-move | tail -n 1)"; cmp "${SNAP:?}/users/users.json" "$DATA/users/users.json" && echo "снимок свежий: $SNAP"
```
```bash
move members "${SKIP[@]}" > "${OUT:?}/members-2.txt" 2>&1; people import "$DATA/users/users.json" "${SKIP[@]}" > "$OUT/import-2.txt" 2>&1
for f in members import; do tail -n 1 "$OUT/$f-2.txt"; diff "$OUT/$f-1.txt" "$OUT/$f-2.txt" && echo "$f: совпало"; done
```
**Увидеть:** `o-school-bot` — `stopped`, «снимок свежий», все `code=0`, дважды «совпало». Разница годится одна: новые люди и личка; модераторы, авторы и пропуски — те же. **Отказ:** бот стоит, данные прежние — `pm2 start o-school-bot`.

**6. Код выпуска.**
```bash
pm2 delete pm2.config.cjs; git checkout --quiet "refs/tags/v${NEW:?}" && git describe --tags && bun install --frozen-lockfile; echo "code=$?"
```
**Увидеть:** номер выпуска, `code=0` (процесса в pm2 уже нет — не ошибка). **Отказ:** повторить; снова — [«Возврат»](./users-move-back.md#возврат-до-запуска).

**7. Участники** — раньше приёма: он одноразовый.
```bash
move members "${SKIP[@]}" --write <<< "да"
```
```bash
move members "${SKIP[@]}" | tail -n 2
```
**Увидеть:** «Сошлось: участников — N», затем «Уже собрано и сошлось», `code=0`. **Отказ:** [помехи](./users-move.md#помехи), затем повтор или «Возврат».

**8. Приём людей сервисом, его запуск и сверка.**
```bash
people import "$DATA/users/users.json" "${SKIP[@]}" --write
(cd "${SERVICE:?}" && bash scripts/deploy.sh "${HASH:?}"); echo "code=$?"
people compare "$DATA/users/users.json" "${SKIP[@]}"
```
**Увидеть:** «Записано и сверено: N» — столько же, сколько участников; «✅ open-users», «pm2 save не сделан» здесь верно: школа стоит; «Расхождений нет»; `code=0` — все три. **Отказ:** «в сервисе уже есть люди» или «уже вызывали операции» после обрыва — приём прошёл, решает сверка. Не сошлось, сервис не поднялся — «Возврат».

**9. Копия людей бота.** Бот стоит: поднятый затёр бы готовую.
```bash
move copy --write <<< "да"
```
```bash
people compare "$DATA/users/users-copy.json"
```
**Увидеть:** «Сошлось: людей копии — N»; «Расхождений нет» и **нет строки «Приложение не спрашивало»** — каждый человек сервиса участник, иначе сторож убрал бы его из группы. **Отказ:** «уже лежит» — `aside users/users-copy.json`, повторить; сервис молчит — `curl "$URL/health"`, `pm2 logs open-users`, поднять и повторить; «не сошлось» — отложить копию и повторить; снова — «Возврат».

**10. Аудит.** Зелёный аудит — ещё не «бот поднимется»: страж ждёт шага 11.
```bash
bun --env-file=.env.production run data:audit > "${OUT:?}/audit-1.txt" 2>&1 < /dev/null; grep -E '^Ошибок|^members/' "$OUT/audit-1.txt"
cmp "${SNAP:?}/users/users.json" "$DATA/users/users.json" && echo "прежний файл цел"
```
**Увидеть:** «Ошибок: 0», участников — N, «прежний файл цел». **Отказ:** «Возврат».

**11. Граница.** После неё «Возврата» нет, только «Откат».
```bash
[ -e "$DATA/users/users-v0.31.0.json" ] || mv -n "$DATA/users/users.json" "$DATA/users/users-v0.31.0.json"
ls "$DATA/users"; cmp "${SNAP:?}/users/users.json" "$DATA/users/users-v0.31.0.json" && echo "граница пройдена"
```
**Увидеть:** `users-copy.json users-v0.31.0.json`, «граница пройдена». **Отказ:** лежит `users.json` — «Возврат».

**12. Запуск.**
```bash
pm2 start pm2.config.cjs --env production; sleep 8; pm2 status; pm2 logs o-school-bot --lines 20 --nostream
echo "бот стоял, минут: $(( ($(date +%s) - $(cat "${OUT:?}/stopped")) / 60 ))"
bash scripts/backup.sh --name=after-users-move; people compare "$DATA/users/users-copy.json"; pm2 save
```
**Увидеть:** `open-users`, `o-school-bot`, `o-school-moved-bot` — `online`, перезапусков 0; «Бот запущен»; снимок; «Расхождений нет». Написать боту, открыть «Профиль» и «Мои задачи», нажать кнопку старого экрана. **Отказ:** люди уже могли написать — причину чинить на новой версии ([release.md](./release.md#аварии)), затем `pm2 delete pm2.config.cjs` и блок заново; не чинится — «Откат».
