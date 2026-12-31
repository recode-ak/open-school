# Лист репетиции: школа на копии живых данных

**Назначение:** команды для `srv` вечером 31 декабря — перенос на копиях школы и polis, запуск новой версии без единого сообщения людям, прежняя версия на той же копии. Порядок дня выкатки — `agora/work/2026-12-30-ankety/release.md`, команды polis — `move.md` его работы.

**Где:** всё внутри `~/rehearsal-ankety`; рабочие каталоги только читаем. Команды школы печатают числа и номера кругов. Слова людей — в файле переноса и в `school-data/rehearsal/`, права 600: глазами не открывать, наружу не выносить.

## 1. Код

На ноутбуке, SHA школы и polis — в сообщении о сдаче:

```bash
cd ~/dev/worktrees/open-school/ankety && git bundle create /tmp/school.bundle ankety v0.43.1
cd ~/dev/worktrees/polis/ankety && git bundle create /tmp/polis.bundle HEAD ankety
```

На сервере, архивы — в `~/rehearsal-ankety`:

```bash
R=~/rehearsal-ankety; cd $R
git clone -q -b ankety school.bundle school && git -C school rev-parse HEAD
git clone -q polis.bundle polis-src
git -C polis-src cat-file -t 159b646b4324aa0070adedbdcdcf0c568d24b731      # commit
export BUN_INSTALL_CACHE_DIR=$R/bun-cache
( cd school
  export GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=url.file://$R/polis-src.insteadOf
  export GIT_CONFIG_VALUE_0=file:///home/nur/dev/worktrees/polis/ankety
  bun install --frozen-lockfile < /dev/null; echo "код $?" )
git -C school worktree add --detach $R/school-0.43.1 v0.43.1
( cd school-0.43.1 && bun install --frozen-lockfile < /dev/null; echo "код $?" )
```

**Успех:** оба раза код 0, `git -C school status --short` пуст.

## 2. Копия

Копия школы — без `backup`, `backup-adhoc`, `oplog`, `replay`, `agent-week` и без ссылок (`cp -rL`): со ссылкой запись ушла бы в живой файл, и репетиция откажет. Бот пишет в копию, поэтому чистую держим рядом:

```bash
D=$R/school-data; F=$R/rounds.json; P=http://127.0.0.1:4630; cd $R/school
export USERS_URL=http://127.0.0.1:9        # закрытый порт: людей аудит не читает
( cd $R/school-0.43.1 && DB_DIR=$D bun run data:audit < /dev/null; echo "код $?" )
DB_DIR=$D bun run data:audit < /dev/null; echo "код $?"
cp -r $D $R/school-data.clean
```

**Успех:** оба раза «Ошибок: 0», код 0. Прежние окна, отзывы и анкеты проверяет только первый, `v0.43.1`: новая версия их не читает. Поэтому перед днём 2 он же нужен и на живых данных.

## 3. Перенос

Пробный polis — на `4630`, `USERS_URL` — закрытый порт, `FEED_URL=http://127.0.0.1:4631`: шину на нём поднимает сама репетиция, без неё polis просто пишет «шина не принимает события».

```bash
DB_DIR=$D bun run scripts/rounds-move.ts export $F < /dev/null; echo "код $?"
```

Дальше — `move.md`, шаги 1–4: перенос → повтор → через 130 секунд `look` → отмена → снова перенос. Потом:

```bash
DB_DIR=$D bun run scripts/rounds-move.ts check $F --polis $P < /dev/null; echo "код $?"
DB_DIR=$D bun run scripts/rounds-move.ts mark $F --polis $P                      # вопрос в терминале — «да»
```

**Успех:** «Расхождений: 0», числа — как у `export` и `from-school.ts`; отметка стоит.

**Стоп:** расхождения названы номерами кругов — отметки нет, дальше не идти, отдать мне вывод.

До `mark` один раз запустить шаг 4: бот обязан отказать, «перенос отзывов и анкет не закончен». Это проверка замка.

## 4. Новая версия на копии

```bash
bun run scripts/rehearsal.ts $D --polis $P --shift <часы> < /dev/null; echo "код $?"
```

Идёт 10 минут. Часы бота встают за 5 минут до ровного часа; `--shift` подобрать так, чтобы вышел час дня выкатки, с 9 до 21 по школе: в другие часы бот людям не пишет, и ноль ничего не значит. Сдвиг действует только на бота: сроки кругов polis считает по своим часам.

| Строка итога | Чего ждём |
|---|---|
| «Сообщений людям» | 0; не 0 — разобрать до дня 2, тексты — в `calls.jsonl` |
| «Открытых дел questionnaire.complete» | до и после — одно число |
| «Сверок дел с polis» | больше 0, с отказом — 0 |
| «Сводка дел прошла, людей с делами» | число, а не «в этот час не шлют»; сообщение получит не каждый: о перенесённой анкете сводка молчит |
| «Закрытых попыток выйти в сеть» | 0 |
| «Контроль» | бот узнал человека из копии и ответил |
| «Журнал» | ошибка одна — «Агент не отвечает»: ключа нет нарочно |

Код 1 и «Прогон негоден» — числа не считаются: причина в той же строке, журнал — в `bot.log` каталога «Подробности».

## 5. Прежняя версия

Кого `v0.43.1` позовёт после возврата:

```bash
bun run scripts/rehearsal.ts $D --polis $P --shift <те же часы> --bot $R/school-0.43.1 < /dev/null
```

Сначала — на чистой копии и polis до переноса: столько она пишет и без нас. Потом — после возврата по гайду школы `docs/guides/ops/rounds-move.md` (`plan` → `back --write` → отмена в polis → `unmark`): вычесть первое из второго. Адрес в `--polis` — тот же, что был у `mark`: отметка его помнит, с другим возврат откажет. Новая версия и прежняя на одной копии разом не работают.

## 6. Что прислать

Вывод шагов 2–5, время `export`, `check` и «Бот запущен за», пик памяти. Каталог `~/rehearsal-ankety` удалить: в нём данные людей.
