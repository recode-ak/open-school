<!-- dmg-core docs gen — не править -->

# Скоро запишем «перестал учиться»

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/lapseWarning`

Студенту сообщают, что он не занимается в потоке срок без занятий (после паузы в простое — «не считая паузы по …»): через 2 дня узнает ментор, ещё через 2 — запишем, что он перестал учиться; пока пауза осталась в потоке — «можно взять паузу» (в день после паузы — «можно продлить паузу») и остаток; отдельным абзацем — продолжить можно в новом потоке. Ссылки — «▶️ К учёбе» (шаг занятия текущего шага, без него — «Моя учёба»), «⏸ Пауза» (экран срока паузы, пока она осталась; в день после паузы он открывается продлением) и «🚪 Покинуть учёбу» (карточка потока с подтверждением ухода).

Код: `platform/ui/src/streams/manage-stream/lapse-warning.notification.ts`, `frontend/streams/logic/src/manage-stream/lapse-warning.ncode.ts`, `frontend/streams/chat/src/manage-stream/lapse-warning.view.ts`

## Получатели

из payload события, поля `userId`

## Связи

- → Ведёт на экран: [⏸ Пауза](../learning/pauseTerm.md), [🎓 Моя учёба](../learning/studyHub.md), [Шаг занятия](../learning/studyStep.md), [Карточка потока](streamCard.md)
- → Уведомляется событием: [Студенту: скоро запишем «перестал учиться»](../../open-school/stream/events.md#student/lapseWarning)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Простой студента](../../open-school/stream/getStudentIdle.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: withStep, afterPause, pause, pauseExtend, toHub, long

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | нет | Название потока |
| `days` | integer | да | Полных дней без занятий |
| `pauseLastDay` | string | нет | Последний день паузы, кончившейся сроком в этом простое — ГГГГ-ММ-ДД дня школы; не было — нет: «не считая паузы по …» |
| `pause` | object (поля — в Def, отпечаток f595) | нет | Пауза в потоке осталась — строка о ней и ссылка «⏸ Пауза»; нет или простой не прочитан — ни строки, ни ссылки |
| `next` | object (поля — в Def, отпечаток 4bb9) | нет | Адрес текущего шага — ссылка на шаг занятия; нет — ссылка на «Моя учёба» |

### `linkLabels`

```json
{"openSchoolUi/learning/studyStep":"▶️ К учёбе","openSchoolUi/learning/studyHub":"▶️ К учёбе","openSchoolUi/learning/pauseTerm":"⏸ Пауза","openSchoolUi/streams/streamCard":"🚪 Покинуть учёбу"}
```
