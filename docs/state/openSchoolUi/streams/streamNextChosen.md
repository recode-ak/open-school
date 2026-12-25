<!-- dmg-core docs gen — не править -->

# ✅ Выбор записан

Вид: Экран (`screen`) · id: `openSchoolUi/streams/streamNextChosen`

Итог выбора выпускника после потока: записанный выбор и что из него следует — приглашение на следующий модуль или на повтор, срок в группе у «пока не решил». Выбор и исход — своей записи (`GetStudentInStreamUcDef`): без записанного выбора — только строка «выбор не найден».

Код: `platform/ui/src/streams/choose-next/stream-next-chosen.screen.ts`, `frontend/streams/logic/src/choose-next/stream-next-chosen.scode.ts`, `frontend/streams/chat/src/choose-next/stream-next-chosen.view.ts`

## Связи

- → Читает UC: [Модуль](../../open-school/course/getModule.md), [Место модуля в курсе](../../open-school/course/getModulePlace.md), [Поток](../../open-school/stream/getStream.md), [Запись студента в потоке](../../open-school/stream/getStudentInStream.md)
- ← Включает: [Что дальше?](chooseNext.md)
- ← Ведёт на экран: [🤔 Пока не решил](streamNext.md#undecided), [🎯 Хочу учиться дальше](streamNext.md#wantsNext), [🔁 Хочу повторить](streamNext.md#wantsRepeat)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 1 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="toStream"></a>📋 К потоку `openSchoolUi/streams/streamNextChosen/toStream` | Карточка потока: там же можно передумать — «🤔 Что дальше?». | hint: Вернуться к карточке потока; back: true | → Ведёт на экран: [Карточка потока](streamCard.md) |

## Свойства

- `hint`: Что записано и что будет дальше
- `examples`: next, lastModule, repeat, undecided, noChoice

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | да | Название потока |
| `choice` | object (поля — в Def, отпечаток 66d7) | нет |  |
