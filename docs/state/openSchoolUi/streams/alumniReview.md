<!-- dmg-core docs gen — не править -->

# Пересмотр выпускников

Вид: Экран (`screen`) · id: `openSchoolUi/streams/alumniReview`

Выпускники, которые не учатся дольше срока пересмотра школы: список с выбором, «Убрать выбранных» снимает основание, «Оставить выбранных» откладывает следующий вопрос.

Код: `platform/ui/src/streams/review-alumni/alumni-review.screen.ts`, `frontend/streams/logic/src/review-alumni/alumni-review.scode.ts`, `frontend/streams/chat/src/review-alumni/alumni-review.view.ts`

## Связи

- → Читает UC: [Пересмотр выпускников](../../open-school/stream/listAlumniReview.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Пересмотр выпускников](reviewAlumni.md)
- ← Ведёт на экран: [Пора пересмотреть выпускников](alumniReviewDue.md)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 3 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="dismiss"></a>🚪 Убрать выбранных `openSchoolUi/streams/alumniReview/dismiss` | Убирает отмеченных выпускников из группы студентов; вернуться они смогут по ссылке с заявкой. | hint: Вывести отмеченных выпускников из группы студентов; confirm: Убрать выбранных из группы студентов?; confirmDescription: Если других оснований остаться нет, бот исключит их из группы: вернуться они смогут по ссылке с заявкой. | → Вызывает UC: [Убрать выпускников из группы](../../open-school/stream/dismissAlumni.md) |
| <a id="keep"></a>✅ Оставить выбранных `openSchoolUi/streams/alumniReview/keep` | Оставляет отмеченных выпускников в группе: следующий вопрос о них — через срок пересмотра. | hint: Оставить отмеченных выпускников в группе студентов | → Вызывает UC: [Оставить выпускников в группе](../../open-school/stream/keepAlumni.md) |
| <a id="mainMenu"></a>↩️ Главное меню `openSchoolUi/streams/alumniReview/mainMenu` | Возврат в главное меню. | hint: Вернуться к общему входу |  |

## Свойства

- `hint`: Реши, кто остаётся в группе студентов
- `examples`: list, selected, empty, full, long

### `params`

_Полей нет._

Незнакомые поля — отказ.

### `state`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `selected` | string (uuid)[] | да | Отмеченные выпускники |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `reviewMonths` | integer | да | Срок пересмотра школы, месяцев |
| `alumni` | object[] (поля — в Def, отпечаток 7505) | да | Выпускники на пересмотр, давние первыми |

### `locals`

```json
[{"name":"toggle","label":"☑️ Отметить выпускника","description":"Добавляет выпускника в выбор или убирает из него.","input":{"type":"object","properties":{"userId":{"type":"string","format":"uuid","description":"Идентификатор выпускника"}},"required":["userId"],"$schema":"http://json-schema.org/draft-07/schema#"}},{"name":"selectAll","label":"☑️ Отметить всех","description":"Отмечает всех выпускников списка."}]
```

### `exits`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Открываю главное меню."}]
```
