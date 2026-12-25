<!-- dmg-core docs gen — не править -->

# 🕐 Часовой пояс

Вид: Экран (`screen`) · id: `openSchoolUi/profile/timeZone`

Свой часовой пояс: какой задан — город и смещение от UTC (или что время идёт по зоне школы) и список из десяти городов с отметкой текущего. Строку списка выбирают номером или кнопкой; города нет в списке — зону IANA пишут текстом (`Europe/Berlin`), неизвестное имя получает замечание над видом экрана и человек остаётся на экране. После выбора экран остаётся, строка «Сейчас» обновляется.

Код: `platform/ui/src/profile/edit-profile/time-zone.screen.ts`, `frontend/profile/logic/src/edit-profile/time-zone.scode.ts`, `frontend/profile/chat/src/edit-profile/time-zone.view.ts`

## Связи

- → Читает UC: [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Часовой пояс](editProfile.md)
- ← Ведёт на экран: [🕐 Часовой пояс](profile.md#timeZone)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 2 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="pick"></a>Выбрать город `openSchoolUi/profile/timeZone/pick` | Человек выбирает город списка — его зона становится зоной показа дат и времени; экран остаётся. | hint: Нажми номер города — даты и время покажу по его времени; input: { timeZone: "Asia/Oral" \| "Asia/Aqtau" \| "Asia/Almaty" \| "Europe/Moscow" \| "Asia/Yekaterinburg" \| "Asia/Tashkent" \| "Asia/Bishkek" \| "Europe/Kyiv" \| "Europe/Berlin" \| "UTC" } | → Вызывает UC: [Сменить часовой пояс](../../open-school/user/setTimeZone.md) (внешний модуль) |
| <a id="write"></a>✍️ Своя зона `openSchoolUi/profile/timeZone/write` | Человек пишет имя своей зоны IANA (`Europe/Berlin`, `Asia/Dubai`) — для города вне списка; неизвестное имя получает замечание над видом экрана, экран остаётся. | hint: Твоего города нет в списке — напиши свою зону; input: { timeZone: string } | → Вызывает UC: [Сменить часовой пояс](../../open-school/user/setTimeZone.md) (внешний модуль) |

## Свойства

- `hint`: Выбери город или впиши свою зону — даты покажу по его времени
- `primary`: write
- `examples`: unset, set, custom, list

### `params`

_Полей нет._

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `zones` | object[] (поля — в Def, отпечаток 29e6) | да | Города списка по порядку, у текущей зоны — отметка |
| `school` | object (поля — в Def, отпечаток feb4) | да | Зона школы — по ней идёт время, пока своя зона не задана |
| `timeZone` | string | нет | Часовой пояс человека (IANA); нет — время по зоне школы |
| `zoneLabel` | string | нет | Город зоны для человека; зона вне списка — её имя |
| `zoneOffset` | string | нет | Смещение зоны от UTC сейчас: «UTC+5»; зоны нет — нет |
