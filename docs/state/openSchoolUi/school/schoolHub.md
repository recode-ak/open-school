<!-- dmg-core docs gen — не править -->

# Школа

Вид: Экран (`screen`) · id: `openSchoolUi/school/schoolHub`

Визитная карточка школы: описание, менторы; вход в сообщество.

Код: `platform/ui/src/school/explore-school/school-hub.screen.ts`, `frontend/school/logic/src/explore-school/school-hub.scode.ts`, `frontend/school/chat/src/explore-school/school-hub.view.ts`

## Связи

- → Читает UC: [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Знакомство со школой](exploreSchool.md)
- ← Ведёт на экран: [🏫 Школа](../home/homeMenu.md#school)
- ← Ведёт на экран: [Ты больше не в группе студентов](../streams/alumniGroupExcluded.md), [Заявку в группу не приняли](../streams/groupJoinDeclined.md), [Тебя исключили из группы](../streams/groupOutsiderExcluded.md), [Ты больше не в группе студентов](../streams/topicGroupExcluded.md), [Ты больше не в группе студентов](../streams/topicGroupExcludedOnChoice.md)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 6 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="agent"></a>🤖 Как работает агент `openSchoolUi/school/schoolHub/agent` | Кто отвечает на вопросы и куда они уходят. | hint: Кто отвечает на вопросы и куда они уходят | → Ведёт на экран: [Как работает агент](aboutAgent.md) |
| <a id="community"></a>👥 Сообщество `openSchoolUi/school/schoolHub/community` | Что даёт сообщество школы и ссылка на группу. | hint: Что даёт сообщество и как вступить в группу | → Ведёт на экран: [Сообщество школы](schoolCommunity.md) |
| <a id="info"></a>ℹ️ Инфо `openSchoolUi/school/schoolHub/info` | Адрес и контакты школы. | hint: Как нас найти и куда написать | → Ведёт на экран: [О школе](schoolInfo.md) |
| <a id="mainMenu"></a>↩️ Главное меню `openSchoolUi/school/schoolHub/mainMenu` | Возврат в главное меню. |  |  |
| <a id="reviews"></a>💬 Отзывы `openSchoolUi/school/schoolHub/reviews` | Отзывы студентов о менторах школы. | hint: Что студенты думают о менторах и учёбе | → Ведёт на экран: [Отзывы о школе](schoolReviews.md) |
| <a id="streams"></a>📚 Потоки `openSchoolUi/school/schoolHub/streams` | Каталог потоков школы. | hint: Какие потоки идут в школе и на какой можно записаться | → Ведёт на экран: [📚 Потоки курсов](../streams/streamCatalog.md) |

## Свойства

- `examples`: full, noMentors

### `params`

_Полей нет._

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `name` | string | да | Название школы |
| `description` | string | да | Описание школы |
| `mentors` | string[] | да | Имена менторов школы; пусто — строки менторов нет |

### `exits`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Открываю главное меню."}]
```
