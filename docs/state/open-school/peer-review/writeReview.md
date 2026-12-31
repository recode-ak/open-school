<!-- dmg-core docs gen — не править -->

# Написать или отредактировать отзыв

Вид: UC (`useCase`) · id: `open-school/peer-review/writeReview` · открыт человеку

Автор пишет отзыв в круге polis или меняет его текст. Первым — о менторе, у ментора о студенте: с ним ответ закончен, и пока его нет, о соучениках — отказ. Круг закрыт — о новом тексте адресату сообщают, ночью — утром. Повтор безвреден: changed: false, и сообщения нет.

Код: `platform/domain/src/peer-review/round-mark/uc/write-review.uc.ts`, `backend/peer-review/src/round-mark/uc/write-review.uc.ts`

## Связи

- → Вызывает UC: [Закончить ответ](../questionnaires/finishAnswer.md) (внешний модуль), [Мой ответ в круге](../questionnaires/getMyAnswer.md) (внешний модуль), [Круг целиком](../questionnaires/getRound.md) (внешний модуль), [Поправить ответ](../questionnaires/reviseAnswer.md) (внешний модуль), [Сохранить ответ на вопрос](../questionnaires/saveAnswer.md) (внешний модуль)
- → Публикует: [Рядом с отзывом дописали своё](events.md#round-mark/ownWord), [Отзыв изменён](events.md#round-mark/revised)
- → Отказывает ошибкой: [Ответ не того вида](../questionnaires/errors.md#answer/ANSWER_DOES_NOT_FIT) (внешний модуль), [Ответ стёрт](../questionnaires/errors.md#answer/ANSWER_ERASED) (внешний модуль), [Об этом не спрашивали](../questionnaires/errors.md#answer/ANSWER_NOT_ASKED) (внешний модуль), [Ответ не закончен](../questionnaires/errors.md#answer/ANSWER_NOT_FINISHED) (внешний модуль), [Ответ не полон](../questionnaires/errors.md#answer/ANSWER_NOT_WHOLE) (внешний модуль), [Такого варианта нет](../questionnaires/errors.md#answer/ANSWER_NO_SUCH_OPTION) (внешний модуль), [Этого вопроса сейчас нет](../questionnaires/errors.md#answer/ANSWER_OFF_PATH) (внешний модуль), [Вопрос обязательный](../questionnaires/errors.md#answer/ANSWER_REQUIRED) (внешний модуль), [Слишком много слов](../questionnaires/errors.md#answer/ANSWER_TOO_LONG) (внешний модуль), [Круг закрыт](../questionnaires/errors.md#round/ROUND_CLOSED) (внешний модуль), [Круга нет](../questionnaires/errors.md#round/ROUND_NOT_FOUND) (внешний модуль)
- → Работает с агрегатом: [Отметка о круге отзывов](round-mark.md)
- ← Вызывает UC: [✍️ Написать](../../openSchoolUi/peer-review/reviewInput.md#write)

## Свойства

- `type`: command
- `callers`: user
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `askedId` | string (uuid) | да | Идентификатор строки спрошенного: по ней открывают его ответ |  |
| `recipientId` | string (uuid) | да | Идентификатор того, о ком отзыв |  |
| `text` | string | да | Текст отзыва | чувствительное |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `changed` | boolean | да | Изменился ли отзыв; false — так и было |
