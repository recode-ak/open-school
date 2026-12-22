#!/usr/bin/env bash
# ═══ Деплой o-school-bot (запускается НА ПРОД-СЕРВЕРЕ) ═══
#
# Использование (из корня рабочей копии):
#   bash scripts/deploy.sh 0.1.0
#
# Что делает:
#   1. Гейты: чистая рабочая копия, тег есть в origin, нет невыпущенных
#      коммитов, тег не теряет развёрнутое исправление
#   2. Остановка бота — бэкап и checkout без параллельной записи
#   3. Бэкап данных → data/backup/<timestamp>-before-deploy/ (в meta.txt —
#      версия ещё развёрнутого кода: снимок для отката)
#   4. git checkout vX.Y.Z — деплой по тегу, не по main
#   5. bun install --frozen-lockfile
#   6. Запуск всех app pm2.config.cjs (delete → start → save) + smoke-check
#
# Запуск — по конфигу, а не `pm2 restart <имя>`: restart по имени берёт
# сохранённые в pm2 args и не видит смены пути точки входа в новом теге.
#
# Релиз с миграцией данных выкатывается по своему документу выкатки:
# миграции идут между checkout и запуском, скрипт их не делает.
#
# Откат — та же команда с версией старше развёрнутой:
#   bash scripts/deploy.sh <предыдущая версия>
#   Возвращается только код, данные остаются как есть; снимок —
#   before-rollback. Что снять до отката и когда нужен снимок данных —
#   docs/guides/ops/backup.md, «Правила».
#   После отката здесь лежит deploy.sh старого тега. Если он откатывать не
#   умеет (v0.30.0 и старше), следующий откат — скриптом новой версии:
#     bash <(git show v<новая>:scripts/deploy.sh) <версия>
#
# После деплоя: отправь боту тестовое сообщение и нажми кнопку старого
# экрана — диалог должен продолжиться (персистентность сессий).
#
# Первый раз (пока на сервере нет этого скрипта): выполнить шаги 1–5
# вручную — скрипт появится после первого checkout тега.

set -euo pipefail

APP_NAME="o-school-bot" # имя приложения из pm2.config.cjs

main() {
  local version="${1:-}"
  if [[ ! "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
    echo "❌ Укажи версию (тег без 'v'): bash scripts/deploy.sh 0.1.0"
    echo "   Список тегов: git fetch --tags && git tag -l | sort -V"
    exit 1
  fi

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

  # ── Гейт: вперёд — только с развёрнутым; назад — откат ──
  local current dropped reason="before-deploy"
  current="$(git for-each-ref --count=1 --merged HEAD --sort=-v:refname \
    --format='%(refname:strip=2)' 'refs/tags/v*')"
  dropped="$(git rev-list --count "refs/tags/${tag}..HEAD")"
  if [ "${dropped}" -gt 0 ]; then
    if [ "$(printf '%s\n' "$tag" "$current" | sort -V | tail -n 1)" = "$tag" ]; then
      echo "❌ Развёрнутое (${current}) не вошло в ${tag} — ${dropped} коммит(ов):"
      git log --oneline -10 "refs/tags/${tag}..HEAD"
      echo "   Срочное исправление не перенесено в main? Слей его → release.sh → деплой нового тега."
      exit 1
    fi
    reason="before-rollback"
    echo "▶ Откат: ${current} → ${tag}, уходят коммиты: ${dropped}"
    echo "   Данные остаются как есть: docs/guides/ops/backup.md, «Правила»."
  fi

  # ── 1. Остановка: бэкап и checkout без параллельной записи бота ──
  echo "▶ pm2 stop ${APP_NAME}"
  pm2 stop "$APP_NAME" || echo "   (не запущен — продолжаем)"

  # ── 2. Бэкап данных — ВСЕГДА перед обновлением ──
  echo "▶ Бэкап данных (${reason})"
  bash scripts/backup.sh "$reason"

  # ── 3. Checkout тега ──
  echo "▶ git checkout ${tag}"
  # Полное имя: ветка с именем тега не должна развернуться вместо него
  git checkout --quiet "refs/tags/${tag}"
  echo "   Развёрнута версия: $(git describe --tags)"

  # ── 4. Зависимости ──
  echo "▶ bun install --frozen-lockfile"
  bun install --frozen-lockfile

  # ── 5. Запуск по конфигу нового тега ──
  # Удаляются все app конфига (бот и старый бот o-school-moved-bot, D-DEBT-38):
  # иначе живой процесс остался бы с аргументами прошлого тега.
  echo "▶ pm2 delete pm2.config.cjs → start pm2.config.cjs → save"
  pm2 delete pm2.config.cjs || true
  pm2 start pm2.config.cjs --env production
  pm2 save

  # ── 6. Smoke-check ──
  echo "▶ Ожидание старта (5 сек)…"
  sleep 5
  pm2 status
  echo "▶ Хвост логов (проверь, нет ли ошибок старта):"
  pm2 logs "$APP_NAME" --lines 20 --nostream

  echo ""
  echo "✅ Деплой ${tag} завершён. Отправь боту тестовое сообщение:"
  echo "   — старые кнопки должны работать (сессии пережили рестарт);"
  echo "   — при проблемах: bash scripts/deploy.sh <предыдущая версия>"
  echo "     (бэкап перед этим деплоем: $(ls -td data/backup/*-"$reason" 2>/dev/null | head -1))"
}

# main вызывается последней строкой: к этому моменту bash уже дочитал весь
# файл в память — checkout в середине скрипта не сломает его выполнение,
# даже если содержимое deploy.sh в новом теге изменилось.
main "$@"
