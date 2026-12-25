<!-- dmg-core docs gen — не править -->

# 📨 Попроситься обратно?

Вид: Экран (`screen`) · id: `openSchoolUi/streams/returnRequestConfirm`

Подтверждение просьбы ушедшего вернуться в поток: что будет — ментор решит, примет — продолжишь с того же шага; «Попроситься обратно» шлёт просьбу, «К потоку» — карточка потока.

Код: `platform/ui/src/streams/request-return/return-request-confirm.screen.ts`, `frontend/streams/logic/src/request-return/return-request-confirm.scode.ts`, `frontend/streams/chat/src/request-return/return-request-confirm.view.ts`

## Связи

- → Перехватывает ошибку: [Нельзя вернуть студента: вернуть можно только того, кто покинул учёбу или перестал учиться](../../open-school/stream/errors.md#student/STUDENT_NOT_ABANDONED), [Студент не найден](../../open-school/stream/errors.md#student/STUDENT_NOT_FOUND), [Просьба уже отправлена — ждёт решения ментора](../../open-school/stream/errors.md#student/STUDENT_RETURN_PENDING), [Поток уже не идёт — вернуться в него нельзя](../../open-school/stream/errors.md#student/STUDENT_RETURN_REQUEST_CLOSED), [Ты уже учишься в этом потоке](../../open-school/stream/errors.md#student/STUDENT_STUDYING_THIS_STREAM)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Запись студента в потоке](../../open-school/stream/getStudentInStream.md)
- ← Включает: [Попроситься обратно](requestReturn.md)
- ← Ведёт на экран: [📨 Попроситься обратно](streamCard.md#askReturn)
- ← Ведёт на экран: [Ты перестал учиться](studentLapsed.md)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 2 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="request"></a>📨 Попроситься обратно `openSchoolUi/streams/returnRequestConfirm/request` | Шлёт просьбу вернуться (`requestReturn`): ментору приходит задача, человек видит «Просьба отправлена»; видна у своей ушедшей записи без ждущей просьбы. | hint: Ментор получит просьбу и решит | → Вызывает UC: [Попроситься обратно в поток](../../open-school/stream/requestReturn.md)<br>→ Ведёт на экран: [📨 Просьба отправлена](returnRequestSent.md) |
| <a id="toStream"></a>📋 К потоку `openSchoolUi/streams/returnRequestConfirm/toStream` | Карточка потока — без просьбы. | hint: Вернуться к карточке потока | → Ведёт на экран: [Карточка потока](streamCard.md) |

## Свойства

- `hint`: Ментор получит просьбу и решит
- `primary`: request
- `examples`: confirm, pending, closed, studying

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `studentId` | string (uuid) | нет | Идентификатор своей ушедшей записи без ждущей просьбы в идущем потоке — адрес просьбы; иначе поля нет |
| `pendingAt` | integer | нет | Время подачи своей ждущей просьбы — строка «⏳ Ты попросился обратно…» |
| `closed` | object (поля — в Def, отпечаток 7292) | нет | Поток завершён или в архиве — строка ухода «вернуться нельзя» (SC-4 п. 6) |
| `studying` | boolean | нет | Запись снова учится — «Ты уже учишься в этом потоке» |

### `notes`

```json
[{"name":"pending","label":"Просьба уже отправлена — ждёт решения ментора","description":"Гонка: просьба уже отправлена — кнопка уходит."},{"name":"closed","label":"Поток уже не идёт — вернуться в него нельзя","description":"Гонка: поток завершили, пока человек решал."},{"name":"studying","label":"Ты уже учишься в этом потоке","description":"Гонка: ментор уже вернул человека в поток."}]
```
