<!-- dmg-core docs gen — не править -->

# Кому сказать о закрытом окне

Вид: UC (`useCase`) · id: `open-school/peer-review/listWindowMissers`

Исполнитель задачи окна отзывов, закрытого сроком, если он написал не всем своим адресатам; задача другого вида или написано всё — пусто.

Код: `platform/domain/src/peer-review/review-campaign/uc/list-window-missers.uc.ts`, `backend/peer-review/src/review-campaign/uc/list-window-missers.uc.ts`

## Связи

- → Работает с агрегатом: [Кампания отзывов](review-campaign.md)
- ← Получатели из UC: [Окно отзывов закрылось](../../openSchoolUi/peer-review/reviewWindowClosed.md)

## Свойства

- `type`: query
- `callers`: system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `kind` | string | да | Вид задачи: модуль-владелец и имя задачи |
| `refs` | object | да | Ссылки задачи: у задач окна — campaignId |
| `executorId` | string (uuid) | да | Идентификатор исполнителя задачи |

### `output`

Массив:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userId` | string (uuid) | да | Автор окна, который написал не всем |
