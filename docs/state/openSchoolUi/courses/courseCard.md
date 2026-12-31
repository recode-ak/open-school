<!-- dmg-core docs gen — не править -->

# Карточка курса

Вид: Экран (`screen`) · id: `openSchoolUi/courses/courseCard`

Курс каталога: этапы курса или модули программы, листание курсов и желание пройти.

Код: `platform/ui/src/courses/browse-courses/course-card.screen.ts`, `frontend/courses/logic/src/browse-courses/course-card.scode.ts`, `frontend/courses/chat/src/browse-courses/course-card.view.ts`

## Связи

- → Перехватывает ошибку: `dmg-core/SERVER_INTERNAL`, `dmg-core/SERVICE_UNAVAILABLE`, [Желание уже выражено](../../open-school/wish/errors.md#wish/WISH_ALREADY_EXISTS)
- → Читает UC: [Курс](../../open-school/course/getCourse.md), [Модуль](../../open-school/course/getModule.md), [Курсы](../../open-school/course/listCourses.md), [Мои желания](../../open-school/wish/listUserWishes.md)
- ← Открывает экран: [Курсы](../../index.md#openSchoolBot/enter-courses)
- ← Вход: [Бот платформы](../../index.md#openSchoolBot)
- ← Включает: [Каталог курсов](browseCourses.md)
- ← Ведёт на экран: [Курсы](../agent/agent.md#toCourses), [След. курс ▶️](courseCard.md#next), [◀️ Пред. курс](courseCard.md#prev), [📖 Курсы](../home/homeMenu.md#courses)

## Состав

| Вид | Узлов |
|---|---|
| Действие экрана | 7 |

## Действие экрана

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="mainMenu"></a>↩️ Главное меню `openSchoolUi/courses/courseCard/mainMenu` | Возврат в главное меню. | hint: Вернуться в главное меню и выбрать другой раздел |  |
| <a id="myWish"></a>🎯 Моё желание `openSchoolUi/courses/courseCard/myWish` | Открывает экран активного желания: продолжение анкеты и отмена. | hint: Продолжить анкету или отменить желание — на экране желания | → Ведёт на экран: [Желание пройти курс](courseWish.md) |
| <a id="next"></a>След. курс ▶️ `openSchoolUi/courses/courseCard/next` | Следующий курс каталога. | hint: Соседний курс каталога — экран остаётся тем же | → Ведёт на экран: [Карточка курса](courseCard.md) |
| <a id="openModule"></a>Открыть модуль `openSchoolUi/courses/courseCard/openModule` | Открывает модуль программы курса без этапов. | hint: Выбери модуль — внутри проекты и уроки; input: { moduleId: string (uuid) } | → Ведёт на экран: [Карточка модуля](moduleCard.md) |
| <a id="openStage"></a>Открыть этап `openSchoolUi/courses/courseCard/openStage` | Открывает этап курса — карточку с модулями этапа. | hint: Выбери этап — внутри его модули; input: { stage: integer } | → Ведёт на экран: [Карточка этапа](stageCard.md) |
| <a id="prev"></a>◀️ Пред. курс `openSchoolUi/courses/courseCard/prev` | Предыдущий курс каталога. | hint: Соседний курс каталога — экран остаётся тем же | → Ведёт на экран: [Карточка курса](courseCard.md) |
| <a id="want"></a>🎓 Хочу пройти курс `openSchoolUi/courses/courseCard/want` | Записывает желание пройти курс; с анкетой открывает её приглашение, без — экран желания. | hint: Мы напишем, когда откроется набор | → Вызывает UC: [Выразить желание пройти курс](../../open-school/wish/createCourseWish.md)<br>→ Ведёт на экран: [Желание пройти курс](courseWish.md), [Анкета](../questionnaire/questionnaire.md) |

## Свойства

- `hint`: Курсы школы: выбери курс и запишись на него
- `examples`: empty, noStages, oneStage, stages, withWish, outsideList

### `params`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `courseId` | string (uuid) | нет | Курс; без него — первый опубликованный |

Незнакомые поля — отказ.

### `data`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `course` | object (поля — в Def, отпечаток 8519) | нет | Курс каталога; нет — доступных курсов нет |

### `exits`

```json
[{"name":"mainMenu","label":"В главное меню","description":"Открываю главное меню."}]
```

### `notes`

```json
[{"name":"notNow","label":"Сейчас не получилось. Попробуй ещё раз через несколько минут.","description":"polis не ответил: повтор доведёт до конца."}]
```
