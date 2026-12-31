<!-- dmg-core docs gen — не править -->

# Потоки

Вид: UC (`useCase`) · id: `open-school/stream/listStreams` · открыт человеку

Список потоков с фильтрами по статусу, ментору и школе.

Код: `platform/domain/src/stream/stream/uc/list-streams.uc.ts`, `backend/stream/src/stream/uc/list-streams.uc.ts`

## Связи

- → Работает с агрегатом: [Поток](stream.md)
- ← Читает UC: [📋 Мои потоки](../../openSchoolUi/mentoring/mentorStreams.md), [💬 Мои отзывы](../../openSchoolUi/peer-review/reviewHub.md), [👤 Профиль](../../openSchoolUi/profile/profile.md), [✍️ Авторство](../../openSchoolUi/profile/profileAuthoring.md), [Отзывы о школе](../../openSchoolUi/school/schoolReviews.md), [📚 Потоки курсов](../../openSchoolUi/streams/streamCatalog.md), [🎓 Карточка студента](../../openSchoolUi/streams/studentCard.md)

## Свойства

- `type`: query
- `callers`: user, guest
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `status` | "enrollment" \| "active" \| "completed" \| "archived" | нет | Только потоки в этом статусе |
| `mentorId` | string (uuid) | нет | Только потоки этого ментора |
| `schoolId` | string (uuid) | нет | Только потоки этой школы |

### `output`

Массив:

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |  |
| `createdAt` | integer | да | Время создания |  |
| `updatedAt` | integer | да | Время изменения |  |
| `version` | integer | нет | Версия сущности (оптимистичная блокировка) |  |
| `schoolId` | string (uuid) | да | Идентификатор школы |  |
| `mentorId` | string (uuid) | да | Идентификатор ментора потока |  |
| `moduleId` | string (uuid) | да | Идентификатор модуля потока |  |
| `title` | string | да | Заголовок потока |  |
| `description` | string | да | Описание потока |  |
| `startDate` | integer | да | Время начала потока |  |
| `venue` | string | нет | Место встречи потока: адрес или ссылка; нет — не указано |  |
| `status` | "enrollment" \| "active" \| "completed" \| "archived" | да | Статус потока: набор, идёт, завершён, в архиве |  |
| `goal` | string | нет | Цель обучения |  |
| `result` | string | нет | Результат обучения |  |
| `rules` | string | нет | Правила прохождения |  |
| `additional` | string | нет | Дополнительные материалы |  |
| `targetAudience` | string | нет | Целевая аудитория |  |
| `completedAt` | integer | нет | Время завершения потока |  |
| `contentSnapshot` | object[] (поля — в Def, отпечаток d569) | да | Снимок контента модуля на момент создания потока |  |
| `requiresEnrollmentKey` | boolean | да | Для зачисления нужно кодовое слово |  |
| `idleTermDays` | integer | да | Срок без занятий в днях: свой срок потока или 30 по умолчанию |  |
| `polisId` | string (uuid) | да | Идентификатор полиса потока |  |

Служебные поля (нужны приложению, предмет не описывают):

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `enrollmentKeyChangedAt` | integer | нет | Время последней смены кодового слова |  |
