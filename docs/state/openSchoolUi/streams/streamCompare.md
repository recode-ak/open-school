<!-- dmg-core docs gen — не править -->

# 📋 Сравнение студентов

Вид: Экран (`screen`) · id: `openSchoolUi/streams/streamCompare`

Таблица студентов потока: значок положения, имя и процент прогресса, заметка — дни без занятий (после паузы в простое — «не считая паузы»), последний день паузы у студента на паузе или ожидание итога; три сортировки (по состоянию, по прогрессу, по последнему занятию), легенда значков показанной страницы, листание по 20 и переключатель выбывших. Кнопок на студента нет, «К студентам» ведёт на карточку. Видят все.

Код: `platform/ui/src/streams/view-stream-students/stream-compare.screen.ts`, `frontend/streams/logic/src/view-stream-students/stream-compare.scode.ts`, `frontend/streams/chat/src/view-stream-students/stream-compare.view.ts`

## Связи

- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Прогресс студентов потока](../../open-school/stream/getStreamProgress.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Студенты потока](viewStreamStudents.md)
- ← Ведёт на экран: [📋 Сравнить всех](studentCard.md#compare)
- ← Ведёт на экран: [Итог дня потока](streamDaySummary.md), [Итог недели потока](streamWeekSummary.md)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 8 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="hideLeft"></a>🙈 Скрыть выбывших `openSchoolUi/streams/streamCompare/hideLeft` | Таблица без выбывших; страница сбрасывается. | hint: Убрать выбывших из таблицы |  |
| <a id="next"></a>След. ▶️ `openSchoolUi/streams/streamCompare/next` | Следующая страница с той же сортировкой и фильтром. | hint: Показать следующих студентов |  |
| <a id="prev"></a>◀️ Пред. `openSchoolUi/streams/streamCompare/prev` | Предыдущая страница с той же сортировкой и фильтром. | hint: Вернуться к предыдущим студентам |  |
| <a id="showLeft"></a>🚪 Показать выбывших `openSchoolUi/streams/streamCompare/showLeft` | Таблица вместе с выбывшими; страница сбрасывается. | hint: Посмотреть и тех, кто выбыл из потока |  |
| <a id="sortActivity"></a>📅 По последнему занятию `openSchoolUi/streams/streamCompare/sortActivity` | Не начавшие и давно не занимавшиеся выше; итоги и выбывшие в конце; текущая сортировка скрыта. | hint: Сначала те, кто давно не занимался |  |
| <a id="sortProgress"></a>📈 По прогрессу `openSchoolUi/streams/streamCompare/sortProgress` | Процент прогресса по убыванию; текущая сортировка скрыта. | hint: Сначала продвинувшиеся дальше всех |  |
| <a id="sortStanding"></a>↕️ По состоянию `openSchoolUi/streams/streamCompare/sortStanding` | Порядок домена; текущая сортировка скрыта. | hint: Сначала тем, кому внимание нужнее |  |
| <a id="toStudents"></a>⬅️ К студентам `openSchoolUi/streams/streamCompare/toStudents` | Возврат к карточке студентов с тем же фильтром. | hint: Вернуться к карточке студента | → Ведёт на экран: [🎓 Карточка студента](studentCard.md) |

## Свойства

- `hint`: Сравни студентов потока в одной таблице
- `examples`: standing, progress, activity, paged, leftShown, longest, allLeft, empty

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `sort` | "standing" \| "progress" \| "activity" | нет | Сортировка: по состоянию (порядок домена), по прогрессу, по последнему занятию; нет — по состоянию |
| `showLeft` | boolean | нет | Показать выбывших студентов; нет — скрыты |
| `page` | integer | нет | Номер страницы, с нуля; нет — первая |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | да | Название потока |
| `summary` | object (поля — в Def, отпечаток 32dc) | да | Сколько студентов в потоке и сколько выбыли, не по фильтру |
| `sort` | "standing" \| "progress" \| "activity" | да | Применённая сортировка |
| `students` | object[] (поля — в Def, отпечаток 9103) | да | Строки показанной страницы в порядке сортировки; пусто — студентов нет или все выбывшие скрыты |
| `legend` | object[] (поля — в Def, отпечаток 8d76) | да | Значки показанной страницы без повторов, в порядке таблицы; слова к ним — представление; строк нет — пусто |
| `page` | integer | да | Фактический номер страницы, с нуля |
| `pages` | integer | да | Число страниц показанного списка; не меньше одной |
