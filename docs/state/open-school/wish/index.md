<!-- dmg-core docs gen — не править -->

# Желания

Карта графа: что есть и кто с кем связан. Логики внутри узлов (ветвления, порядок проверок), значений (сроки, лимиты), текстов интерфейса, вызовов вне графа (скрипты) и тестов здесь нет — они в коде, путь — строка «Код:».

Вид: Модуль (`module`) · id: `open-school/wish`

Желания пользователей пройти курс или модуль: фиксация сразу или после анкеты, отмена и реализация зачислением на поток.

Код: `platform/domain/src/wish/wish.module.ts`, `backend/wish/src/wish.module.ts`

## Связи

- → Зависит от: [Курсы](../course/index.md), [Проекты (open-polis)](../projects/index.md) (внешний модуль), [Анкеты](../questionnaire/index.md), [Анкеты (open-polis)](../questionnaires/index.md) (внешний модуль), [Потоки](../stream/index.md), [Задачи](../task/index.md), [Пользователи](../user/index.md) (внешний модуль)

## Состав

| Вид | Узлов |
|---|---|
| Агрегат | 1 |
| UC | 8 |
| Реакция на событие | 6 |
| Задание | 2 |
| Доменное правило | 4 |
| [Событие](events.md) | 3 |
| [Ошибка](errors.md) | 10 |

## Агрегат

| Узел | Описание | Свойства |
|---|---|---|
| [Желание](wish.md) `wish` | Желание пользователя пройти курс или модуль: фиксируется сразу или после анкеты, затем отменяется или реализуется зачислением на поток. |  |

## UC

| Узел | Описание | Свойства |
|---|---|---|
| [Прервать анкету курса](abandonCourseQuestionnaire.md) `abandonCourseQuestionnaire` | Закрывает круг анкеты в polis и снимает ждущее её желание. Анкета уже закончена — отказ. Повтор на прерванной безвреден. | type: command; callers: user |
| [Отменить желание](cancelWish.md) `cancelWish` | Отменяет текущее желание пользователя на курс или модуль: выраженное или подтверждённое. | type: command; callers: user |
| [Выразить желание пройти курс](createCourseWish.md) `createCourseWish` | Фиксирует желание пользователя пройти курс: сразу или после анкеты, если у курса есть пул анкеты. | type: command; callers: user |
| [Выразить желание пройти модуль](createModuleWish.md) `createModuleWish` | Фиксирует желание пользователя пройти отдельный модуль опубликованного курса. | type: command; callers: user |
| [Закончить анкету курса](finishCourseQuestionnaire.md) `finishCourseQuestionnaire` | Заканчивает анкету в polis и подтверждает ждущее её желание. Обязательный вопрос не отвечен — отказ, ничего не записано. Повтор безвреден. | type: command; callers: user |
| [Моя открытая анкета курса](getOpenCourseQuestionnaire.md) `getOpenCourseQuestionnaire` | Анкета курса, которую человек начал и не закончил, и сколько в ней осталось. Находит и перенесённую в polis. | type: query; callers: user |
| [Анкета подавшего заявку](getRequestQuestionnaire.md) `getRequestQuestionnaire` | Ответы анкеты курса человека, который просится в идущий поток: курс — из желаний человека, включающий модуль потока, анкета — последняя завершённая. Читает ментор потока, пока заявка ждёт решения. | type: query; callers: user |
| [Мои желания](listUserWishes.md) `listUserWishes` | Все желания вызывающего пользователя: любые статусы, курсы и модули. | type: query; callers: user |

## Реакция на событие

