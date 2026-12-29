<!-- dmg-core docs gen — не править -->

# 📒 Мои записи в polis

Вид: Экран (`screen`) · id: `openSchoolUi/streams/studentReports`

Записи школы о днях студента на этом потоке за год, по пять на странице, свежие сверху: день, учебный проект, что пройдено; стёртые — словами. У каждой лежащей записи — «Стереть» с подтверждением: после него запись «ждёт стирания». Записи видят все, и гости, — это сказано на экране. Только самому студенту.

Код: `platform/ui/src/streams/view-stream/student-reports.screen.ts`, `frontend/streams/logic/src/view-stream/student-reports.scode.ts`, `frontend/streams/chat/src/view-stream/student-reports.view.ts`

## Связи

- → Перехватывает ошибку: [Такой записи нет](../../open-school/stream/errors.md#student/STUDENT_REPORT_NOT_FOUND)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Запись студента в потоке](../../open-school/stream/getStudentInStream.md), [Записи о своих днях в polis](../../open-school/stream/listStudentReports.md)
- ← Включает: [Поток](viewStream.md)
- ← Ведёт на экран: [📒 Мои записи в polis](streamCard.md#ownReports)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 4 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="erase"></a>🗑 Стереть `openSchoolUi/streams/studentReports/erase` | Просит стереть запись о своём дне из polis: слова стирает задание, до тех пор запись «ждёт стирания». | hint: Стереть слова записи из polis; input: { id: string (uuid) }; confirm: ⚠️ Стереть эту запись из polis?; confirmDescription: Слова сотрутся, вернуть их нельзя. День останется, а в резервных копиях слова могут храниться до двух лет. | → Вызывает UC: [Стереть запись о своём дне в polis](../../open-school/stream/eraseStudentReport.md) |
| <a id="next"></a>След. ▶️ `openSchoolUi/streams/studentReports/next` | Следующая страница: записи старше. | hint: Показать более ранние записи |  |
| <a id="prev"></a>◀️ Пред. `openSchoolUi/streams/studentReports/prev` | Предыдущая страница: записи новее. | hint: Вернуться к более новым записям |  |
| <a id="toStream"></a>⬅️ К потоку `openSchoolUi/streams/studentReports/toStream` | Возврат в карточку потока. | hint: Вернуться к карточке потока | → Ведёт на экран: [Карточка потока](streamCard.md) |

## Свойства

- `hint`: Что школа записала о твоих днях — и что стереть
- `examples`: list, erasing, empty

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |
| `page` | integer | нет | Номер страницы, с нуля; нет — первая |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | да | Название потока |
| `studentId` | string (uuid) | да | Идентификатор своей записи в потоке |
| `records` | object[] (поля — в Def, отпечаток cb70) | да | Записи показанной страницы, свежие сверху |
| `erasable` | object[] (поля — в Def, отпечаток 616a) | да | Записи страницы, которые можно стереть |
| `page` | integer | да | Номер страницы, с нуля |
| `pages` | integer | да | Число страниц, не меньше одной |

### `notes`

```json
[{"name":"asked","label":"⏳ Слова сотрутся в ближайшие десять минут. Если polis не отвечает — позже.","description":"После «Стереть»: просьба принята, список перечитан."}]
```
