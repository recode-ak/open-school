<!-- dmg-core docs gen — не править -->

# Отзывы

Карта графа: что есть и кто с кем связан. Логики внутри узлов (ветвления, порядок проверок), значений (сроки, лимиты), текстов интерфейса, вызовов вне графа (скрипты) и тестов здесь нет — они в коде, путь — строка «Код:».

Вид: UI-модуль (`uiModule`) · id: `openSchoolUi/peer-review`

Отзывы студентов и менторов: написание и чтение отзывов, задачи отзывов в «На мне».

Код: `platform/ui/src/peer-review/peer-review.ui-module.ts`

## Состав

| Вид | Узлов |
|---|---|
| Сторис | 3 |
| Экран | 5 |
| Уведомление | 3 |
| Действие экрана | 14 |
| Вклад | 2 |
| Вариант вклада | 2 |

## Сторис

| Узел | Описание | Свойства |
|---|---|---|
| [Отзывы потока](readScopeReviews.md) `readScopeReviews` | Человек читает отзывы участников потока по одному — повод, кто кому и текст — и возвращается к потоку. | hint: Узнай, что участники потока пишут друг о друге; callers: user; goal: чтобы увидеть, как участники потока оценивают учёбу и друг друга; start: openSchoolUi/peer-review/scopeReviews |
| [Отзывы после потока](writeFateReviews.md) `writeFateReviews` | Учёба студента в потоке кончилась: он и ментор пишут отзывы и нажимают «Готово». | hint: Напиши отзывы и нажми «Готово», пока окно открыто; callers: user; goal: чтобы ментор, соученики и школа узнали, что было полезно и что мешало; start: openSchoolUi/peer-review/reviewCampaign |
| [Отзывы](writeReviews.md) `writeReviews` | Человек выбирает своё открытое окно, пишет, кому хочет, и нажимает «Готово». | hint: Расскажи о менторе и соучениках, пока открыто окно отзывов; callers: user; goal: чтобы поделиться отзывом и помочь школе стать лучше; start: openSchoolUi/peer-review/reviewHub |

## Экран

| Узел | Описание | Свойства |
|---|---|---|
| [Окно отзывов](reviewCampaign.md) `reviewCampaign` | Кому человек может написать, что уже записал и отправил ли: до «Готово» отзывы не видит никто. | hint: Напиши, кому хочешь, и нажми «Готово»; examples: student, written, sent, opened, left, leftStopped, mentor, mentorWritten, mentorSent, unnamed, closed, returned, missing |
| [Как писать отзыв](reviewGuide.md) `reviewGuide` | Справка по отзыву: что и как писать. Действий нет. | hint: Короткие принципы честного и полезного отзыва; examples: default |
| [💬 Мои отзывы](reviewHub.md) `reviewHub` | Открытые окна отзывов человека: о чьей учёбе, до какого часа и отправлено ли. | hint: Выбери окно, напиши отзыв и нажми «Готово»; examples: empty, student, mixed, paged |
| [Отзыв](reviewInput.md) `reviewInput` | Ввод отзыва одному человеку; до «Готово» текст можно переписать. | hint: Напиши отзыв — он уйдёт, когда нажмёшь «Готово»; primary: write; examples: toPeer, toMentor, toMentorLeft, mentorToStudent, rewrite, rewriteLong, untitled, sent, opened, closed, returned, missing, noRecipient |
| [💬 Отзывы потока](scopeReviews.md) `scopeReviews` | Отзывы потока по одному, новые сверху: повод с потоком и сроком учёбы, дата, автор и адресат с ролью и статусом, сколько ответило, листание. Видны отзывы только закрытых окон. | hint: Прочитай, что участники потока написали друг о друге; examples: empty, toMentor, toClassmate, toLeftStudent, unknownNames, longest |

## Уведомление

| Узел | Описание | Свойства |
|---|---|---|
| [Остались сутки](reviewLastDay.md) `reviewLastDay` | Тому, кто не нажал «Готово», за сутки до конца окна напоминают написать отзыв или отправить написанный. | examples: notWritten, notSent, noTitle, long |
| [Новый отзыв](reviewReceived.md) `reviewReceived` | Адресату сообщают, что окно закрылось и о нём написали: поток, авторы и кем они ему приходятся. | examples: several, one, unread, long |
| [Окно отзывов закрылось](reviewWindowClosed.md) `reviewWindowClosed` | Тому, кто не нажал «Готово» до срока, сообщают, что окно закрылось: отзыв не написан или остался неотправленным. | examples: notWritten, notSent, unread, long |

## Вклад

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="roundEndedTask"></a>Отзывы: учёба закончена `openSchoolUi/peer-review/roundEndedTask` | Задача «На мне»: учёба студента закончилась, окно отзывов открыто — написать и нажать «Готово». | key: peer-review.ended; data: { askedId: string (uuid), streamTitle: string, heading: "mentor" \| "mentor_advanced" \| "mentor_not_advanced" \| "mentor_unfinished" \| "mentor_self" \| "mentor_stopped" \| "subject" \| "subject_advanced" \| "subject_not_advanced" \| "subject_unfinished" \| "subject_self" \| "subject_stopped", whom: "student" \| "mentor" \| "everyone", name: string, written: boolean, done: integer, total: integer, until: string } | → Вкладывает в место: [Вид задачи](../tasks/index.md#taskKind)<br>→ Читает UC: [Мой ответ в круге](../../open-school/questionnaires/getMyAnswer.md) (внешний модуль), [Поток](../../open-school/stream/getStream.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль) |
| <a id="roundLeftTask"></a>Отзывы: уход из потока `openSchoolUi/peer-review/roundLeftTask` | Задача «На мне»: студент ушёл из потока, окно отзывов открыто — написать и нажать «Готово». | key: peer-review.left; data: { askedId: string (uuid), streamTitle: string, heading: "mentor" \| "mentor_advanced" \| "mentor_not_advanced" \| "mentor_unfinished" \| "mentor_self" \| "mentor_stopped" \| "subject" \| "subject_advanced" \| "subject_not_advanced" \| "subject_unfinished" \| "subject_self" \| "subject_stopped", whom: "student" \| "mentor" \| "everyone", name: string, written: boolean, done: integer, total: integer, until: string } | → Вкладывает в место: [Вид задачи](../tasks/index.md#taskKind)<br>→ Читает UC: [Мой ответ в круге](../../open-school/questionnaires/getMyAnswer.md) (внешний модуль), [Поток](../../open-school/stream/getStream.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль) |

## Вариант вклада

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="roundEndedTask/write"></a>✍️ Написать отзыв `openSchoolUi/peer-review/roundEndedTask/write` | Открывает окно отзывов: кому написать, что записано и «Готово». | hint: Выбрать, кому написать, и нажать «Готово»; kind: go; effect: откроется окно отзывов этого потока | → Ведёт на экран: [Окно отзывов](reviewCampaign.md) |
| <a id="roundLeftTask/write"></a>✍️ Написать отзыв `openSchoolUi/peer-review/roundLeftTask/write` | Открывает окно отзывов: кому написать, что записано и «Готово». | hint: Выбрать, кому написать, и нажать «Готово»; kind: go; effect: откроется окно отзывов этого потока | → Ведёт на экран: [Окно отзывов](reviewCampaign.md) |
