<!-- dmg-core docs gen — не править -->

# Поток

Вид: Сторис (`story`) · id: `openSchoolUi/streams/viewStream`

Человек смотрит поток: описание, ментора, старт, студентов, отзывы и программу модуля; записывается, покидает учёбу, переходит к программе, а ментор запускает поток, завершает его и отправляет в архив.

Код: `platform/ui/src/streams/view-stream/view-stream.story.ts`

## Вход

- Старт: [Карточка потока](streamCard.md)
- Уведомление [Скоро запишем «перестал учиться»](lapseWarning.md), событие [Студенту: скоро запишем «перестал учиться»](../../open-school/stream/events.md#student/lapseWarning) → [Карточка потока](streamCard.md)
- Уведомление [Просьба вернуться не принята](returnDeclined.md), событие [Просьба вернуться в поток отклонена](../../open-school/stream/events.md#student/returnDeclined) → [Карточка потока](streamCard.md)
- Уведомление [Студент покинул группу](studentGroupLeft.md), событие [Студент ушёл из группы студентов](../../open-school/stream/events.md#student/leftGroup) → [Карточка потока](streamCard.md)
- Уведомление [Ты перестал учиться](studentLapsed.md), событие [Студент ушёл с учёбы](../../open-school/stream/events.md#student/abandoned) → [Карточка потока](streamCard.md)
- Уведомление [Студент покинул учёбу](studentLeft.md), событие [Студент ушёл с учёбы](../../open-school/stream/events.md#student/abandoned) → [Карточка потока](streamCard.md)
- Действие [⬅️ К потоку](../learning/streamProgram.md#toStream) на экране [📖 Программа модуля](../learning/streamProgram.md) → [Карточка потока](streamCard.md)
- Действие [📋 Поток](../learning/studyHub.md#toStream) на экране [🎓 Моя учёба](../learning/studyHub.md) → [Карточка потока](streamCard.md)
- Действие [📋 Поток](../learning/studyProgress.md#toStream) на экране [📊 Прогресс студента](../learning/studyProgress.md) → [Карточка потока](streamCard.md)
- Действие [Открыть поток](../mentoring/mentorStreams.md#open) на экране [📋 Мои потоки](../mentoring/mentorStreams.md) → [Карточка потока](streamCard.md)
- Действие [⬅️ К потоку](../peer-review/scopeReviews.md#toStream) на экране [💬 Отзывы потока](../peer-review/scopeReviews.md) → [Карточка потока](streamCard.md)
- Действие [🔎 Поток](../profile/profileMentoring.md#stream) на экране [🧭 Менторство](../profile/profileMentoring.md) → [Карточка потока](streamCard.md)
- Действие [⬅️ К потоку](enrollmentRequests.md#toStream) на экране [📨 Заявки](enrollmentRequests.md) → [Карточка потока](streamCard.md)
- Действие [📋 К потоку](returnRequestConfirm.md#toStream) на экране [📨 Попроситься обратно?](returnRequestConfirm.md) → [Карточка потока](streamCard.md)
- Действие [📋 К потоку](returnRequestSent.md#toStream) на экране [📨 Просьба отправлена](returnRequestSent.md) → [Карточка потока](streamCard.md)
- Действие [Открыть поток](streamCatalog.md#open) на экране [📚 Потоки курсов](streamCatalog.md) → [Карточка потока](streamCard.md)
- Действие [📝 Создать поток](streamCreate.md#create) на экране [📝 Новый поток](streamCreate.md) → [Карточка потока](streamCard.md)
- Действие [📋 К потоку](streamEnroll.md#toStream) на экране [📝 Запись на поток](streamEnroll.md) → [Карточка потока](streamCard.md)
- Действие [К потоку](streamEnrolled.md#toStream) на экране [✅ Запись прошла](streamEnrolled.md) → [Карточка потока](streamCard.md)
- Действие [К потоку](streamNext.md#toStream) на экране [🤔 Что дальше?](streamNext.md) → [Карточка потока](streamCard.md)
- Действие [📋 К потоку](streamNextChosen.md#toStream) на экране [✅ Выбор записан](streamNextChosen.md) → [Карточка потока](streamCard.md)
- Действие [🔎 Поток](studentCard.md#stream) на экране [🎓 Карточка студента](studentCard.md) → [Карточка потока](streamCard.md)
- Действие [⬅️ К потоку](studentCard.md#toStream) на экране [🎓 Карточка студента](studentCard.md) → [Карточка потока](streamCard.md)
- Вариант [📋 К потоку](index.md#completableTask/toStream) на экране [📋 На мне](../tasks/myTasks.md) → [Карточка потока](streamCard.md)
- Вариант [📋 К потоку](index.md#startDueTask/toStream) на экране [📋 На мне](../tasks/myTasks.md) → [Карточка потока](streamCard.md)

## Переходы

- [Карточка потока](streamCard.md) → [📖 Программа модуля](../learning/streamProgram.md) (📖 Программа модуля), [📋 Мои потоки](../mentoring/mentorStreams.md) (📋 Мои потоки), [💬 Отзывы потока](../peer-review/scopeReviews.md) (💬 Отзывы), [👤 Профиль](../profile/profile.md) (👤 Ментор), [📨 Заявки](enrollmentRequests.md) (📨 Заявки), [📨 Попроситься обратно?](returnRequestConfirm.md) (📨 Попроситься обратно), [📋 Детали потока](streamDetails.md) (📋 Детали), [✏️ Изменить поток](streamEdit.md) (✏️ Изменить), [📝 Запись на поток](streamEnroll.md) (📝 Записаться), [🚪 Ты покинул учёбу](streamLeft.md) (🚪 Покинуть учёбу), [🤔 Что дальше?](streamNext.md) (🤔 Что дальше?), [📒 Записи в polis](streamRecords.md) (📒 Записи в polis), [🎓 Карточка студента](studentCard.md) (👥 Студенты), [📒 Мои записи в polis](studentReports.md) (📒 Мои записи в polis)
- [✏️ Изменить поток](streamEdit.md) → [Карточка потока](streamCard.md) (🗑️ Убрать слово, ✏️ Описание, ✏️ Кодовое слово, ✏️ Дата старта, ⬅️ К потоку), [✏️ Срок без занятий](streamIdleTerm.md) (✏️ Срок без занятий)
- [✏️ Срок без занятий](streamIdleTerm.md) → [✏️ Изменить поток](streamEdit.md) (✍️ Новый срок)
- [🚪 Ты покинул учёбу](streamLeft.md) → [Карточка потока](streamCard.md) (📋 К потоку)
- [📒 Записи в polis](streamRecords.md) → [Карточка потока](streamCard.md) (⬅️ К потоку)
- [📒 Мои записи в polis](studentReports.md) → [Карточка потока](streamCard.md) (⬅️ К потоку)

## Связи

- → Включает: [Карточка потока](streamCard.md), [📋 Детали потока](streamDetails.md), [✏️ Изменить поток](streamEdit.md), [✏️ Срок без занятий](streamIdleTerm.md), [🚪 Ты покинул учёбу](streamLeft.md), [📒 Записи в polis](streamRecords.md), [📒 Мои записи в polis](studentReports.md)
- → Ведёт в сторис: [Программа модуля](../learning/viewProgram.md), [Мои потоки](../mentoring/myStreams.md), [Отзывы потока](../peer-review/readScopeReviews.md), [Профиль](../profile/viewProfile.md), [Что дальше?](chooseNext.md), [Заявка в поток](decideEnrollmentRequest.md), [Запись на поток](enrollInStream.md), [Попроситься обратно](requestReturn.md), [Студенты потока](viewStreamStudents.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Моя учёба](../learning/myStudy.md), [Программа модуля](../learning/viewProgram.md), [Прогресс студента](../learning/viewStudentProgress.md), [Мои потоки](../mentoring/myStreams.md), [Отзывы потока](../peer-review/readScopeReviews.md), [Профиль](../profile/viewProfile.md), [Каталог потоков](browseStreams.md), [Что дальше?](chooseNext.md), [Заявка в поток](decideEnrollmentRequest.md), [Запись на поток](enrollInStream.md), [Новый поток](newStream.md), [Попроситься обратно](requestReturn.md), [Студенты потока](viewStreamStudents.md)

## Свойства

- `hint`: Узнай о потоке всё и запишись на него
- `callers`: user
- `goal`: чтобы решить, идти ли на поток, или управлять своим потоком

### `outcomes`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Человек открывает главное меню из карточки потока или после ухода из него.","exits":[{"screen":"openSchoolUi/streams/streamCard","exit":"mainMenu"},{"screen":"openSchoolUi/streams/streamLeft","exit":"mainMenu"}],"after":"home"}]
```
