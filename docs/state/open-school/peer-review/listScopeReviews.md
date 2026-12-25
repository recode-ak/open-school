<!-- dmg-core docs gen — не править -->

# Отзывы скоупов

Вид: UC (`useCase`) · id: `open-school/peer-review/listScopeReviews` · открыт человеку

Отзывы списка скоупов по адресатам: группы в порядке первого появления, внутри — по времени создания.

Код: `platform/domain/src/peer-review/review/uc/list-scope-reviews.uc.ts`, `backend/peer-review/src/review/uc/list-scope-reviews.uc.ts`

## Связи

- → Работает с агрегатом: [Отзыв](review.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Читает UC: [💬 Отзывы потока](../../openSchoolUi/peer-review/scopeReviews.md), [Отзывы о школе](../../openSchoolUi/school/schoolReviews.md)

## Свойства

- `type`: query
- `callers`: user
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `scopeIds` | string (uuid)[] | да | Идентификаторы скоупов |
| `filter` | object (поля — в Def, отпечаток 058c) | нет | Сужение списка отзывов по направлению, адресату, кампании |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `scopeIds` | string (uuid)[] | да | Идентификаторы скоупов |
| `recipients` | object[] (поля — в Def, отпечаток 99be) | да | Группы отзывов по адресатам |
