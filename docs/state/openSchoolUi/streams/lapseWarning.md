<!-- dmg-core docs gen — не править -->

# Скоро запишем «перестал учиться»

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/lapseWarning`

Студенту сообщают, что он не занимается в потоке срок без занятий (после паузы в простое — «не считая паузы по …»): через 2 дня узнает ментор, ещё через 2 — запишем, что он перестал учиться; отдельным абзацем — продолжить можно в новом потоке. Ссылки — «▶️ К учёбе» (шаг занятия текущего шага, без него — «Моя учёба») и «🚪 Покинуть учёбу» (карточка потока с подтверждением ухода).

Код: `platform/ui/src/streams/manage-stream/lapse-warning.notification.ts`, `frontend/streams/logic/src/manage-stream/lapse-warning.ncode.ts`, `frontend/streams/chat/src/manage-stream/lapse-warning.view.ts`

## Получатели

из payload события, поля `userId`

## Связи

- → Ведёт на экран: [🎓 Моя учёба](../learning/studyHub.md), [Шаг занятия](../learning/studyStep.md), [Карточка потока](streamCard.md)
- → Уведомляется событием: [Студенту: скоро запишем «перестал учиться»](../../open-school/stream/events.md#student/lapseWarning)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Простой студента](../../open-school/stream/getStudentIdle.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: withStep, afterPause, toHub, long

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | нет | Название потока |
| `days` | integer | да | Полных дней без занятий |
| `pauseLastDay` | string | нет | Последний день паузы, кончившейся сроком в этом простое — ГГГГ-ММ-ДД дня школы; не было — нет: «не считая паузы по …» |
| `next` | object (поля — в Def) | нет | Адрес текущего шага — ссылка на шаг занятия; нет — ссылка на «Моя учёба» |

### `linkLabels`

```json
{"openSchoolUi/learning/studyStep":"▶️ К учёбе","openSchoolUi/learning/studyHub":"▶️ К учёбе","openSchoolUi/streams/streamCard":"🚪 Покинуть учёбу"}
```
