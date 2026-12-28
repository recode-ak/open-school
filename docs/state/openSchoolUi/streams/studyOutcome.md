<!-- dmg-core docs gen — не править -->

# 🎓 Итог по модулю

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/studyOutcome`

Студенту сообщают итог по модулю и ведут в «Что дальше?»: учиться дальше, повторить модуль или пока не решать. Строка — ментор может написать отзыв, пока открыто окно отзывов.

Код: `platform/ui/src/streams/choose-next/study-outcome.notification.ts`, `frontend/streams/logic/src/choose-next/study-outcome.ncode.ts`, `frontend/streams/chat/src/choose-next/study-outcome.view.ts`

## Получатели

из payload события, поля `userId`

## Связи

- → Ведёт на экран: [🤔 Что дальше?](streamNext.md)
- → Уведомляется событием: [Студент завершил модуль потока](../../open-school/stream/events.md#student/completed)
- → Читает UC: [Место модуля в курсе](../../open-school/course/getModulePlace.md), [Поток](../../open-school/stream/getStream.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: advanced, advancedLastModule, notAdvanced, unfinished, long, markdown, noTitle, noTitleLastModule

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | нет | Название потока |
| `outcome` | "advanced" \| "not_advanced" \| "unfinished" | да | Итог по модулю на момент события |
| `isLastModule` | true | нет | Модуль последний в курсе: поздравление «Курс пройден» |
| `reviewWindowDays` | integer | да | срок окна отзывов в днях — строка об отзыве ментора |
