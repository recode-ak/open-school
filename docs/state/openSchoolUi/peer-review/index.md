<!-- dmg-core docs gen — не править -->

# Отзывы

Карта графа: что есть и кто с кем связан. Логики внутри узлов (ветвления, порядок проверок), значений (сроки, лимиты), текстов интерфейса, вызовов вне графа (скрипты) и тестов здесь нет — они в коде, путь — строка «Код:».

Вид: UI-модуль (`uiModule`) · id: `openSchoolUi/peer-review`

Отзывы студентов и менторов: написание и чтение отзывов, задачи отзывов в «На мне».

Код: `platform/ui/src/peer-review/peer-review.ui-module.ts`

## Состав

| Вид | Узлов |
|---|---|
| Сторис | 5 |
| Экран | 9 |
| Уведомление | 5 |
| Действие экрана | 32 |
| Вклад | 2 |
| Вариант вклада | 2 |

## Сторис

| Узел | Описание | Свойства |
|---|---|---|
| [Прежний текст отзыва](readReviewHistory.md) `readReviewHistory` | Человек читает, что было в отзыве и в своём слове рядом с ним до правки или снятия. | hint: Посмотри, что было написано раньше; callers: user; goal: чтобы видеть, что и когда в отзыве изменили; start: openSchoolUi/peer-review/reviewHistory |
| [Отзывы потока](readScopeReviews.md) `readScopeReviews` | Человек читает отзывы участников потока по одному — повод, кто кому и текст — и возвращается к потоку. | hint: Узнай, что участники потока пишут друг о друге; callers: user; goal: чтобы увидеть, как участники потока оценивают учёбу и друг друга; start: openSchoolUi/peer-review/scopeReviews |
| [Своё слово рядом с отзывами](sayOwnReviewWord.md) `sayOwnReviewWord` | Тот, о ком написали отзывы, дописывает своё, исправляет или снимает его. | hint: Добавь своё рядом с отзывами о тебе; callers: user; goal: чтобы рядом с отзывами было видно и моё слово; start: openSchoolUi/peer-review/reviewOwnWord |
| [Отзывы после потока](writeFateReviews.md) `writeFateReviews` | Учёба студента в потоке кончилась: он и ментор пишут отзывы и нажимают «Готово». | hint: Напиши отзывы и нажми «Готово», пока окно открыто; callers: user; goal: чтобы ментор, соученики и школа узнали, что было полезно и что мешало; start: openSchoolUi/peer-review/reviewCampaign |
| [Отзывы](writeReviews.md) `writeReviews` | Человек выбирает своё открытое окно, пишет, кому хочет, и нажимает «Готово». | hint: Расскажи о менторе и соучениках, пока открыто окно отзывов; callers: user; goal: чтобы поделиться отзывом и помочь школе стать лучше; start: openSchoolUi/peer-review/reviewHub |

## Экран

| Узел | Описание | Свойства |
|---|---|---|
| [Окно отзывов](reviewCampaign.md) `reviewCampaign` | Кому человек может написать, что уже записал и отправил ли: до «Готово» отзывы не видит никто. Отправленный отзыв отсюда исправляют и снимают. | hint: Напиши, кому хочешь, и нажми «Готово»; examples: student, written, sent, opened, takenBack, left, leftStopped, mentor, mentorWritten, mentorSent, unnamed, closed, returned, missing |
| [Как писать отзыв](reviewGuide.md) `reviewGuide` | Справка по отзыву: что и как писать. Действий нет. | hint: Короткие принципы честного и полезного отзыва; examples: default |
| [🕓 Прежний текст](reviewHistory.md) `reviewHistory` | Что в отзыве и в своём слове рядом с ним было раньше, по одному тексту на странице: чьё, до какого дня и что с ним стало; первым — то, что стоит сейчас, если на карточке ему могло не хватить места. Видно всем, когда окно отзывов закрыто. | hint: Посмотри, что было написано до правки; examples: revised, erased, ownWord, whole, none, open, missing, longest |
| [💬 Мои отзывы](reviewHub.md) `reviewHub` | Открытые окна отзывов человека: о чьей учёбе, до какого часа и отправлено ли. | hint: Выбери окно, напиши отзыв и нажми «Готово»; examples: empty, student, mixed, paged |
| [Отзыв](reviewInput.md) `reviewInput` | Ввод отзыва одному человеку до «Готово»: текст можно переписать, и прежний никто не увидит. | hint: Напиши отзыв — он уйдёт, когда нажмёшь «Готово»; primary: write; examples: toPeer, toMentor, toMentorLeft, mentorToStudent, rewrite, rewriteLong, untitled, sent, opened, closed, returned, missing, noRecipient |
| [✍️ Дописать своё](reviewOwnWord.md) `reviewOwnWord` | Тот, о ком написали отзывы, ставит рядом своё слово — одно на все отзывы окна; его можно исправить и снять, прежнее остаётся видно. | hint: Добавь своё рядом с отзывами о тебе; primary: write; examples: first, said, longest, early, nothing, missing |
| [Исправить отзыв](reviewRevision.md) `reviewRevision` | Новый текст отправленного отзыва одному человеку: исправить, написать впервые или заново вместо снятого. Прежний текст остаётся виден. | hint: Отправь новый текст: прежний останется виден; primary: write; examples: revise, waiting, again, first, notSent, missing |
| [Снять отзыв](reviewTakeBack.md) `reviewTakeBack` | Вопрос перед снятием отправленного отзыва об одном человеке: отзыв отметят как снятый, прежний текст останется виден. | hint: Снять отзыв: прежний текст останется виден; examples: ask, unnamed, nothing, notSent, missing |
| [💬 Отзывы потока](scopeReviews.md) `scopeReviews` | Отзывы потока по одному, новые сверху: повод с потоком и сроком учёбы, дата, автор и адресат с ролью и статусом, сколько ответило, листание; изменён или снят, прежний текст и своё слово адресата. Видны отзывы только закрытых окон. | hint: Прочитай, что участники потока написали друг о друге; examples: empty, toMentor, toClassmate, toLeftStudent, revised, takenBack, longestOwnWord, unknownNames, longest |

## Уведомление

| Узел | Описание | Свойства |
|---|---|---|
| [К отзыву дописали своё](ownReviewWord.md) `ownReviewWord` | Автору отзыва сообщают, что тот, о ком он написал, дописал рядом своё или изменил это: поток и имя. Сам отзыв не меняется. | examples: student, unread, long |
| [Остались сутки](reviewLastDay.md) `reviewLastDay` | Тому, кто не нажал «Готово», за сутки до конца окна напоминают написать отзыв или отправить написанный. | examples: notWritten, notSent, noTitle, long |
| [Новый отзыв](reviewReceived.md) `reviewReceived` | Адресату сообщают, что окно закрылось и о нём написали: поток, авторы и кем они ему приходятся. | examples: several, one, unread, long |
| [Отзыв изменён](reviewRevised.md) `reviewRevised` | Адресату сообщают, что автор исправил отзыв о нём или написал новый после закрытия окна: поток, автор и кем он приходится. Прежний текст, если был, остаётся виден рядом. | examples: mentor, first, unread, long |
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
