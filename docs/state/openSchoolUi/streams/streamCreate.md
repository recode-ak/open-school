<!-- dmg-core docs gen — не править -->

# 📝 Новый поток

Вид: Экран (`screen`) · id: `openSchoolUi/streams/streamCreate`

Форма нового потока по модулю: название, дата и время старта, место и кодовое слово; остальное поток берёт из модуля.

Код: `platform/ui/src/streams/new-stream/stream-create.screen.ts`, `frontend/streams/logic/src/new-stream/stream-create.scode.ts`, `frontend/streams/chat/src/new-stream/stream-create.view.ts`

## Связи

- → Перехватывает ошибку: `dmg-core/SERVER_INTERNAL` (form: true), `dmg-core/SERVICE_UNAVAILABLE` (form: true), [Время старта уже прошло — укажи дату и время позже текущих](../../open-school/stream/errors.md#stream/STREAM_START_IN_PAST) (field: startDate), [Поток с таким названием уже есть. Выбери другое название.](../../open-school/stream/errors.md#stream/STREAM_TITLE_TAKEN) (field: title)
- → Читает UC: [Модуль](../../open-school/course/getModule.md), [Номер следующего потока](../../open-school/stream/getNextStreamNumber.md)
- ← Включает: [Новый поток](newStream.md)
- ← Ведёт на экран: [Выбрать модуль](streamModulePick.md#pick)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 3 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="create"></a>📝 Создать поток `openSchoolUi/streams/streamCreate/create` | Создаёт поток в наборе по модулю; название по умолчанию — «модуль - номер», поля модуля переносятся без вопроса. | hint: Название, старт, место и кодовое слово — остальное возьму из модуля; input: { title: string, startDate: string (date-time), venue: string, enrollmentKey: string } | → Вызывает UC: [Создать поток](../../open-school/stream/createStream.md)<br>→ Ведёт на экран: [Карточка потока](streamCard.md) |
| <a id="myStreams"></a>📋 Мои потоки `openSchoolUi/streams/streamCreate/myStreams` | Список потоков ментора. | hint: Вернуться к списку своих потоков | → Ведёт на экран: [📋 Мои потоки](../mentoring/mentorStreams.md) |
| <a id="otherModule"></a>⬅️ Другой модуль `openSchoolUi/streams/streamCreate/otherModule` | Возврат к выбору модуля; введённое пропадает. | hint: Выбрать другой модуль — введённое пропадёт | → Ведёт на экран: [📦 Модуль потока](streamModulePick.md) |

## Свойства

- `hint`: Название, старт, место и кодовое слово — остальное из модуля
- `primary`: create
- `examples`: full, bare

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `moduleId` | string (uuid) | да | Идентификатор модуля потока |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `moduleTitle` | string | да | Название модуля потока |
| `nextNumber` | integer | да | Номер, который школа выдаст следующему потоку |
| `description` | string | да | Описание модуля — описание потока |
| `goal` | string | нет | Цель модуля |
| `result` | string | нет | Результат модуля |
| `rules` | string | нет | Правила модуля |
| `targetAudience` | string | нет | Аудитория модуля |
| `additional` | string | нет | Дополнительная информация модуля |
