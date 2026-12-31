<!-- dmg-core docs gen — не править -->

# 💬 Мои отзывы

Вид: Экран (`screen`) · id: `openSchoolUi/peer-review/reviewHub`

Открытые окна отзывов человека: о чьей учёбе, до какого часа и ответил ли.

## Связи

- → Читает UC: [Круги](../../open-school/questionnaires/listRounds.md) (внешний модуль), [Потоки](../../open-school/stream/listStreams.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Отзывы](writeReviews.md)
- ← Ведёт на экран: [✍️ Написать отзывы](../learning/studyHub.md#writeReviews), [✍️ Написать отзывы](../mentoring/mentorStreams.md#writeReviews), [↩️ Мои отзывы](reviewCampaign.md#hub), [↩️ Мои отзывы](reviewGuide.md#hub), [↩️ Мои отзывы](reviewInput.md#hub), [✍️ Написать отзыв](index.md#roundEndedTask/write), [✍️ Написать отзыв](index.md#roundLeftTask/write)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 4 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="mainMenu"></a>↩️ Главное меню `openSchoolUi/peer-review/reviewHub/mainMenu` | Возврат в главное меню. | hint: Вернуться в главное меню |  |
| <a id="next"></a>След. ▶️ `openSchoolUi/peer-review/reviewHub/next` | Следующая страница. | hint: Показать следующие окна |  |
| <a id="open"></a>Открыть окно `openSchoolUi/peer-review/reviewHub/open` | Окно из строки: о ком написано и о ком ещё можно. | hint: Откроется окно отзывов; input: { campaignId: string (uuid) } | → Ведёт на экран: [Окно отзывов](reviewCampaign.md) |
| <a id="prev"></a>◀️ Пред. `openSchoolUi/peer-review/reviewHub/prev` | Предыдущая страница. | hint: Вернуться к предыдущим окнам |  |

## Свойства

- `hint`: Выбери окно и напиши отзыв
- `examples`: empty, student, mixed, paged

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `page` | integer | да | Номер страницы, с нуля |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `page` | integer | да | Номер показанной страницы, с нуля |
| `pages` | integer | да | Число страниц; окон нет — одна пустая |
| `cards` | object[] (поля — в Def, отпечаток cd8b) | да | Окна страницы |

### `exits`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Открываю главное меню."}]
```
