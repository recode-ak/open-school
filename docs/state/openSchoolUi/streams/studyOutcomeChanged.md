<!-- dmg-core docs gen — не править -->

# 🎓 Итог по модулю изменён

Вид: Уведомление (`notification`) · id: `openSchoolUi/streams/studyOutcomeChanged`

Студенту сообщают, что ментор пересмотрел итог по модулю: каким итог был и каким стал, что новый итог значит и что можно сделать; из сообщения можно перейти в «Что дальше?».

Код: `platform/ui/src/streams/choose-next/study-outcome-changed.notification.ts`, `frontend/streams/logic/src/choose-next/study-outcome-changed.ncode.ts`, `frontend/streams/chat/src/choose-next/study-outcome-changed.view.ts`

## Получатели

из payload события, поля `userId`

## Связи

- → Ведёт на экран: [🤔 Что дальше?](streamNext.md)
- → Уведомляется событием: [Ментор сменил исход модуля](../../open-school/stream/events.md#student/outcomeChanged)
- → Читает UC: [Поток](../../open-school/stream/getStream.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)

## Свойства

- `examples`: advanced, notAdvanced, unfinished, long, markdown, noTitle

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamTitle` | string | нет | Название потока |
| `outcome` | "advanced" \| "not_advanced" \| "unfinished" | да | Новый итог по модулю на момент события |
| `previousOutcome` | "advanced" \| "not_advanced" \| "unfinished" | да | Прежний итог по модулю, до пересмотра |
