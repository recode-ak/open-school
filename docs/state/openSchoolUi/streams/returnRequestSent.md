<!-- dmg-core docs gen — не править -->

# 📨 Просьба отправлена

Вид: Экран (`screen`) · id: `openSchoolUi/streams/returnRequestSent`

Просьба вернуться отправлена ментору: бот напишет, когда он решит; дальше — карточка потока или главное меню.

Код: `platform/ui/src/streams/request-return/return-request-sent.screen.ts`, `frontend/streams/logic/src/request-return/return-request-sent.scode.ts`, `frontend/streams/chat/src/request-return/return-request-sent.view.ts`

## Связи

- → Читает UC: [Поток](../../open-school/stream/getStream.md)
- ← Включает: [Попроситься обратно](requestReturn.md)
- ← Ведёт на экран: [📨 Попроситься обратно](returnRequestConfirm.md#request)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 2 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="mainMenu"></a>↩️ Главное меню `openSchoolUi/streams/returnRequestSent/mainMenu` | Возврат в главное меню. | hint: Вернуться в главное меню и выбрать другой раздел |  |
| <a id="toStream"></a>📋 К потоку `openSchoolUi/streams/returnRequestSent/toStream` | Карточка потока: на ней видно, что просьба ждёт. | hint: Вернуться к карточке потока | → Ведёт на экран: [Карточка потока](streamCard.md) |

## Свойства

- `hint`: Просьба отправлена ментору
- `examples`: sent, sentSilent

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | нет | Название потока |
| `streamSilent` | true | нет | Сервис не ответил, какой это поток — неизвестно; ответил — нет |

### `exits`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Открываю главное меню."}]
```
