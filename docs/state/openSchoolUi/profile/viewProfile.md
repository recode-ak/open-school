<!-- dmg-core docs gen — не править -->

# Профиль

Вид: Сторис (`story`) · id: `openSchoolUi/profile/viewProfile`

Человек смотрит свой или чужой профиль: имя, ник, достижения, потоки; из карточки открывается карточка студента по человеку («Студенчество», `viewStreamStudents`) и окна «Менторство», «Авторство» (по достижениям); экран «Отзывы» открывается из окон (по потоку и роли); из «Менторства» — поток и его студенты (последние — управляющему потоком); владелец меняет имя и задаёт часовой пояс, чужой — связывается по нику или через группу сообщества.

Код: `platform/ui/src/profile/view-profile/view-profile.story.ts`

## Вход

- Старт: [👤 Профиль](profile.md)
- Уведомление [Студент не занимается — скоро запись](../streams/lapseReported.md), событие [Ментору: скоро запишем «перестал учиться»](../../open-school/stream/events.md#student/lapseReported) → [👤 Профиль](profile.md)
- Уведомление [Студент на паузе](../streams/pauseReported.md), событие [Ментору сообщено: студент на паузе](../../open-school/stream/events.md#student/pauseReported) → [👤 Профиль](profile.md)
- Действие [Профиль](../agent/agent.md#toProfile) на экране [Агент](../agent/agent.md) → [👤 Профиль](profile.md)
- Действие [👤 Профиль](../home/homeMenu.md#profile) на экране [Главное меню](../home/homeMenu.md) → [👤 Профиль](profile.md)
- Действие [👤 Профиль](../mentoring/studentHistory.md#profile) на экране [📜 История шагов](../mentoring/studentHistory.md) → [👤 Профиль](profile.md)
- Действие [👤 Профиль](../streams/enrollmentRequest.md#profile) на экране [📨 Заявка в поток](../streams/enrollmentRequest.md) → [👤 Профиль](profile.md)
- Действие [👤 Профиль](../streams/returnRequest.md#profile) на экране [↩️ Просьба вернуться](../streams/returnRequest.md) → [👤 Профиль](profile.md)
- Действие [👤 Ментор](../streams/streamCard.md#profile) на экране [Карточка потока](../streams/streamCard.md) → [👤 Профиль](profile.md)
- Действие [✍️ Авторство](../streams/studentCard.md#authoring) на экране [🎓 Карточка студента](../streams/studentCard.md) → [✍️ Авторство](profileAuthoring.md)
- Действие [🧭 Менторство](../streams/studentCard.md#mentoring) на экране [🎓 Карточка студента](../streams/studentCard.md) → [🧭 Менторство](profileMentoring.md)
- Действие [👤 Профиль](../streams/studentCard.md#profile) на экране [🎓 Карточка студента](../streams/studentCard.md) → [👤 Профиль](profile.md)
- Действие [📥 Отзывы](../streams/studentCard.md#reviews) на экране [🎓 Карточка студента](../streams/studentCard.md) → [📥 Отзывы](profileReviews.md)
- Действие [👤 Профиль](../tasks/myTasks.md#profile) на экране [📋 На мне](../tasks/myTasks.md) → [👤 Профиль](profile.md)

## Переходы

- [👤 Профиль](profile.md) → [✍️ Авторство](profileAuthoring.md) (✍️ Авторство), [🧭 Менторство](profileMentoring.md) (🧭 Менторство), [🕐 Часовой пояс](timeZone.md) (🕐 Часовой пояс), [🎓 Карточка студента](../streams/studentCard.md) (🎓 Студенчество)
- [✍️ Авторство](profileAuthoring.md) → [✍️ Авторство](profileAuthoring.md) (След. ▶️, ◀️ Пред.), [🧭 Менторство](profileMentoring.md) (🧭 Менторство), [🎓 Карточка студента](../streams/studentCard.md) (🎓 Студенчество)
- [🧭 Менторство](profileMentoring.md) → [✍️ Авторство](profileAuthoring.md) (✍️ Авторство), [🧭 Менторство](profileMentoring.md) (След. ▶️, ◀️ Пред.), [📥 Отзывы](profileReviews.md) (📥 Отзывы), [Карточка потока](../streams/streamCard.md) (🔎 Поток), [🎓 Карточка студента](../streams/studentCard.md) (👥 Студенты, 🎓 Студенчество)
- [📥 Отзывы](profileReviews.md) → [Окно отзывов](../peer-review/reviewCampaign.md) (✏️ Исправить или снять), [🕓 Прежний текст](../peer-review/reviewHistory.md) (🕓 Прежний текст), [✍️ Дописать своё](../peer-review/reviewOwnWord.md) (✍️ Дописать своё), [📥 Отзывы](profileReviews.md) (След. ▶️, ◀️ Пред.)

## Связи

- → Включает: [👤 Профиль](profile.md), [✍️ Авторство](profileAuthoring.md), [🧭 Менторство](profileMentoring.md), [📥 Отзывы](profileReviews.md)
- → Ведёт в сторис: [Прежний текст отзыва](../peer-review/readReviewHistory.md), [Своё слово рядом с отзывами](../peer-review/sayOwnReviewWord.md), [Отзывы после потока](../peer-review/writeFateReviews.md), [Часовой пояс](editProfile.md), [Поток](../streams/viewStream.md), [Студенты потока](../streams/viewStreamStudents.md)
- → Направляет исход: [👤 Профиль](profile.md)
- ← Включает: [Бот платформы](../../index.md#openSchoolBot)
- ← Ведёт в сторис: [Спросить агента](../agent/askAgent.md), [Главное меню](../home/openMenu.md), [История шагов](../mentoring/viewStudentHistory.md), [Заявка в поток](../streams/decideEnrollmentRequest.md), [Просьба вернуться](../streams/decideReturnRequest.md), [Поток](../streams/viewStream.md), [Студенты потока](../streams/viewStreamStudents.md), [На мне](../tasks/viewMyTasks.md)

## Свойства

- `hint`: Кто этот человек и как с ним связаться
- `callers`: user
- `goal`: чтобы узнать, кто этот человек, и связаться

### `outcomes`

```json
[{"name":"renamed","label":"Имя сохранено","description":"Владелец сохранил имя; цель — его же карточка (адрес профиля без userId), с новым именем и без пометки.","exits":[{"screen":"openSchoolUi/profile/profile","exit":"renamed"}],"after":{"screen":"openSchoolUi/profile/profile","params":{}}}]
```
