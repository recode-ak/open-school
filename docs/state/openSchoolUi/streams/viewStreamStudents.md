<!-- dmg-core docs gen — не править -->

# Студенты потока

Вид: Сторис (`story`) · id: `openSchoolUi/streams/viewStreamStudents`

Человек смотрит, кто учится в потоке и как продвигается: карточка студента с листанием — по потоку (с итогами потока) или по человеку (с итогами его учёбы), таблица сравнения с сортировками; открывает прогресс, итог и отзывы о студенте или возвращается к потоку.

Код: `platform/ui/src/streams/view-stream-students/view-stream-students.story.ts`

## Вход

- Старт: [🎓 Карточка студента](studentCard.md)
- Уведомление [Записали «перестал учиться»](lapseRecorded.md), событие [Студент ушёл с учёбы](../../open-school/stream/events.md#student/abandoned) → [🎓 Карточка студента](studentCard.md)
- Уведомление [Итог дня потока](streamDaySummary.md), событие [Пора прислать ментору итог дня потока](../../open-school/stream/events.md#study-day/streamSummaryDue) → [📋 Сравнение студентов](streamCompare.md)
- Уведомление [Итог недели потока](streamWeekSummary.md), событие [Пора прислать ментору итог недели потока](../../open-school/stream/events.md#study-day/streamWeekSummaryDue) → [📋 Сравнение студентов](streamCompare.md)
- Уведомление [Новый студент](studentEnrolled.md), событие [Студент зачислен](../../open-school/stream/events.md#student/enrolled) → [🎓 Карточка студента](studentCard.md)
- Действие [✅ Пройден](../mentoring/studentOutcome.md#advanced) на экране [🎯 Итог](../mentoring/studentOutcome.md) → [🎓 Карточка студента](studentCard.md)
- Действие [🟡 Пройден, но не освоен](../mentoring/studentOutcome.md#notAdvanced) на экране [🎯 Итог](../mentoring/studentOutcome.md) → [🎓 Карточка студента](studentCard.md)
- Действие [⬅️ К студенту](../mentoring/studentOutcome.md#toStudent) на экране [🎯 Итог](../mentoring/studentOutcome.md) → [🎓 Карточка студента](studentCard.md)
- Действие [❌ Не пройден](../mentoring/studentOutcome.md#unfinished) на экране [🎯 Итог](../mentoring/studentOutcome.md) → [🎓 Карточка студента](studentCard.md)
- Действие [🎓 Студенчество](../profile/profile.md#study) на экране [👤 Профиль](../profile/profile.md) → [🎓 Карточка студента](studentCard.md)
- Действие [🎓 Студенчество](../profile/profileAuthoring.md#study) на экране [✍️ Авторство](../profile/profileAuthoring.md) → [🎓 Карточка студента](studentCard.md)
- Действие [👥 Студенты](../profile/profileMentoring.md#students) на экране [🧭 Менторство](../profile/profileMentoring.md) → [🎓 Карточка студента](studentCard.md)
- Действие [🎓 Студенчество](../profile/profileMentoring.md#study) на экране [🧭 Менторство](../profile/profileMentoring.md) → [🎓 Карточка студента](studentCard.md)
- Действие [👥 Студенты](streamCard.md#students) на экране [Карточка потока](streamCard.md) → [🎓 Карточка студента](studentCard.md)

## Переходы

- [📋 Сравнение студентов](streamCompare.md) → [🎓 Карточка студента](studentCard.md) (⬅️ К студентам)
- [🎓 Карточка студента](studentCard.md) → [📊 Прогресс студента](../learning/studyProgress.md) (📊 Прогресс), [🎯 Итог](../mentoring/studentOutcome.md) (🎯 Итог), [👤 Профиль](../profile/profile.md) (👤 Профиль), [✍️ Авторство](../profile/profileAuthoring.md) (✍️ Авторство), [🧭 Менторство](../profile/profileMentoring.md) (🧭 Менторство), [📥 Отзывы](../profile/profileReviews.md) (📥 Отзывы), [Карточка потока](streamCard.md) (🔎 Поток, ⬅️ К потоку), [📋 Сравнение студентов](streamCompare.md) (📋 Сравнить всех), [🎓 Карточка студента](studentCard.md) (След. ▶️, ◀️ Пред., ↩️ Вернуть в поток)

## Связи

- → Включает: [📋 Сравнение студентов](streamCompare.md), [🎓 Карточка студента](studentCard.md)
- → Ведёт в сторис: [Прогресс студента](../learning/viewStudentProgress.md), [Итог студента](../mentoring/setStudentOutcome.md), [Авторство человека](../profile/viewAuthoring.md), [Менторство человека](../profile/viewMentoring.md), [Профиль](../profile/viewProfile.md), [Отзывы о человеке](../profile/viewReviews.md), [Поток](viewStream.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Итог студента](../mentoring/setStudentOutcome.md), [Профиль](../profile/viewProfile.md), [Поток](viewStream.md)

## Свойства

- `hint`: Узнай, как идёт учёба в потоке
- `callers`: user
- `goal`: чтобы увидеть, как продвигается поток, и найти студента, которому нужно внимание
