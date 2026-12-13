# Бриф Ф2. «Участники без основания»: пара у строки и строки итога

## 1. Цель и режим

У каждого человека `[🚪 Исключить: Имя] [✅ Оставить]` одним рядом (D-UI-177); после решения — заметка экрана с именем (D-UI-175), при «уже решено» — своя заметка. Режим — дефект.

## 2. Границы

- Экран `openSchoolUi/streams/groupOutsiders` (`bunx dmg-core show groupOutsiders`): Def `platform/ui/src/streams/review-outsiders/group-outsiders.screen.ts`, схема строки `platform/ui/src/streams/shared/student-group-data.ts`, код `frontend/streams/logic/src/review-outsiders/group-outsiders.scode.ts`, представление `frontend/streams/chat/src/review-outsiders/group-outsiders.view.ts` (только комментарий).
- Вне фазы: карточки «Моих задач» (их `keep`, `exclude`, строки итога), тексты экрана, подтверждения.

## 3. Было → станет

| Где | Было | Станет |
|---|---|---|
| данные | `outsiders[]` + `keepRows[]` (те же люди) | `outsiders[]`, у строки `keepLabel: '✅ Оставить'` |
| `keep.row` | `{ list: 'keepRows', key: 'participantId', label: 'label' }` | `{ list: 'outsiders', key: 'participantId', label: 'keepLabel' }` |
| кнопки | группы: все «Исключить», потом все «Оставить: Имя» | пара в ряду у строки (ставит пакет, `pair:outsiders#n`) |
| `done` обоих действий | `GroupOutsidersScreenDef.at({})` | `{ to: …at({}), note: notes.excluded / kept.with({ name }) }` |
| `caught` (`NOT_OUTSIDER`, `NOT_FOUND`, `HAS_BASIS`) | `…at({})` молча | `{ to: …at({}), note: notes.alreadyDecided.with({ name }) }` |
| `GroupOutsiderKeepRow` | есть | удалён |

## 4. Что уже есть

- Образцы пакета: заметка и `caught` с заметкой — `taskList.completeSelected` (`node_modules/dmg-ui/packages/example/src/frontend/todo/logic/shared/task-list.scode.ts`, Def — `node_modules/dmg-ui/packages/example/src/platform/ui/todo/shared/task-list.screen.ts`, `notes`); пара — `taskList.complete` (`row.label: 'completeLabel'`).
- Контекст шага несёт `data` и `input` (`node_modules/dmg-ui/packages/core/src/screen/screen-code.types.ts:109`) — имя берём из строки показанного вида, без чтения.
- Подпись без имени — `NO_NAME` кода экрана («без имени»).
- Тексты строк итога — те же слова, что строка итога на карточке «Моих задач» (`frontend/tasks/chat/src/view-my-tasks/my-tasks.view.ts:107`); общий источник не заводим — Т3 переводит карточки на заметки и сведёт.
- Долг: DISC-OS-42 закрывается, DISC-OS-41 — третий случай (запись — при закрытии работы).

## 5. Контракты

Def экрана:

```
notes: {
  excluded:       { label: '🚪 Участник исключён из группы студентов: {name}.', description, data: { name } },
  kept:           { label: '✅ Участник оставлен в группе студентов: {name}.', description, data: { name } },
  alreadyDecided: { label: 'ℹ️ Решать уже не нужно: {name} — решение уже принято, человек вышел из группы или теперь учится.', description, data: { name } },
}
```

`name` — `v.pipe(v.string(), v.description('Имя участника из строки списка; профиля нет — «без имени»'))`. `GroupOutsiderRow.keepLabel` — строка с описанием «Подпись второй кнопки строки — «✅ Оставить»». Описание экрана и действия `keep` — без слов о втором списке; комментарий Def — без «обход, DISC-OS-42».

## 7. Случаи

Код экрана (`group-outsiders.scode.test.ts`, уровень — исполнение экрана `RuntimeKit`):

