<!-- dmg-core docs gen — не править -->

# 🚪 Ты покинул учёбу

Вид: Экран (`screen`) · id: `openSchoolUi/streams/streamLeft`

Прощание после ухода из потока: прогресс сохранён (в наборе — записаться снова можно, пока идёт набор), без основания остаться в группе студентов — строка о выводе из неё; дальше — карточка потока или главное меню.

Код: `platform/ui/src/streams/view-stream/stream-left.screen.ts`, `frontend/streams/logic/src/view-stream/stream-left.scode.ts`, `frontend/streams/chat/src/view-stream/stream-left.view.ts`

## Связи

- → Читает UC: [Основание остаться в группе студентов](../../open-school/stream/getGroupStanding.md), [Поток](../../open-school/stream/getStream.md)
- ← Включает: [Поток](viewStream.md)
- ← Ведёт на экран: [🚪 Покинуть учёбу](streamCard.md#drop)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 2 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="mainMenu"></a>↩️ Главное меню `openSchoolUi/streams/streamLeft/mainMenu` | Возврат в главное меню. | hint: Вернуться в главное меню и выбрать другой раздел |  |
| <a id="toStream"></a>📋 К потоку `openSchoolUi/streams/streamLeft/toStream` | Возврат в карточку потока — для входа по ссылке, когда пути назад нет. | hint: Вернуться к карточке потока | → Ведёт на экран: [Карточка потока](streamCard.md) |

## Свойства

- `hint`: Уход из потока подтверждён
- `examples`: left, leftWithBasis, leftEnrolling, leftSilent

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | нет | Название потока; нет — поток не прочитан |
| `isEnrolling` | boolean | нет | Поток в наборе: хвост — записаться снова; нет — поток не прочитан |
| `streamSilent` | true | нет | Сервис не ответил, какой это поток и идёт ли набор — неизвестно; ответил — нет |
| `leavesGroup` | boolean | нет | Основания остаться в группе студентов нет — строка о выводе из группы; нет поля — основание не прочитано |
| `groupSilent` | true | нет | Сервис не ответил, есть ли основание остаться в группе — неизвестно; ответил — нет |

### `exits`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Открываю главное меню."}]
```
