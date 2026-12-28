#!/usr/bin/env bash
# ═══ Релиз open-school (запускается ЛОКАЛЬНО, на машине разработчика) ═══
#
# Использование:
#   bash scripts/release.sh 0.1.0 "bot-ui: Диалог и Экран, персистентность сессий"
#   bash scripts/release.sh 0.1.1 "падение на старте" --hotfix
#
# Флаги (в любом месте):
#   --hotfix        срочный патч с ветки от релизного тега, в обход main:
#                   свои гейты вместо гейтов main, push ветки и тега
#   --no-changelog  без секции в CHANGELOG.md
#   --dry-run       все гейты, затем список шагов; коммита, тега и push нет
#
# Что делает:
#   1. Гейты: формат версии, чистое дерево, ветка и синхронизация с origin
#   2. bun run check — не релизим красное
#   3. Проверяет секцию [X.Y.Z] в CHANGELOG.md (кроме --no-changelog)
#   4. Ставит версию в package.json
#   5. Коммит chore(release): vX.Y.Z + аннотированный тег vX.Y.Z
#   6. git push: main с тегами; при --hotfix — ветка и тег
#
# Перед запуском: «Готовится» в CHANGELOG.md переименуй в секцию версии
# «## [X.Y.Z] — ГГГГ-ММ-ДД» (раздела нет — заведи её) и закоммить.
# После запуска: «Migration» этой версии в CHANGELOG.md; записи меняются — на
# сервере по документу выкатки, нет — bash scripts/deploy.sh <эта же версия>.
#
# Отмена ДО пуша: git tag -d vX.Y.Z && git reset --keep <коммит до релиза>
# (готовой командой скрипт печатает её сам, если push не прошёл)

set -euo pipefail

