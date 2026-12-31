<!-- dmg-core docs gen — не править -->

# Желание пройти курс

Вид: Экран (`screen`) · id: `openSchoolUi/courses/courseWish`

Курс и состояние желания человека: хочу, продолжить анкету, отменить.

Код: `platform/ui/src/courses/wish-course/course-wish.screen.ts`, `frontend/courses/logic/src/wish-course/course-wish.scode.ts`, `frontend/courses/chat/src/wish-course/course-wish.view.ts`

## Связи

- → Перехватывает ошибку: `dmg-core/SERVER_INTERNAL`, `dmg-core/SERVICE_UNAVAILABLE`, [Желание уже выражено](../../open-school/wish/errors.md#wish/WISH_ALREADY_EXISTS), [Желание не найдено](../../open-school/wish/errors.md#wish/WISH_NOT_FOUND)
- → Читает UC: [Курс](../../open-school/course/getCourse.md), [Моя открытая анкета курса](../../open-school/wish/getOpenCourseQuestionnaire.md), [Мои желания](../../open-school/wish/listUserWishes.md)
- → Перечитывается по событию: [Желание подтверждено](../../open-school/wish/events.md#wish/confirmed)
- ← Включает: [Желание пройти курс](wishCourse.md)
- ← Ведёт на экран: [🎯 Моё желание](courseCard.md#myWish), [🎓 Хочу пройти курс](courseCard.md#want), [🎓 Хочу пройти курс](courseWish.md#want), [🗑️ Отменить желание](streamInvite.md#cancelWish)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 3 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="cancel"></a>🗑️ Отменить желание `openSchoolUi/courses/courseWish/cancel` | Отменяет выраженное или подтверждённое желание. | hint: Передумал — желание можно снять; confirm: Отменить желание пройти курс?; confirmDescription: Желание будет снято; позже его можно выразить заново. | → Вызывает UC: [Отменить желание](../../open-school/wish/cancelWish.md) |
| <a id="questionnaire"></a>▶️ Продолжить анкету `openSchoolUi/courses/courseWish/questionnaire` | Открывает текущий вопрос открытой анкеты курса; желание ждёт анкету. | hint: Заверши анкету — и желание будет записано | → Ведёт на экран: [Анкета](../questionnaire/questionnaire.md) |
| <a id="want"></a>🎓 Хочу пройти курс `openSchoolUi/courses/courseWish/want` | Фиксирует желание пройти курс без активного желания; с анкетой открывает её приглашение. | hint: Мы напишем, когда откроется набор | → Вызывает UC: [Выразить желание пройти курс](../../open-school/wish/createCourseWish.md)<br>→ Ведёт на экран: [Желание пройти курс](courseWish.md), [Анкета](../questionnaire/questionnaire.md) |

## Свойства

- `hint`: Запишись на курс — напишем, когда откроется набор
- `examples`: none, expressed, pending, pendingReady, confirmed

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `courseId` | string (uuid) | да | Курс |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `title` | string | да | Название курса или модуля |
| `wish` | "none" \| "expressed" \| "pending" \| "confirmed" | да | Текущее активное желание — для текста представления |
| `canWant` | boolean | да | Активного желания нет — можно выразить |
| `canResume` | boolean | да | Желание ждёт анкету — можно продолжить |
| `canCancel` | boolean | да | Активное желание можно отменить |
| `questionnaireId` | string (uuid) | нет | Открытая анкета желания; нет — продолжать нечего |
| `remaining` | integer | нет | Сколько вопросов анкеты без ответа; 0 — осталось нажать «Готово», нет — анкеты нет или она не прочитана |

### `notes`

```json
[{"name":"notNow","label":"Сейчас не получилось. Попробуй ещё раз через несколько минут.","description":"polis не ответил: повтор доведёт до конца."}]
```
