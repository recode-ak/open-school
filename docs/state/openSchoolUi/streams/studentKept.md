<!-- dmg-core docs gen — не править -->

# Ментор оставил в потоке

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/studentKept`

Студенту сообщают, что ментор оставил его в потоке, хотя учёба стоит: название потока (не прочиталось — без него) и «если что-то мешает — скажи ему»; ссылка «▶️ К учёбе» — шаг занятия текущего шага, без него — «Моя учёба».

Код: `platform/ui/src/streams/keep-student/student-kept.notification.ts`, `frontend/streams/logic/src/keep-student/student-kept.ncode.ts`, `frontend/streams/chat/src/keep-student/student-kept.view.ts`

## Получатели

из payload события, поля `userId`

## Связи

- → Ведёт на экран: [🎓 Моя учёба](../learning/studyHub.md), [Шаг занятия](../learning/studyStep.md)
- → Уведомляется событием: [Ментор оставил студента в потоке](../../open-school/stream/events.md#student/mentorKept)
- → Читает UC: [Поток](../../open-school/stream/getStream.md), [Простой студента](../../open-school/stream/getStudentIdle.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: withStep, toHub, long

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | нет | Название потока |
| `next` | object (поля — в Def) | нет | Адрес текущего шага — ссылка на шаг занятия; нет — ссылка на «Моя учёба» |

### `linkLabels`

```json
{"openSchoolUi/learning/studyStep":"▶️ К учёбе","openSchoolUi/learning/studyHub":"▶️ К учёбе"}
```