main() {
  local version="" description="" arg
  local hotfix=false changelog=true dry_run=false
  for arg in "$@"; do
    case "$arg" in
      --hotfix) hotfix=true ;;
      --no-changelog) changelog=false ;;
      --dry-run) dry_run=true ;;
      --*)
        echo "❌ Неизвестный флаг: ${arg} (есть --hotfix, --no-changelog, --dry-run)"
        exit 1
        ;;
      *)
        if [ -z "$version" ]; then
          version="$arg"
        elif [ -z "$description" ]; then
          description="$arg"
        else
          echo "❌ Лишний аргумент: ${arg} (описание — в кавычках)"
          exit 1
        fi
        ;;
    esac
  done

  # ── Валидация аргументов ──
  if [[ ! "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
    echo "❌ Укажи версию в формате X.Y.Z: bash scripts/release.sh 0.1.0 \"описание релиза\""
    exit 1
  fi

  local tag="v${version}"

  # ── Гейт 1: ветка ──
  local branch
  branch="$(git branch --show-current)" # вне ветки — пусто
  if $hotfix; then
    if [ "$branch" = "main" ] || [ -z "$branch" ]; then
      echo "❌ --hotfix выпускается с ветки от тега (сейчас: ${branch:-вне ветки}):"
      echo "   git checkout -b hotfix-<имя> <тег на проде>"
      exit 1
    fi
  elif [ "$branch" != "main" ]; then
    echo "❌ Релиз делается из main (сейчас: ${branch:-вне ветки}). Срочный патч с ветки от тега — с флагом --hotfix."
    exit 1
  fi

  # ── Гейт 2: чистое рабочее дерево ──
  if [ -n "$(git status --porcelain)" ]; then
    echo "❌ Есть незакоммиченные изменения — закоммить или убери:"
    git status --short
    exit 1
  fi

  # ── Гейт 3: синхронизация с origin ──
  echo "▶ git fetch origin"
  git fetch origin --tags --prune --quiet
  if $hotfix; then
    check_hotfix_base "$version" "$branch"
  else
    check_main_sync
  fi

  # ── Гейт 4: тег ещё не существует ──
  if git rev-parse -q --verify "refs/tags/${tag}" >/dev/null; then
    echo "❌ Тег ${tag} уже существует."
    exit 1
  fi

  # ── Гейт 5: CHANGELOG ──
  if $changelog; then
    if ! grep -q "^## \[${version}\]" CHANGELOG.md; then
      echo "❌ В CHANGELOG.md нет секции «## [${version}]»."
      echo "   Переименуй в неё «Готовится» (нет — заведи: Added/Changed/Fixed/Migration), закоммить и запусти снова."
      echo "   Для хотфиксов без записи: bash scripts/release.sh ${version} \"описание\" --no-changelog"
      exit 1
    fi
  fi

  # ── Гейт 6: полный чек ──
  # check сам берёт замок тяжёлого прогона. Красный шаг помечен строкой
  # «<шаг> | Exited with code N» посреди вывода — повторяем их в конце, чтобы
  # хвост вывода называл упавший шаг.
  echo "▶ bun run check (lint + tsc + тесты)"
  local log
  log="$(mktemp)"
  if ! bun run check 2>&1 | tee "$log"; then
    echo "❌ check красный, шаги:"
    grep -E '\| Exited with code' "$log" || true
    rm -f "$log"
    exit 1
  fi
  rm -f "$log"

  if [ -z "$description" ]; then
    description="Release ${tag}"
    echo "⚠️  Описание не задано, в тег пойдёт «${description}»."
  fi
  # --atomic: ветка и тег уходят вместе или не уходят вовсе
  local push=(git push --atomic origin main --follow-tags)
  if $hotfix; then
    push=(git push --atomic origin "refs/heads/${branch}" "refs/tags/${tag}")
  fi

  if $dry_run; then
    echo ""
    echo "✅ Сухой прогон: гейты пройдены, ничего не изменено. Настоящий выпуск сделает:"
    echo "   package.json → ${version}, коммит chore(release): ${tag}"
    echo "   тег ${tag} — ${description}"
    echo "   ${push[*]}"
    return
  fi

  local before
  before="$(git rev-parse --short HEAD)"

  # ── Bump версии в package.json ──
  echo "▶ Обновляю версию в package.json → ${version}"
  VERSION="$version" bun -e '
    const file = "package.json";
    const pkg = await Bun.file(file).json();
    if (pkg.version !== process.env.VERSION) {
      pkg.version = process.env.VERSION;
      await Bun.write(file, JSON.stringify(pkg, null, 2) + "\n");
    }
  '

  # ── Коммит релиза (если есть что коммитить) ──
  git add package.json CHANGELOG.md
  if ! git diff --cached --quiet; then
    git commit --quiet -m "chore(release): ${tag}"
    echo "▶ Коммит: chore(release): ${tag}"
  fi

  # ── Аннотированный тег ──
  git tag -a "$tag" -m "$description"
  echo "▶ Тег: ${tag} — ${description}"

  # ── Пуш ──
  echo "▶ ${push[*]}"
  if ! "${push[@]}"; then
    echo "❌ push не прошёл. Коммит и тег ${tag} остались локально."
    echo "   Повторить: ${push[*]}"
    echo "   Отменить:  git tag -d ${tag} && git reset --keep ${before}"
    exit 1
  fi

  echo ""
  echo "✅ Релиз ${tag} опубликован."
  echo "   Далее — «Migration» версии ${version} в CHANGELOG.md. Записи меняются — на сервере"
  echo "   по документу выкатки, который там назван; deploy.sh данные не переносит."
  echo "   Не меняются — на сервере: bash scripts/deploy.sh ${version}"
  if $hotfix; then
    echo "   Затем перенеси исправление в main — слиянием, не cherry-pick; в копии с main:"
    echo "     git merge ${branch}"
    echo "   До этого следующий релиз из main не пройдёт гейт."
  fi
}

# Выпуск из main. Локальный main может опережать origin (обычные коммиты уйдут
# вместе с релизным пушем), но отставать — нельзя: тег попадёт на устаревший код.
check_main_sync() {
  if ! git merge-base --is-ancestor origin/main HEAD; then
    echo "❌ origin/main содержит коммиты, которых нет локально. Сделай git pull --ff-only и повтори."
    exit 1
  fi
  # Срочный патч вышел в обход main: без переноса релиз потерял бы исправление,
  # а deploy.sh отказал бы на сервере, когда тег уже опубликован.
  local missed
  missed="$(git tag --no-merged HEAD --list 'v[0-9]*')"
  if [ -n "$missed" ]; then
    echo "❌ В main нет выпущенного: ${missed//$'\n'/, }. Перенеси слиянием: git merge <тег>"
    exit 1
  fi
}

# Срочный патч: ветка стоит на предыдущем патче и не несёт работ из main.
check_hotfix_base() {
  local version="$1" branch="$2"
  local patch="${version##*.}"
  if [ "$patch" -eq 0 ]; then
    echo "❌ --hotfix — только патч: последнее число версии на 1 больше, чем у выпущенной (сейчас: ${version})."
    exit 1
  fi
  local base="v${version%.*}.$((10#$patch - 1))"
  if ! git merge-base --is-ancestor "refs/tags/${base}" HEAD 2>/dev/null; then
    echo "❌ Ветка ${branch} не стоит на теге ${base} (или его нет): ${version} — патч к нему."
    exit 1
  fi

  local fixes
  fixes="$(git log --oneline "refs/tags/${base}..HEAD")"
  if [ -z "$fixes" ]; then
    echo "❌ В ветке ${branch} нет коммитов после ${base} — выпускать нечего."
    exit 1
  fi

  # Ни один коммит после основы не должен лежать в main. Сравниваются множества:
  # общих предков бывает несколько, и git merge-base назвал бы лишь одного.
  local ref foreign
  for ref in refs/heads/main refs/remotes/origin/main; do
    git rev-parse -q --verify "$ref" >/dev/null || continue
    foreign="$(comm -23 \
      <(git rev-list "refs/tags/${base}..HEAD" | sort) \
      <(git rev-list "refs/tags/${base}..HEAD" --not "$ref" | sort))"
    if [ -n "$foreign" ]; then
      echo "❌ Ветка ${branch} несёт невыпущенное из main (${ref}):"
      git log --oneline --no-walk --stdin <<<"$foreign"
      echo "   Ветка нужна от тега ${base}. Если её саму уже слили в main до выпуска —"
      echo "   новая ветка от ${base} и git cherry-pick исправления."
      exit 1
    fi
  done

  echo "▶ На прод поверх ${base} уйдёт:"
  echo "$fixes"
  local newest
  newest="$(git for-each-ref --count=1 --sort=-v:refname --format='%(refname:strip=2)' 'refs/tags/v[0-9]*')"
  if [ "$newest" != "$base" ]; then
    echo "⚠️  Есть тег новее основы: ${newest}. Если на проде он, а не ${base}, deploy.sh примет патч только откатом (--rollback): новое уйдёт с прода."
  fi

  if git rev-parse -q --verify "refs/remotes/origin/${branch}" >/dev/null &&
    ! git merge-base --is-ancestor "refs/remotes/origin/${branch}" HEAD; then
    echo "❌ origin/${branch} содержит коммиты, которых нет локально. Подтяни их и повтори."
    exit 1
  fi
}

# main вызывается последней строкой: к этому моменту bash уже дочитал весь
# файл в память — важно для скриптов, которые меняют собственный файл на диске.
main "$@"
