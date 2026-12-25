<!-- dmg-core docs gen — не править -->

# Отзывы о человеке

Вид: UC (`useCase`) · id: `open-school/peer-review/listReviewsAbout` · открыт человеку

Плоский список отзывов, адресованных указанному человеку; можно сузить потоком и ролью адресата.

Код: `platform/domain/src/peer-review/review/uc/list-reviews-about.uc.ts`, `backend/peer-review/src/review/uc/list-reviews-about.uc.ts`

## Связи

- → Работает с агрегатом: [Отзыв](review.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [🧭 Менторство](../../openSchoolUi/profile/profileMentoring.md), [📥 Отзывы](../../openSchoolUi/profile/profileReviews.md), [🎓 Карточка студента](../../openSchoolUi/streams/studentCard.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userId` | string (uuid) | да | Идентификатор человека, чьи отзывы нужны |
| `scopeId` | string (uuid) | нет | Идентификатор потока, которым ограничить отзывы |
| `role` | "student" \| "mentor" | нет | Роль адресата: студенту адресованы отзывы студентов и ментора, ментору — студентов |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `reviews` | object[] (поля — в Def, отпечаток 1c91) | да | Новые наверху |
