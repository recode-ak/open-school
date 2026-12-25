<!-- dmg-core docs gen — не править -->

# 📨 Заявки

Вид: Экран (`screen`) · id: `openSchoolUi/streams/enrollmentRequests`

Ждущие заявки в идущий поток: название потока, число заявок и по 8 строк «имя — дата подачи», давние первыми. Строка открывает заявку, «⬅️ К потоку» — карточку; пустой список — слова «Заявок нет» без автоперехода.

Код: `platform/ui/src/streams/decide-enrollment-request/enrollment-requests.screen.ts`, `frontend/streams/logic/src/decide-enrollment-request/enrollment-requests.scode.ts`, `frontend/streams/chat/src/decide-enrollment-request/enrollment-requests.view.ts`

## Связи

- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Заявки в поток](../../open-school/stream/listEnrollmentRequests.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль)
- ← Включает: [Заявка в поток](decideEnrollmentRequest.md)
- ← Ведёт на экран: [✅ Принять](enrollmentRequest.md#approve), [❌ Отклонить](enrollmentRequest.md#decline), [✅ Принять](returnRequest.md#approve), [❌ Отклонить](returnRequest.md#decline), [📨 Заявки](streamCard.md#requests)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 4 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="next"></a>След. ▶️ `openSchoolUi/streams/enrollmentRequests/next` | Следующая страница списка. | hint: Показать следующие заявки |  |
| <a id="open"></a>Открыть заявку `openSchoolUi/streams/enrollmentRequests/open` | Заявка или просьба вернуться из строки списка: принять или отклонить с причиной; просьба — экран просьбы (сторис `decideReturnRequest`). | hint: Реши, принять ли заявку; input: { studentId: string (uuid) } | → Ведёт на экран: [📨 Заявка в поток](enrollmentRequest.md), [↩️ Просьба вернуться](returnRequest.md) |
| <a id="prev"></a>◀️ Пред. `openSchoolUi/streams/enrollmentRequests/prev` | Предыдущая страница списка. | hint: Вернуться к предыдущим заявкам |  |
| <a id="toStream"></a>⬅️ К потоку `openSchoolUi/streams/enrollmentRequests/toStream` | Возврат на карточку потока. | hint: Вернуться к карточке потока | → Ведёт на экран: [Карточка потока](streamCard.md) |

## Свойства

- `hint`: Кто просится в идущий поток
- `examples`: page1, last, single, withReturn, noName, longest, empty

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
| `total` | integer | да | Всего ждущих заявок в потоке |
| `requests` | object[] (поля — в Def, отпечаток 5fd1) | да | Строки показанной страницы в порядке домена; заявок нет — пусто |
| `page` | integer | да | Фактический номер страницы, с нуля |
| `pages` | integer | да | Число страниц списка; не меньше одной |
