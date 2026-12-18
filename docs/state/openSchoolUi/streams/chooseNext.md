<!-- dmg-core docs gen — не править -->

# Что дальше?

Вид: Сторис (`story`) · id: `openSchoolUi/streams/chooseNext`

Выпускник решает, что делать после потока: учиться дальше, повторить модуль или пока не решать, и возвращается к потоку.

Код: `platform/ui/src/streams/choose-next/choose-next.story.ts`

## Вход

- Старт: [🤔 Что дальше?](streamNext.md)
- Уведомление [🎓 Итог по модулю](studyOutcome.md), событие [Студент завершил модуль потока](../../open-school/stream/events.md#student/completed) → [🤔 Что дальше?](streamNext.md)
- Уведомление [🎓 Итог по модулю изменён](studyOutcomeChanged.md), событие [Ментор сменил исход модуля](../../open-school/stream/events.md#student/outcomeChanged) → [🤔 Что дальше?](streamNext.md)
- Уведомление [Ты больше не в группе студентов](topicGroupExcluded.md), событие [Тема потока удалена](../../open-school/stream/events.md#stream/topicRemoved) → [🤔 Что дальше?](streamNext.md)
- Уведомление [Ты больше не в группе студентов](topicGroupExcludedOnChoice.md), событие [Студент выбрал, что дальше](../../open-school/stream/events.md#student/nextPreferenceChosen) → [🤔 Что дальше?](streamNext.md)
- Уведомление [⏳ Тема потока скоро удалится](topicRemovalSoon.md), событие [Скорое удаление темы объявлено](../../open-school/stream/events.md#stream/topicRemovalAnnounced) → [🤔 Что дальше?](streamNext.md)
- Действие [🤔 Что дальше?](streamCard.md#chooseNext) на экране [Карточка потока](streamCard.md) → [🤔 Что дальше?](streamNext.md)

## Переходы

- [🤔 Что дальше?](streamNext.md) → [Карточка потока](streamCard.md) (К потоку), [✅ Выбор записан](streamNextChosen.md) (🤔 Пока не решил, 🎯 Хочу учиться дальше, 🔁 Хочу повторить)
- [✅ Выбор записан](streamNextChosen.md) → [Карточка потока](streamCard.md) (📋 К потоку)

## Связи

- → Включает: [🤔 Что дальше?](streamNext.md), [✅ Выбор записан](streamNextChosen.md)
- → Ведёт в сторис: [Поток](viewStream.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Поток](viewStream.md)

## Свойства

- `hint`: Скажи, что планируешь после потока
- `callers`: user
- `goal`: чтобы решить, оставаться ли в группе студентов после потока
