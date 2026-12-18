# Черновик запроса agora: одно имя замка тяжёлого прогона на машине

От open-school (т32), координатору — подать в `~/dev/agora/requests/` по его форме.

**Что есть.** Замок тяжёлых прогонов на машине — три имени: `~/.cache/heavy-run.lock` (`knowledge/environment/machine.md`), `/tmp/open-school-check.lock` (листы open-school), `/tmp/heavy.lock` (выпуск open-school `0.27.0`, 2026-12-13). Прогоны под разными именами друг друга не ждут — под нагрузкой ложный красный гейта.

**Что сделала open-school.** Гейт фазы, `bun run check` и `bun run test` берут замок сами (`scripts/heavy-run-lock.ts`, `flock -o`). Имя — переменная среды `HEAVY_RUN_LOCK`; нет её — `/tmp/open-school-check.lock`. Замок, который уже держит процесс-предок (внешний `flock <замок> <команда>`), второй раз не берётся — ручной `flock … bun run check` не виснет; захват дескриптором (`exec 9>…; flock 9`) не узнаётся — прогон под ним ждёт сам себя.

**Просьба.**

1. Машина задаёт `HEAVY_RUN_LOCK` тем, где сессии агентов получают среду (оболочка входа, tmux, `herald spawn`, pi), — значение — имя из `machine.md` абсолютным путём (`/home/nur/.cache/heavy-run.lock`: `~` скрипт не раскрывает, а среду задаёт не только оболочка), если это имя остаётся единым.
2. `machine.md`: правило тяжёлого прогона называет переменную; проекты читают имя из неё, ручной `flock` — `flock "$HEAVY_RUN_LOCK" <команда>`.
3. `knowledge/projects/open-school.md`: тяжёлые прогоны open-school берут замок сами, внешний `flock` не нужен (не мешает).

**Пока нет.** Без переменной open-school берёт `/tmp/open-school-check.lock` — как сейчас по листам школы; прогоны под `~/.cache/heavy-run.lock` (другие проекты) его не ждут.