1. Данные: строки с `keepLabel: '✅ Оставить'`, `keepRows` нет; пустой список — `{ outsiders: [] }`.
2. `exclude` с подтверждением → исход `stayed` с `note` «🚪 Участник исключён из группы студентов: <имя второго>.»; строка исчезла.
3. `keep` → `note` «✅ Участник оставлен в группе студентов: <имя>.».
4. Профиля нет → в заметке «без имени».
5. `NOT_OUTSIDER` перехвачен (у `exclude` и `keep`) → `note` «ℹ️ Решать уже не нужно: <имя> — …».
6. `ACCESS_DENIED` — прежний отказ, заметки нет (как было).

Превью бота (`runners/bot/src/ui/open-school-bot.preview.test.ts`): снимки `groupOutsiders list`, `closedChat`, `long` — пара в ряду; тест «у каждой строки свой вариант exclude» — дописать: у каждой строки свой `keep` с тем же `participantId`.

e2e `streams-group.e2e.test.ts:564` — дописать: после «Да» организатор видит «🚪 Участник исключён из группы студентов: Аскар.».

Не проверяем повторно: раскладку пары и ключ ряда — пакет (D-UI-177); подстановку `{name}` — пакет и UI-44.

## 8. Критерии приёмки фазы

spec 5, 6. `git grep -n keepRows -- platform frontend runners` — пусто; `arch:check` (UI-38, UI-44) — без нарушений; гейт фазы зелёный.

## 9. Документы

`docs/state/` — `bun run docs:gen`. Концепция модуля потоков — проверить упоминание групп кнопок: `git grep -n "Оставить" -- platform/ui/docs`.

## 12. Комнаты

В комнате брифа; ритм — по одному (заметки — новое для школы).

## 13. Риски

Заметка в беседе затирается первым изменившимся показом (D-UI-175, «Цена»); у экрана нет `refresh` — перечитывание идёт только по действию, заметка живёт до следующего нажатия.

## Вердикты

- **tech-lead:** согласен — контракты и образец названы.
- **test-designer:** согласен — случаи 1–6 покрывают spec 5, 6.

## 14. Сдача

**Статус:** готово (комната брифа).

**Сделано:** `keepRows` и `GroupOutsiderKeepRow` сняты (`git grep -n keepRows -- platform frontend runners` — пусто); у строки `keepLabel`; `keep.row` на `outsiders`; три заметки; код — `decide(note)` с именем из показанной строки (`nameOf`), `caught` — `alreadyDecided`; комментарии Def, кода и представления; `docs/state/` (1 страница).

**Отступлений от брифа нет.** Концепция `platform/ui/docs/tasks.md:29` говорит о карточке «Моих задач» — не затронута.

**Проверки:** до кода — `group-outsiders.scode.test.ts` 8 красных из 19; после — 19 зелёных; превью и e2e группы зелёные после обновления 3 снимков (только кнопки: `[🚪 Исключить: Имя] [✅ Оставить]`); гейт фазы — зелёный, 27,1 с.

**Крайние случаи:** профиля нет («без имени» в заметке) — тест; отказ политики — прежний, без заметки; пустой список — данных без строк. `HAS_BASIS`, `NOT_FOUND` идут той же веткой `caught`, что `NOT_OUTSIDER` (одна функция), отдельных тестов нет — ветка одна. **Лишних тестов** нет; удалённых тестов нет (ожидания по `keepRows` переписаны на `keepLabel`).

**Сомнения ревьюеру:** `nameOf` и `decide` — свободные функции рядом с прежней свободной `whileListed` (так устроен файл); класс ради двух строк — без выгоды. Тексты строк итога повторяют строки карточки «Моих задач» (`frontend/tasks/chat/src/view-my-tasks/my-tasks.view.ts:107`) — общий источник даст Т3.

**Хвосты:** нет.
