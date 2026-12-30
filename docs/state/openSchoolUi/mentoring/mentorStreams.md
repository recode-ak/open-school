<!-- dmg-core docs gen — не править -->

# 📋 Мои потоки

Вид: Экран (`screen`) · id: `openSchoolUi/mentoring/mentorStreams`

Потоки, которые человек ведёт как ментор: значок статуса и название в строке, фильтр одним выбором («набор и идёт» по умолчанию, завершённые, архив, все) и листание по 8. Строка открывает карточку потока, «➕ Создать поток» — мастер нового потока, виден ментору школы. «✍️ Написать отзывы» — когда открыт круг отзывов, где человек ментор; сервис отзывов не ответил — двери нет, а под списком строка об этом. Чужих потоков в списке нет.

Код: `platform/ui/src/mentoring/my-streams/mentor-streams.screen.ts`, `frontend/mentoring/logic/src/my-streams/mentor-streams.scode.ts`, `frontend/mentoring/chat/src/my-streams/mentor-streams.view.ts`

## Связи

- → Читает UC: [Круги](../../open-school/questionnaires/listRounds.md) (внешний модуль), [Потоки](../../open-school/stream/listStreams.md)
- ← Включает: [Мои потоки](myStreams.md)
- ← Ведёт на экран: [Мои потоки](../agent/agent.md#toStreams), [🛠️ Менторинг](../home/homeMenu.md#mentoring), [📋 Мои потоки](../streams/streamCard.md#myStreams), [📋 Мои потоки](../streams/streamCreate.md#myStreams), [📋 Мои потоки](../streams/streamModulePick.md#myStreams)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 10 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="all"></a>Все `openSchoolUi/mentoring/mentorStreams/all` | Все потоки независимо от статуса; скрыто, когда этот фильтр уже выбран. | hint: Показать все потоки |  |
| <a id="archived"></a>⚫ Архив `openSchoolUi/mentoring/mentorStreams/archived` | Потоки в архиве; скрыто, когда этот фильтр уже выбран. | hint: Показать потоки в архиве |  |
| <a id="completed"></a>🟢 Завершённые `openSchoolUi/mentoring/mentorStreams/completed` | Завершённые потоки; скрыто, когда этот фильтр уже выбран. | hint: Показать завершённые потоки |  |
| <a id="create"></a>➕ Создать поток `openSchoolUi/mentoring/mentorStreams/create` | Мастер нового потока с выбора модуля. | hint: Открыть набор на новый поток | → Ведёт на экран: [📦 Модуль потока](../streams/streamModulePick.md) |
| <a id="live"></a>🔵 Набор и идёт `openSchoolUi/mentoring/mentorStreams/live` | Потоки в наборе и идущие; скрыто, когда этот фильтр уже выбран. | hint: Показать потоки, которые набирают или идут |  |
| <a id="mainMenu"></a>↩️ Главное меню `openSchoolUi/mentoring/mentorStreams/mainMenu` | Возврат в главное меню. | hint: Вернуться в главное меню и выбрать другой раздел |  |
| <a id="next"></a>След. ▶️ `openSchoolUi/mentoring/mentorStreams/next` | Следующая страница списка с тем же фильтром. | hint: Показать следующие потоки |  |
| <a id="open"></a>Открыть поток `openSchoolUi/mentoring/mentorStreams/open` | Карточка потока из строки списка. | hint: Карточка потока: студенты, управление, описание; input: { streamId: string (uuid) } | → Ведёт на экран: [Карточка потока](../streams/streamCard.md) |
| <a id="prev"></a>◀️ Пред. `openSchoolUi/mentoring/mentorStreams/prev` | Предыдущая страница списка с тем же фильтром. | hint: Вернуться к предыдущим потокам |  |
| <a id="writeReviews"></a>✍️ Написать отзывы `openSchoolUi/mentoring/mentorStreams/writeReviews` | Хаб отзывов: открытые окна, где ментор пишет отзывы студентам потока. | hint: Открыто окно отзывов — напиши о студентах своего потока | → Ведёт на экран: [💬 Мои отзывы](../peer-review/reviewHub.md) |

## Свойства

- `hint`: Потоки, которые ты ведёшь
- `examples`: live, completed, all, empty, reviewsSilent, withReviews

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `filter` | "live" \| "completed" \| "archived" \| "all" | нет | Фильтр списка: live — набор и идёт, completed, archived, all; нет — live |
| `page` | integer | нет | Номер страницы, с нуля; нет — первая |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `hasReviews` | boolean | да | Открыт круг отзывов, где человек ментор, — доступна «✍️ Написать отзывы» |
| `reviewsSilent` | true | нет | Сервис не ответил, открыты ли отзывы — неизвестно; ответил — нет |
| `filter` | "live" \| "completed" \| "archived" \| "all" | да | Применённый фильтр: из адреса или live |
| `streams` | object[] (поля — в Def, отпечаток a1f6) | да | Строки показанной страницы в порядке домена; нет потоков — пусто |
| `page` | integer | да | Фактический номер страницы, с нуля |
| `pages` | integer | да | Число страниц списка; не меньше одной |

### `exits`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Открываю главное меню."}]
```
