# Бриф Ф3 «Повторная запись в наборе»

**Вход:** [spec.md](../spec.md) — SC-9, К-11; модель — § 4 (лента п. 4, строки `reenroll`, `notLeftThisStream`, `EnrollStudentUcDef`, `peer-review`, `wish`); раздел 5 О-1 (тексты набора — решение координатора). [plan.md](../plan.md) — § 1 (П-4, П-4а), § 5 (таблица данных, строка `reenroll`), «Ф3». Ф2 сдана: в записи есть `returnRequest`. Режим — новое поведение. Образцы текста — дословно из spec, сдвиг — стоп.

**Навыки:** домен и прикладной — `node_modules/dmg-core/docs/guides/index.md`; UI — `node_modules/dmg-ui/docs/guides/index.md`; правила — `docs/guides/architecture/rules.md`. Код — классы с ответственностью и API, типы — в `*.types.ts`.

## Контракт

### Домен

- **Переход** `reenroll`: `abandoned → enrolled` в `StudentArDef.transitions` (отказы прочих статусов — как у соседей). Метод `StudentAr.reenroll(at)`: `enrolledAt = at`, снять `abandonDetails` и `returnRequest`, событие `enrolled` (тот же payload, что у `create`; `moduleId` — от вызывающего, как у `create`). Шагов у ушедшего в наборе нет (`create` — `steps: []`); есть — стоп (значит, путь иной, чем в spec).
- **Правило** `notLeftThisStream` — отказ только в идущем потоке; в наборе ушедший проходит. Описание правила и `EnrollStudentUcDef.description` — обновить.
- **`peer-review`** (П-4а, решение architect — не новое место D-41): `closeLeftCampaign` и `closeReviewTasks` — `on` дополняется `StudentEvents.enrolled`. Кампании «ушёл» нет — успех без записи (как сейчас для `reinstated`). Описания реакций — обновить.

### Прикладной

- `EnrollStudentUc` в наборе: есть ушедшая запись этого потока у вызывающего (`OwnStudentDqs`) — `reenroll` её, а не `create`; вывод `{ outcome: 'enrolled', studentId: <прежний> }`. Кодовое слово и попытки — как при первой записи.
- Реакции `peer-review` — реализации на `enrolled`.
- Потребители `enrolled` (`bunx dmg-core show open-school/stream/student/enrolled`: `cancelOutsiderTasks`, `wish/fulfillWish`, уведомление `studentEnrolled`) — тестом прикладного: повторная `enrolled` той же записи безвредна (П-4).

### UI

- `streamCard` в наборе у ушедшего: строка `🚪 Ты покинул учёбу в этом потоке — записаться снова можно, пока идёт набор.` над кнопками, кнопка `[📝 Записаться]` (как у новичка).
- Прощание `streamLeft` в наборе: хвост `Ментору придёт уведомление. Захочешь вернуться: в этот поток — запишись снова на карточке потока, пока идёт набор; в другой — открой курс и выбери поток.` (без «Прогресс сохранён»). Признак «набор» — из `getStream`. Строка о группе — Ф4, сюда не входит.
- Экран записи в наборе у ушедшего — как у новичка (отказа нет).

## Случаи для тестов

1. `reenroll`: `abandoned` → `enrolled`, `enrolledAt`, сняты `abandonDetails` и `returnRequest`, событие `enrolled`; другие статусы — отказ.
2. `notLeftThisStream`: набор — проходит; идущий — `LEFT_THIS_STREAM`.
3. `enrollStudent` в наборе ушедшим: та же запись, `outcome: 'enrolled'`, `studentId` прежний; новой записи нет; кодовое слово неверно — попытка учтена, запись не тронута.
4. `peer-review`: ушёл в наборе → окно «ушёл» и дело ментору; записался снова → окно закрыто, дело закрыто; новая запись без кампании — ничего.
5. `wish/fulfillWish`, `cancelOutsiderTasks`, `studentEnrolled` на повторной `enrolled` — без вреда (дубли, ошибки).
6. Снимки: карточка в наборе у ушедшего, прощание в наборе. Разница до `-u` — в отчёт.
7. e2e — «записался → ушёл до старта → записался снова → запуск → учится» по образцу `runners/bot/tests/e2e/stream-lifecycle.e2e.test.ts`.

## Риски

- `enrolledAt` прежний теряется (как у `reinstate`) — план § 5, принято.
- Порядок реакций: `abandoned` → `createStudentCampaign` и `enrolled` → `closeLeftCampaign` могут разойтись во времени (кампания создаётся позже закрытия) — проверь, что `createStudentCampaign` не открывает окно у записи, которая уже снова «зачислен» (читает запись при создании?). Не так — стоп с вариантами.

## Границы и документы

- Не трогать: просьба (Ф2), тексты ухода и группа (Ф4).
- Концепция `platform/domain/docs/stream.md` (уход в наборе) и `platform/domain/docs/peer-review.md` (если описывает закрытие окна «ушёл»); `docs/state/` — `bun run docs:gen`.
- Мутации — `bunx dmg-core mutate --base <SHA базы Ф3> --report work/works/2026-12-18-leave-return/mutations.md <изменённые файлы>`.

## Что сдать

- `CI=true bun run check` — pass; время и число тестов.
- Отклонения, убыль тестов — списком.
- Коммиты в `leave-return`, сообщения на русском, `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push нет.
- Отчёт — разделом «Сдача исполнителя Ф3» в конце файла; менеджеру — коротко.

## Стоп и вопрос менеджеру

- Текст сверх образцов, сдвиг снимков сверх SC.
- Шаги у ушедшего в наборе; другое поле или миграция.
- Новая связь модулей (кроме подписки реакций `peer-review` выше).
- `node_modules` не править; деструктивный git — нет; `data/` — не трогать.
