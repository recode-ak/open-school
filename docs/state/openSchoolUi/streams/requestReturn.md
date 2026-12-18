<!-- dmg-core docs gen — не править -->

# Попроситься обратно

Вид: Сторис (`story`) · id: `openSchoolUi/streams/requestReturn`

Ушедший из идущего потока просится обратно без письма ментору: подтверждает просьбу и видит, что она отправлена; ментор примет — продолжит с того же шага.

Код: `platform/ui/src/streams/request-return/request-return.story.ts`

## Вход

- Старт: [↩️ Попроситься обратно?](returnRequestConfirm.md)
- Уведомление [Ты перестал учиться](studentLapsed.md), событие [Студент ушёл с учёбы](../../open-school/stream/events.md#student/abandoned) → [↩️ Попроситься обратно?](returnRequestConfirm.md)
- Действие [↩️ Попроситься обратно](streamCard.md#askReturn) на экране [Карточка потока](streamCard.md) → [↩️ Попроситься обратно?](returnRequestConfirm.md)

## Переходы

- [↩️ Попроситься обратно?](returnRequestConfirm.md) → [📨 Просьба отправлена](returnRequestSent.md) (↩️ Попроситься обратно), [Карточка потока](streamCard.md) (📋 К потоку)
- [📨 Просьба отправлена](returnRequestSent.md) → [Карточка потока](streamCard.md) (📋 К потоку)

## Связи

- → Включает: [↩️ Попроситься обратно?](returnRequestConfirm.md), [📨 Просьба отправлена](returnRequestSent.md)
- → Ведёт в сторис: [Поток](viewStream.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Поток](viewStream.md)

## Свойства

- `hint`: Попроситься обратно в свой поток
- `callers`: user
- `goal`: чтобы вернуться в свой поток без письма ментору

### `outcomes`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Просьба отправлена, человек открывает главное меню.","exits":[{"screen":"openSchoolUi/streams/returnRequestSent","exit":"mainMenu"}],"after":"home"}]
```
