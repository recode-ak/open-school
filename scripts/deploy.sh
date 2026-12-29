#!/usr/bin/env bash
# ═══ Деплой o-school-bot (запускается НА ПРОД-СЕРВЕРЕ) ═══
#
# Использование (из корня рабочей копии):
#   bash scripts/deploy.sh 0.1.0
#   bash scripts/deploy.sh 0.1.0 --dry-run   # только гейты: бот работает дальше
#
# --dry-run (и вместе с --rollback) — те же гейты и выход до остановки бота:
# ни снимка, ни checkout, ни pm2; `git fetch` лишь добавляет теги.
#
# Что делает:
#   1. Гейты: чистая рабочая копия, тег есть в origin, нет невыпущенных
#      коммитов, тег не теряет развёрнутое исправление
#   2. Остановка бота — бэкап и checkout без параллельной записи
#   3. Бэкап данных → data/backup/<timestamp>-before-deploy/ (в meta.txt —
#      версия ещё развёрнутого кода: снимок для отката)
#   4. git checkout vX.Y.Z — деплой по тегу, не по main
#   5. bun install --frozen-lockfile
#   6. Запуск всех app pm2.config.cjs (delete — до checkout, start; save —
#      когда работают все соседи по серверу) + smoke-check
# Сбой после остановки: бот лежит, скрипт печатает команду повтора.
#
# Запуск — по конфигу, а не `pm2 restart <имя>`: restart по имени берёт
# сохранённые в pm2 args и не видит смены пути точки входа в новом теге.
#
# Релиз с миграцией данных выкатывается по своему документу выкатки:
# миграции идут между checkout и запуском, скрипт их не делает.
#
# Откат — версия старше развёрнутой, только с флагом:
#   bash scripts/deploy.sh <предыдущая версия> --rollback
#   Живые данные остаются как есть (контент курсов — из тега); снимок —
#   before-rollback. Что снять ДО отката и когда нужен снимок данных —
#   docs/guides/ops/backup.md, «Правила».
#   После отката здесь лежит deploy.sh старого тега. Если он откатывать не
#   умеет (v0.30.0 и старше), следующий откат — скриптом новой версии:
#     bash <(git show v<новая>:scripts/deploy.sh) <версия> --rollback
#
# После деплоя: отправь боту тестовое сообщение и нажми кнопку старого
# экрана — диалог должен продолжиться (персистентность сессий).
#
# Первый раз (пока на сервере нет этого скрипта): выполнить шаги 1–5
# вручную — скрипт появится после первого checkout тега.

set -euo pipefail

APP_NAME="o-school-bot" # имя приложения из pm2.config.cjs

# Сбой между остановкой и запуском: сам бота не поднимает — после checkout
# код и зависимости могут не сойтись.
RETRY=""
report_stopped() {
  echo ""
  echo "❌ Выкатка сорвалась: бот ОСТАНОВЛЕН, код — $(git describe --tags)."
  echo "   Устрани причину выше и повтори: ${RETRY}"
}

# Потоки уже в половинах, а тег их не читает: встал бы на прежние файлы, без
# всего, что люди сделали после перехода. Уборка — D-DEBT-64.
STREAM_HALVES=(data/streams/stream-records.json data/streams/student-records.json)
halves_lie() { [ -e "${STREAM_HALVES[0]}" ] || [ -e "${STREAM_HALVES[1]}" ]; }

# Учёба перенесена в polis, а тег о ней не знает: первой же записью стёр бы у
# всех студентов ссылки на цели. Тот же признак — в streams-switch/back.ts: он
# половину отложил бы, и гейт промолчал. Уборка — D-DEBT-71.
study_lies() { grep -qsE '"(goals|lesson)"[[:space:]]*:' "${STREAM_HALVES[1]}"; }

# Задачи школы перенесены в polis, а тег ведёт их своим файлом, который стоит на
# дне переноса: у задач стало бы два источника — людям и ментору показали бы
# решённые, а новые остались бы открытыми в polis, — и о тех, о которых уже
# напоминали, тег напомнил бы снова. Уборка — D-DEBT-73.
tasks_moved() { [ -e data/task/moved-to-polis.json ]; }

