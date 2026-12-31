<!-- dmg-core docs gen — не править -->

# Мой ответ в круге

Вид: UC (`useCase`) · id: `open-school/questionnaires/getMyAnswer` · открыт человеку · внешний модуль

Всё, что нужно экрану ответа: повод, открыт ли круг, лист вопросов, о ком спрашивают, и ход — что уже сказано и что осталось. Отдаётся только самому спрошенному; чужая строка для него — ANSWER_NOT_ASKED. Работает и после «Готово», и когда круг закрыт. Какой вопрос показать, скажут steps: в них ровно то, что спрашивают сейчас, по порядку.

## Связи

- → Отказывает ошибкой: [Об этом не спрашивали](errors.md#answer/ANSWER_NOT_ASKED) (внешний модуль)
- → Работает с агрегатом: [Ответ](answer.md) (внешний модуль)
- ← Вызывает UC: [Исправить отзыв](../peer-review/reviseReview.md), [Прервать анкету курса](../wish/abandonCourseQuestionnaire.md), [Закончить анкету курса](../wish/finishCourseQuestionnaire.md)
- ← Читает UC: [Окно отзывов](../../openSchoolUi/peer-review/reviewCampaign.md), [Отзыв](../../openSchoolUi/peer-review/reviewInput.md), [Исправить отзыв](../../openSchoolUi/peer-review/reviewRevision.md), [Снять отзыв](../../openSchoolUi/peer-review/reviewTakeBack.md), [Окно отзывов закрылось](../../openSchoolUi/peer-review/reviewWindowClosed.md), [Отзывы: учёба закончена](../../openSchoolUi/peer-review/index.md#roundEndedTask), [Отзывы: уход из потока](../../openSchoolUi/peer-review/index.md#roundLeftTask), [Начатая анкета](../../openSchoolUi/questionnaire/index.md#courseQuestionnaireTask), [Анкета](../../openSchoolUi/questionnaire/questionnaire.md), [Продолжим анкету](../../openSchoolUi/questionnaire/questionnaireContinue.md), [Начатая анкета, перенесённая](../../openSchoolUi/questionnaire/index.md#questionnaireTask)

## Свойства

- `type`: query
- `callers`: user, system
- `policy`: `isPerson` — Человек; отказ: «Отвечает человек, которого спросили: сделай это от его имени, приложение за него не отвечает.»

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `askedId` | string (uuid) | да | Id строки спрошенного: по нему отвечают, он же ключ задачи |

Незнакомые поля — отказ.

### `output`

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `askedId` | string (uuid) | да | Id строки спрошенного: по нему отвечают, он же ключ задачи |  |
| `round` | object (поля — в Def, отпечаток c2e4) | да | Круг, без остальных спрошенных |  |
| `sheet` | object (поля — в Def, отпечаток 66cd) | да | Лист вопросов |  |
| `people` | object (поля — в Def, отпечаток 383c) | нет | О ком спрашивают: код части — люди, в этом порядке; нет — ни о ком | чувствительное |
| `wordsOf` | object (поля — в Def, отпечаток d674) | нет | Чьи слова записывают; нет — свои | чувствительное |
| `answer` | object (поля — в Def, отпечаток 1b92) | да | Ход ответа | внутри: чувствительное |
