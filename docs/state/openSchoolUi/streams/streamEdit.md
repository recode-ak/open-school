<!-- dmg-core docs gen — не править -->

# ✏️ Изменить поток

Вид: Экран (`screen`) · id: `openSchoolUi/streams/streamEdit`

Что можно изменить в потоке и как: «Описание» — название, место, описание, цель, результат, правила, аудитория и «Дополнительно»; «Дата старта» — только пока идёт набор, «Кодовое слово» — пока поток идёт (иначе форма отключена с причиной); «Убрать слово» — снимает заданное слово после подтверждения; «Срок без занятий» — экран срока, пока поток не завершён (иначе кнопка отключена с причиной). Данные — `GetStreamUcDef` (поля, права, версия) и слово `GetStreamEnrollmentKeyUcDef`; после правки — карточка потока.

Код: `platform/ui/src/streams/view-stream/stream-edit.screen.ts`, `frontend/streams/logic/src/view-stream/stream-edit.scode.ts`, `frontend/streams/chat/src/view-stream/stream-edit.view.ts`

## Связи

- → Перехватывает ошибку: `dmg-core/SERVER_INTERNAL` (form: true), `dmg-core/SERVICE_UNAVAILABLE` (form: true), [Поток в архиве — его не меняют](../../open-school/stream/errors.md#stream/STREAM_ARCHIVED_READONLY), [Набор закрыт — дату старта больше не поменять](../../open-school/stream/errors.md#stream/STREAM_ENROLLMENT_FIELDS_LOCKED), [Поток завершён — кодовое слово больше не меняют](../../open-school/stream/errors.md#stream/STREAM_ENROLLMENT_KEY_CLOSED), [Время старта уже прошло — укажи дату и время позже текущих](../../open-school/stream/errors.md#stream/STREAM_START_IN_PAST) (field: startDate), [Поток с таким названием уже есть. Выбери другое название.](../../open-school/stream/errors.md#stream/STREAM_TITLE_TAKEN) (field: title)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Кодовое слово потока](../../open-school/stream/getStreamEnrollmentKey.md)
- ← Включает: [Поток](viewStream.md)
- ← Ведёт на экран: [✏️ Изменить](streamCard.md#edit), [✍️ Новый срок](streamIdleTerm.md#write)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 6 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="clearKey"></a>🗑️ Убрать слово `openSchoolUi/streams/streamEdit/clearKey` | Убирает кодовое слово потока после подтверждения; пока поток в наборе или идёт, после завершения — отключена. Слово больше не понадобится при записи. | hint: Убрать кодовое слово — оно больше не понадобится при записи; confirm: Убрать кодовое слово?; confirmDescription: Слово больше не понадобится при записи. | → Вызывает UC: [Изменить поток](../../open-school/stream/editStream.md)<br>→ Ведёт на экран: [Карточка потока](streamCard.md) |
| <a id="editDescription"></a>✏️ Описание `openSchoolUi/streams/streamEdit/editDescription` | Правка названия, места и текстов потока: описание, цель, результат, правила, аудитория, дополнительно. | hint: Название, место, описание, цель, результат, правила, аудитория и «Дополнительно»; input: { title: string, venue: string \| null, description: string, goal: string \| null, result: string \| null, rules: string \| null, targetAudience: string \| null, additional: string \| null } | → Вызывает UC: [Изменить поток](../../open-school/stream/editStream.md)<br>→ Ведёт на экран: [Карточка потока](streamCard.md) |
| <a id="editIdleTerm"></a>✏️ Срок без занятий `openSchoolUi/streams/streamEdit/editIdleTerm` | Экран срока без занятий потока: через сколько дней молчания студенту — предупреждение, а затем запись «перестал учиться»; пока поток в наборе или идёт, после завершения — отключена с причиной. | hint: Через сколько дней молчания — предупреждение и запись «перестал учиться» | → Ведёт на экран: [✏️ Срок без занятий](streamIdleTerm.md) |
| <a id="editKey"></a>✏️ Кодовое слово `openSchoolUi/streams/streamEdit/editKey` | Правка кодового слова потока; пока идёт набор и пока поток идёт, после завершения — отключена. | hint: Кодовое слово — пока поток идёт; input: { enrollmentKey: string \| null } | → Вызывает UC: [Изменить поток](../../open-school/stream/editStream.md)<br>→ Ведёт на экран: [Карточка потока](streamCard.md) |
| <a id="editStart"></a>✏️ Дата старта `openSchoolUi/streams/streamEdit/editStart` | Правка даты и времени старта потока; только пока идёт набор. | hint: Дата и время старта — пока идёт набор; input: { startDate: string (date-time) } | → Вызывает UC: [Изменить поток](../../open-school/stream/editStream.md)<br>→ Ведёт на экран: [Карточка потока](streamCard.md) |
| <a id="toCard"></a>⬅️ К потоку `openSchoolUi/streams/streamEdit/toCard` | Карточка потока без правки. | hint: Вернуться к карточке потока | → Ведёт на экран: [Карточка потока](streamCard.md) |

## Свойства

- `hint`: Изменить описание, дату старта, кодовое слово или срок без занятий потока
- `examples`: enrolling, started, completed

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `title` | string | да | Название потока |  |
| `description` | string | да | Описание потока; обрезку по лимиту делает представление |  |
| `startDate` | integer | да | Момент старта потока; представление показывает дату и время по зоне места |  |
| `venue` | string | нет | Место встречи: адрес или ссылка; не указано — строки нет |  |
| `goal` | string | нет | Цель обучения потока |  |
| `result` | string | нет | Результат обучения потока |  |
| `rules` | string | нет | Правила прохождения потока |  |
| `targetAudience` | string | нет | Целевая аудитория потока |  |
| `additional` | string | нет | Дополнительная информация потока |  |
| `enrollmentKey` | string | нет | Кодовое слово потока; читает только вправе править, иначе поля нет | чувствительное |
| `canEditDescription` | boolean | да | Человек вправе править тексты потока и поток не в архиве — доступно «✏️ Описание» |  |
| `canEditEnrollment` | boolean | да | Человек вправе править кодовое слово, поток в наборе или идёт — доступно «✏️ Кодовое слово»; дата старта — только в наборе |  |
| `isEnrolling` | boolean | да | Поток в наборе: записаться можно сразу |  |
| `version` | integer | да | Версия потока: форма правки несёт её в `editStream` |  |

### `notes`

```json
[{"name":"unsure","label":"{reason}","description":"Ответ «Убрать слово» потерян: убрано ли слово, неизвестно. Экран перечитан, проверить — на карточке потока.","data":{"type":"object","properties":{"reason":{"type":"string","description":"Что случилось и где посмотреть, изменился ли поток"}},"required":["reason"],"$schema":"http://json-schema.org/draft-07/schema#"}}]
```
