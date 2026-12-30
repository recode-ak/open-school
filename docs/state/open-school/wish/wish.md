<!-- dmg-core docs gen — не править -->

# Желание

Вид: Агрегат (`aggregate`) · id: `open-school/wish/wish`

Желание пользователя пройти курс или модуль: фиксируется сразу или после анкеты, затем отменяется или реализуется зачислением на поток.

Код: `platform/domain/src/wish/wish/wish.ar.ts`

## Связи

- ← Работает с агрегатом: [Прервать анкету курса](abandonCourseQuestionnaire.md), [Пометить желание брошенным по прерыванию анкеты](index.md#abandonWish), [Отменить желание](cancelWish.md), [Подтвердить желание по завершении анкеты](index.md#confirmWish), [Выразить желание пройти курс](createCourseWish.md), [Выразить желание пройти модуль](createModuleWish.md), [Закончить анкету курса](finishCourseQuestionnaire.md), [Отметить желание реализованным](index.md#fulfillWish), [Моя открытая анкета курса](getOpenCourseQuestionnaire.md), [Анкета подавшего заявку](getRequestQuestionnaire.md), [Пригласить желающих при открытии набора](index.md#inviteWishers), [Мои желания](listUserWishes.md), [Напомнить о незаконченных анкетах курса](index.md#remindCourseQuestionnaires), [Решить желание по концу анкеты](index.md#settleCourseWish), [Свести желания с анкетами polis](index.md#syncCourseRounds), [Желание по выбору «что дальше»](index.md#wishFromNextChoice)

## Состав

| Вид | Узлов |
|---|---|
| Доменное правило | 4 |
| [Событие](events.md) | 3 |
| [Ошибка](errors.md) | 10 |

## Доменное правило

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="cancellable"></a>Желание можно отменить `open-school/wish/wish/cancellable` | Отмена доступна для выраженного или подтверждённого желания; ожидающее анкету и завершённые для вызывающего — «желание не найдено». |  | → Отказывает ошибкой: [Желание не найдено](errors.md#wish/WISH_NOT_FOUND)<br>← Проверяет правило: [Отменить желание](cancelWish.md) |
| <a id="courseEnrollable"></a>Курс открыт для записи `open-school/wish/wish/courseEnrollable` | Желание пройти курс выражается, только если курс доступен для записи: опубликован, не в архиве и со стартовым модулем. |  | → Отказывает ошибкой: [Курс не найден](errors.md#wish/WISH_COURSE_NOT_FOUND)<br>← Проверяет правило: [Выразить желание пройти курс](createCourseWish.md) |
| <a id="moduleEnrollable"></a>Модуль открыт для записи `open-school/wish/wish/moduleEnrollable` | Желание пройти модуль выражается, только если модуль входит в программу опубликованного курса. |  | → Отказывает ошибкой: [Модуль не найден](errors.md#wish/WISH_MODULE_NOT_FOUND)<br>← Проверяет правило: [Выразить желание пройти модуль](createModuleWish.md) |
| <a id="unique"></a>Одно активное желание на цель `open-school/wish/wish/unique` | Новое желание выражается, только если у пользователя нет активного (expressed \| pending \| confirmed) желания на тот же курс или модуль. |  | → Отказывает ошибкой: [Желание уже выражено](errors.md#wish/WISH_ALREADY_EXISTS)<br>← Проверяет правило: [Выразить желание пройти курс](createCourseWish.md), [Выразить желание пройти модуль](createModuleWish.md) |

## Свойства

### `state`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `createdAt` | integer | да | Время создания |
| `updatedAt` | integer | да | Время изменения |
| `version` | integer | нет | Версия сущности (оптимистичная блокировка) |
| `userId` | string (uuid) | да | Идентификатор пользователя |
| `target` | object \| object (поля — в Def, отпечаток 3ab9) | да | Цель желания |
| `status` | "expressed" \| "pending" \| "confirmed" \| "cancelled" \| "abandoned" \| "fulfilled" | да | Статус желания |
| `invitedStreamIds` | string (uuid)[] | нет | Потоки, на которые желающий уже приглашён |
| `chosenAfterStreamId` | string (uuid) | нет | Желание создано выбором «что дальше» выпускника этого потока; нет — выражено самим |
| `roundId` | string (uuid) | нет | Каким кругом polis задана анкета; нет — анкеты не было или она начата до переноса в polis |
| `remindedAt` | integer | нет | Когда напомнили об анкете через сутки молчания |
| `remindedAgainAt` | integer | нет | Когда напомнили об анкете через неделю молчания |

### `statuses`

```json
{"expressed":{"label":"Выражено"},"pending":{"label":"Ожидает анкету"},"confirmed":{"label":"Подтверждено"},"cancelled":{"label":"Отменено"},"abandoned":{"label":"Анкета брошена"},"fulfilled":{"label":"Реализовано"}}
```

### `transitions`

```json
{"confirm":{"from":["pending"],"to":"confirmed","rejects":{"expressed":"WISH_NOT_CONFIRMABLE","confirmed":"WISH_NOT_CONFIRMABLE","cancelled":"WISH_NOT_CONFIRMABLE","abandoned":"WISH_NOT_CONFIRMABLE","fulfilled":"WISH_NOT_CONFIRMABLE"}},"abandon":{"from":["pending"],"to":"abandoned","rejects":{"expressed":"WISH_NOT_ABANDONABLE","confirmed":"WISH_NOT_ABANDONABLE","cancelled":"WISH_NOT_ABANDONABLE","abandoned":"WISH_NOT_ABANDONABLE","fulfilled":"WISH_NOT_ABANDONABLE"}},"cancel":{"from":["expressed","confirmed"],"to":"cancelled","rejects":{"pending":"WISH_NOT_CANCELLABLE","cancelled":"WISH_NOT_CANCELLABLE","abandoned":"WISH_NOT_CANCELLABLE","fulfilled":"WISH_NOT_CANCELLABLE"}},"fulfill":{"from":["expressed","confirmed"],"to":"fulfilled","rejects":{"pending":"WISH_NOT_FULFILLABLE","cancelled":"WISH_NOT_FULFILLABLE","abandoned":"WISH_NOT_FULFILLABLE","fulfilled":"WISH_NOT_FULFILLABLE"}}}
```