main() {
  local version="${1:-}" flag="" dry_run=false arg
  if [[ ! "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
    echo "❌ Укажи версию (тег без 'v'): bash scripts/deploy.sh 0.1.0"
    echo "   Список тегов: git fetch --tags && git tag -l | sort -V"
    exit 1
  fi
  for arg in "${@:2}"; do
    case "$arg" in
      --rollback) flag="$arg" ;;
      --dry-run) dry_run=true ;;
      *)
        echo "❌ Не понимаю: ${*:2}. После версии бывают только --rollback и --dry-run."
        exit 1
        ;;
    esac
  done

  # Работаем строго из корня репо
  cd "$(git rev-parse --show-toplevel)"

  local tag="v${version}"

  # ── Гейт: чистая рабочая копия (checkout затёр бы ручные правки) ──
  if [ -n "$(git status --porcelain)" ]; then
    echo "❌ Рабочая копия не чистая — деплой отменён:"
    git status --short
    echo "   Разберись вручную (commit / stash / rm) и запусти снова."
    exit 1
  fi

  # ── Гейт: тег есть в origin ──
  # Список — из origin, а не локальный: тег, поставленный на сервере и не
  # отправленный, коммиты выпущенными не делает.
  echo "▶ git fetch origin --tags"
  git fetch origin --tags --prune
  local released
  released="$(git ls-remote --tags --refs origin 'refs/tags/v*')"
  released="$(grep -E '/v[0-9]+\.[0-9]+\.[0-9]+$' <<<"$released" || true)"
  if [[ "${released}"$'\n' != *$'\t'"refs/tags/${tag}"$'\n'* ]]; then
    echo "❌ Тег ${tag} не найден в origin. Сначала сделай релиз локально (scripts/release.sh)."
    exit 1
  fi
  local released_shas
  mapfile -t released_shas < <(cut -f1 <<<"$released")

  # ── Гейт: в HEAD/main нет невыпущенных коммитов ──
  # Иначе checkout молча выкинет их содержимое из рабочего каталога
  # (например, контентную доставку, закоммиченную на сервере).
  local ref unreleased
  for ref in HEAD main; do
    git rev-parse -q --verify "${ref}" >/dev/null 2>&1 || continue
    unreleased="$(git rev-list --count "${ref}" --not "${released_shas[@]}")"
    if [ "${unreleased}" -gt 0 ]; then
      echo "❌ В '${ref}' ${unreleased} коммит(ов), которых нет ни в одном теге origin:"
      git log --oneline -10 "${ref}" --not "${released_shas[@]}"
      echo "   Деплой отбросил бы их содержимое из рабочего каталога."
      echo "   Запушь их → release.sh с ними → деплой нового тега."
      exit 1
    fi
  done

  # ── Гейт: вперёд — только с развёрнутым, назад — только с --rollback ──
  local current="" name dropped newest
  while read -r name; do
    if git merge-base --is-ancestor "refs/tags/${name}" HEAD; then
      current="$name"
      break
    fi
  done < <(sed 's|.*refs/tags/||' <<<"$released" | sort -rV)
  dropped="$(git rev-list --count "refs/tags/${tag}..HEAD")"
  newest="$(printf '%s\n' "$tag" "$current" | sort -V | tail -n 1)"
  if [ "$newest" = "$tag" ] && [ "$dropped" -gt 0 ]; then
    echo "❌ Развёрнутое (${current}) не вошло в ${tag} — ${dropped} коммит(ов):"
    git log --oneline -10 "refs/tags/${tag}..HEAD"
    echo "   Срочное исправление не перенесено в main? Слей его → release.sh → деплой нового тега."
    exit 1
  fi
  if [ "$newest" != "$tag" ] && [ -z "$flag" ]; then
    echo "❌ ${tag} старше развёрнутой ${current}: это откат, уйдут коммиты: ${dropped}."
    echo "   Сначала — что снять до отката: docs/guides/ops/backup.md, «Правила»."
    echo "   Затем: bash scripts/deploy.sh ${version} --rollback"
    exit 1
  fi
  if [ "$newest" = "$tag" ] && [ "$tag" != "$current" ] && [ -n "$flag" ]; then
    echo "❌ ${tag} новее развёрнутой ${current}: это не откат, убери --rollback."
    exit 1
  fi

  # ── Гейт: версия без учёбы в polis — после переноса назад дороги нет ──
  # Раньше гейта половин: тот советует откат по документу, а он тоже закрыт.
  if study_lies && ! git grep -q 'study\.lesson' "refs/tags/${tag}" -- platform/domain/src/stream; then
    echo "❌ В data/streams/student-records.json лежат ссылки на учёбу в polis, а ${tag} их не знает: первой же записью стёр бы у всех."
    echo "   Откат на v0.37.0 и ниже после переноса запрещён — чинить вперёд: docs/guides/testing/release-check.md, «Откат прежних выпусков»."
    exit 1
  fi

  # ── Гейт: версия без половин потоков — только после streams-switch.ts back ──
  if halves_lie && ! git grep -q 'student-records\.json' "refs/tags/${tag}" -- runners; then
    echo "❌ В data/streams лежат половины потоков, а ${tag} их не читает: сделанное людьми после перехода пропало бы."
    echo "   Новая версия уже работала — docs/guides/ops/data.md, «После шага 7»: streams-switch.ts back, затем эта же команда."
    echo "   Ещё не запускалась — там же, «До шага 7»."
    exit 1
  fi

  # ── Гейт: версия со своим файлом задач — только после tasks-move.ts back ──
  if tasks_moved && ! git grep -q 'moved-to-polis' "refs/tags/${tag}" -- runners; then
    echo "❌ Задачи школы — в polis, а ${tag} ведёт их своим файлом: показал бы решённые и напомнил бы о них снова."
    echo "   Сначала tasks-move.ts back, затем эта же команда — docs/guides/ops/tasks-move.md, «Назад»."
    exit 1
  fi

  local reason="before-deploy"
  if [ -n "$flag" ]; then
    reason="before-rollback"
    echo "▶ Откат: ${current} → ${tag}, уходят коммиты: ${dropped}"
  fi

  RETRY="bash scripts/deploy.sh ${version}${flag:+ ${flag}}"
  # При откате в копии лежит (или ляжет) скрипт старого тега, а он откатывать
  # может не уметь: дальше — всегда скриптом старшего выпуска.
  local latest
  latest="$(sed 's|.*refs/tags/||' <<<"$released" | sort -V | tail -n 1)"
  if [ -n "$flag" ]; then
    RETRY="bash <(git show ${latest}:scripts/deploy.sh) ${version} ${flag}"
  fi

  # Ниже этой строки — изменения: сухой прогон дальше не идёт
  if $dry_run; then
    echo ""
    echo "✅ Сухой прогон: гейты пройдены, ничего не изменено, бот не тронут (${current} → ${tag})."
    echo "   Записи меняются («Migration» версии в CHANGELOG.md) — дальше по документу выкатки, не этим скриптом."
    echo "   Иначе настоящий ход: ${RETRY}"
    return
  fi

  # ── 1. Остановка: бэкап и checkout без параллельной записи бота ──
  trap report_stopped EXIT
  echo "▶ pm2 stop ${APP_NAME}"
  pm2 stop "$APP_NAME" || echo "   (не запущен — продолжаем)"

  # ── 2. Бэкап данных — ВСЕГДА перед обновлением ──
  echo "▶ Бэкап данных (${reason})"
  bash scripts/backup.sh "$reason"

  # ── 3. Checkout тега ──
  # Удаляются все app конфига (бот и старый бот o-school-moved-bot, D-DEBT-38):
  # иначе живой процесс остался бы с аргументами прошлого тега. До checkout —
  # по конфигу развёрнутого: app, которого в новом теге нет, не осиротеет.
  echo "▶ pm2 delete pm2.config.cjs"
  pm2 delete pm2.config.cjs || true
  echo "▶ git checkout ${tag}"
  # Полное имя: ветка с именем тега не должна развернуться вместо него
  git checkout --quiet "refs/tags/${tag}"
  echo "   Развёрнута версия: $(git describe --tags)"

  # ── 4. Зависимости ──
  echo "▶ bun install --frozen-lockfile"
  bun install --frozen-lockfile

  # ── 5. Запуск по конфигу нового тега ──
  echo "▶ pm2 start pm2.config.cjs → save"
  pm2 start pm2.config.cjs --env production
  trap - EXIT
  # Список запоминается как есть: лежащий сосед после перезагрузки сервера не
  # поднялся бы. Проверка — server-ops; нет её (другая машина) — сохраняем сразу.
  local neighbours="${HOME}/server-ops/services/health-check/neighbours.sh"
  if [ -f "$neighbours" ] && ! bash "$neighbours"; then
    echo "⚠️  Бот запущен, но список pm2 не сохранён — работают не все соседи: когда поднимутся, повтори pm2 save"
  else
    pm2 save || echo "⚠️  Бот запущен, но список pm2 не сохранён: повтори pm2 save"
  fi

  # ── 6. Smoke-check ──
  echo "▶ Ожидание старта (5 сек)…"
  sleep 5
  pm2 status
  echo "▶ Хвост логов (проверь, нет ли ошибок старта):"
  pm2 logs "$APP_NAME" --lines 20 --nostream

  echo ""
  echo "✅ Деплой ${tag} завершён. Отправь боту тестовое сообщение:"
  echo "   — старые кнопки должны работать (сессии пережили рестарт);"
  if [ -z "$flag" ]; then
    echo "   — при проблемах: bash scripts/deploy.sh <предыдущая версия> --rollback"
    if study_lies; then
      echo "     (на v0.37.0 и старше — нельзя: docs/guides/testing/release-check.md, «Откат прежних выпусков»)"
    elif halves_lie; then
      echo "     (на v0.35.0 и старше — только по docs/guides/ops/data.md, «Назад»)"
    fi
    if tasks_moved; then
      echo "     (на v0.38.0 — только по docs/guides/ops/tasks-move.md, «Назад»)"
    fi
  else
    echo "   — откатить ещё дальше: bash <(git show ${latest}:scripts/deploy.sh) <версия> --rollback"
  fi
  echo "     (бэкап перед этим деплоем: $(ls -td data/backup/*-"$reason" 2>/dev/null | head -1))"
}

# main вызывается последней строкой: к этому моменту bash уже дочитал весь
# файл в память — checkout в середине скрипта не сломает его выполнение,
# даже если содержимое deploy.sh в новом теге изменилось.
main "$@"