| Узел | Описание | Свойства | Связи | Код |
|---|---|---|---|---|
| <a id="abandonWish"></a>Пометить желание брошенным по прерыванию анкеты `open-school/wish/abandonWish` | Когда анкета курса прервана (решением пользователя; по простою анкеты больше не прерываются, причина `timeout` — только у лежащих записей), его ожидающее анкету желание на этот курс становится брошенным; остальные желания и чужие анкеты не затрагиваются. |  | → Подписана на: [Анкета прервана](../questionnaire/events.md#questionnaire/abandoned)<br>→ Работает с агрегатом: [Желание](wish.md)<br>← Выполняет: [Хочет учиться](../student-path/index.md#want) | `platform/domain/src/wish/wish/er/abandon-wish.er.ts`, `backend/wish/src/wish/er/abandon-wish.er.ts` |
| <a id="confirmWish"></a>Подтвердить желание по завершении анкеты `open-school/wish/confirmWish` | Когда пользователь завершил анкету курса, его ожидающее анкету желание на этот курс становится подтверждённым; остальные желания и чужие анкеты не затрагиваются. |  | → Публикует: [Желание подтверждено](events.md#wish/confirmed)<br>→ Подписана на: [Анкета завершена](../questionnaire/events.md#questionnaire/completed)<br>→ Работает с агрегатом: [Желание](wish.md)<br>← Выполняет: [Решает открыть поток](../mentor-stream/index.md#plan), [Хочет учиться](../student-path/index.md#want) | `platform/domain/src/wish/wish/er/confirm-wish.er.ts`, `backend/wish/src/wish/er/confirm-wish.er.ts` |
| <a id="fulfillWish"></a>Отметить желание реализованным `open-school/wish/fulfillWish` | Когда студент зачислен на поток или его заявку в идущий поток приняли, его желания пройти курс этого модуля или сам модуль становятся реализованными; остальные желания не меняются. |  | → Вызывает UC: [Курсы, включающие модуль](../course/getCoursesIncludingModule.md), [Тот же модуль](../course/getSameModules.md)<br>→ Подписана на: [Студент зачислен](../stream/events.md#student/enrolled), [Заявка в идущий поток принята](../stream/events.md#student/requestApproved)<br>→ Работает с агрегатом: [Желание](wish.md)<br>← Выполняет: [Записывается в поток](../student-path/index.md#join) | `platform/domain/src/wish/wish/er/fulfill-wish.er.ts`, `backend/wish/src/wish/er/fulfill-wish.er.ts` |
| <a id="inviteWishers"></a>Пригласить желающих при открытии набора `open-school/wish/inviteWishers` | Когда создан поток, желающие пройти его курс (если модуль стартовый) или сам модуль получают приглашение на поток; без telegramId приглашение пропускается с предупреждением. |  | → Вызывает UC: [Курсы, начинающиеся с модуля](../course/getCoursesStartingWithModule.md), [Тот же модуль](../course/getSameModules.md), [Наличие потока](../stream/getStreamPresence.md), [Люди по списку uuid](../user/getUsersByIds.md) (внешний модуль)<br>→ Публикует: [Желающий приглашён на поток](events.md#wish/invited)<br>→ Подписана на: [Поток создан](../stream/events.md#stream/created)<br>→ Работает с агрегатом: [Желание](wish.md)<br>← Выполняет: [Набирает студентов](../mentor-stream/index.md#recruit), [Ждёт набора](../student-path/index.md#open) | `platform/domain/src/wish/wish/er/invite-wishers.er.ts`, `backend/wish/src/wish/er/invite-wishers.er.ts` |
| <a id="settleCourseWish"></a>Решить желание по концу анкеты `open-school/wish/settleCourseWish` | На весть polis «круг закрыт» читает круг; анкета курса закончена — ждущее её желание подтверждено, прервана — снято. Чужой круг, другой повод, прошлая попытка и повтор вести ничего не меняют. |  | → Вызывает UC: [Круг целиком](../questionnaires/getRound.md) (внешний модуль)<br>→ Публикует: [Желание подтверждено](events.md#wish/confirmed)<br>→ Подписана на: [Круг закрыт](../questionnaires/events.md#round/closed) (внешний модуль)<br>→ Работает с агрегатом: [Желание](wish.md) | `platform/domain/src/wish/wish/er/settle-course-wish.er.ts`, `backend/wish/src/wish/er/settle-course-wish.er.ts` |
| <a id="wishFromNextChoice"></a>Желание по выбору «что дальше» `open-school/wish/wishFromNextChoice` | Когда выпускник выбрал «учиться дальше» или «повторить», появляется желание пройти следующий или тот же модуль — при открытии набора придёт приглашение; смена выбора отменяет желание прошлого выбора, выраженные самим желания не меняются. |  | → Вызывает UC: [Место модуля в курсе](../course/getModulePlace.md)<br>→ Подписана на: [Студент выбрал, что дальше](../stream/events.md#student/nextPreferenceChosen)<br>→ Работает с агрегатом: [Желание](wish.md)<br>← Выполняет: [Выбирает, что дальше](../student-path/index.md#next) | `platform/domain/src/wish/wish/er/wish-from-next-choice.er.ts`, `backend/wish/src/wish/er/wish-from-next-choice.er.ts` |

## Задание

| Узел | Описание | Свойства | Связи | Код |
|---|---|---|---|---|
| <a id="remindCourseQuestionnaires"></a>Напомнить о незаконченных анкетах курса `open-school/wish/remindCourseQuestionnaires` | Раз в час, с 9 до 21 по школе, ищет начатые анкеты курса, где человек молчит сутки или неделю, и просит напомнить. О перенесённых в polis анкетах молчит. Анкету не закрывает. |  | → Вызывает UC: [Ход открытых кругов](../questionnaires/listRoundProgress.md) (внешний модуль)<br>→ Публикует: [Пора напомнить об анкете](events.md#wish/reminded)<br>→ Работает с агрегатом: [Желание](wish.md) | `platform/domain/src/wish/wish/job/remind-course-questionnaires.job.ts`, `backend/wish/src/wish/job/remind-course-questionnaires.job.ts` |
| <a id="syncCourseRounds"></a>Свести желания с анкетами polis `open-school/wish/syncCourseRounds` | Раз в час закрывает анкеты курса старше часа, которых не ждёт ни одно желание, и решает желания, чья анкета уже кончилась. Анкеты, перенесённые в polis, не закрывает. Polis молчит — ничего не меняет. |  | → Вызывает UC: [Закрыть круг](../questionnaires/closeRound.md) (внешний модуль), [Круг целиком](../questionnaires/getRound.md) (внешний модуль), [Ход открытых кругов](../questionnaires/listRoundProgress.md) (внешний модуль)<br>→ Публикует: [Желание подтверждено](events.md#wish/confirmed)<br>→ Работает с агрегатом: [Желание](wish.md) | `platform/domain/src/wish/wish/job/sync-course-rounds.job.ts`, `backend/wish/src/wish/job/sync-course-rounds.job.ts` |
