<!-- dmg-core docs gen — не править -->

# 📒 Записи в polis

Вид: Экран (`screen`) · id: `openSchoolUi/streams/streamRecords`

Записи полиса потока за год, по пять на странице, свежие сверху: день, кто записал (итог дня — школа), слова; стёртые и скрытые автором — словами. У итога дня школы — «Стереть» с подтверждением: после него запись «ждёт стирания». polis не отвечает — вместо записей «[данные не получены]». Только ментору потока.

Код: `platform/ui/src/streams/view-stream/stream-records.screen.ts`, `frontend/streams/logic/src/view-stream/stream-records.scode.ts`, `frontend/streams/chat/src/view-stream/stream-records.view.ts`

## Связи

- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Записи потока в polis](../../open-school/stream/listStreamRecords.md)
- ← Включает: [Поток](viewStream.md)
- ← Ведёт на экран: [📒 Записи в polis](streamCard.md#records)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 4 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="erase"></a>🗑 Стереть `openSchoolUi/streams/streamRecords/erase` | Просит стереть итог дня из polis: слова стирает ночное задание, до тех пор запись «ждёт стирания». | hint: Стереть слова записи из polis; input: { day: string (date) }; confirm: ⚠️ Стереть эту запись из polis?; confirmDescription: Слова сотрутся, вернуть их нельзя. День останется, а в резервных копиях слова проживут до полугода. | → Вызывает UC: [Стереть запись потока в polis](../../open-school/stream/eraseStreamRecord.md) |
| <a id="next"></a>След. ▶️ `openSchoolUi/streams/streamRecords/next` | Следующая страница: записи старше. | hint: Показать более ранние записи |  |
| <a id="prev"></a>◀️ Пред. `openSchoolUi/streams/streamRecords/prev` | Предыдущая страница: записи новее. | hint: Вернуться к более новым записям |  |
| <a id="toStream"></a>⬅️ К потоку `openSchoolUi/streams/streamRecords/toStream` | Возврат в карточку потока. | hint: Вернуться к карточке потока | → Ведёт на экран: [Карточка потока](streamCard.md) |

## Свойства

- `hint`: Что школа записала о потоке — и что стереть
- `examples`: list, erasing, empty, silent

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
| `records` | object[] (поля — в Def, отпечаток b868) | да | Записи показанной страницы, свежие сверху |
| `erasable` | object[] (поля — в Def, отпечаток 2cd3) | да | Записи страницы, которые можно стереть |
| `page` | integer | да | Номер страницы, с нуля |
| `pages` | integer | да | Число страниц, не меньше одной |
| `unknown` | true | нет | Сервис не ответил, записи — неизвестно; ответил — нет |

### `notes`

```json
[{"name":"asked","label":"⏳ Сотру в течение десяти минут.","description":"После «Стереть»: просьба принята, список перечитан."}]
```
