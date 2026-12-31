<!-- dmg-core docs gen — не править -->

# Дописать своё к отзывам

Вид: UC (`useCase`) · id: `open-school/peer-review/sayOwnReviewWord` · открыт человеку

Тот, о ком в закрытом круге написали, ставит рядом своё слово — одно на все отзывы круга; новое сменяет прежнее, а прежнее остаётся видно. Слово можно снять. Авторам отзывов о новом слове сообщают, ночью — утром; о снятии не сообщают. Повтор безвреден: changed: false, и сообщения нет.

Код: `platform/domain/src/peer-review/round-mark/uc/say-own-review-word.uc.ts`, `backend/peer-review/src/round-mark/uc/say-own-review-word.uc.ts`

## Связи

- → Вызывает UC: [Стереть своё слово](../questionnaires/eraseOwnWord.md) (внешний модуль), [Круг целиком](../questionnaires/getRound.md) (внешний модуль), [Сказать своё слово](../questionnaires/sayOwnWord.md) (внешний модуль)
- → Публикует: [Рядом с отзывом дописали своё](events.md#round-mark/ownWord), [Отзыв изменён](events.md#round-mark/revised)
- → Отказывает ошибкой: [Слишком много слов](../questionnaires/errors.md#answer/ANSWER_TOO_LONG) (внешний модуль), [О тебе здесь не говорили](../questionnaires/errors.md#round/ROUND_NOTHING_ABOUT_YOU) (внешний модуль), [Круга нет](../questionnaires/errors.md#round/ROUND_NOT_FOUND) (внешний модуль), [Своего слова нет](../questionnaires/errors.md#round/ROUND_NO_OWN_WORD) (внешний модуль), [Круг ещё идёт](../questionnaires/errors.md#round/ROUND_STILL_OPEN) (внешний модуль)
- → Работает с агрегатом: [Отметка о круге отзывов](round-mark.md)
- ← Вызывает UC: [🚫 Снять](../../openSchoolUi/peer-review/reviewOwnWord.md#erase), [✍️ Дописать](../../openSchoolUi/peer-review/reviewOwnWord.md#write)

## Свойства

- `type`: command
- `callers`: user
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `roundId` | string (uuid) | да | Идентификатор круга в polis |  |
| `text` | string \| null | да | Своё слово; null — снять | чувствительное |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `changed` | boolean | да | Изменилось ли слово; false — так и было |
