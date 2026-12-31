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
| Экран | 7 |
| Уведомление | 5 |
| Действие экрана | 25 |
| Вклад | 2 |
| Вариант вклада | 2 |

## Сторис

| Узел | Описание | Свойства |
|---|---|---|
| [Отзывы потока](readScopeReviews.md) `readScopeReviews` | Человек читает отзывы участников потока по одному — повод, кто кому и текст — и возвращается к потоку. | hint: Узнай, что участники потока пишут друг о друге; callers: user; goal: чтобы увидеть, как участники потока оценивают учёбу и друг друга; start: openSchoolUi/peer-review/scopeReviews |
| [Отзыв целиком](readWholeReview.md) `readWholeReview` | Человек дочитывает отзыв или ответ на него, который не поместился на карточке. | hint: Дочитай то, что не поместилось; callers: user; goal: чтобы прочесть отзыв до конца; start: openSchoolUi/peer-review/wholeReview |
| [Ответ на отзывы](sayOwnReviewWord.md) `sayOwnReviewWord` | Тот, о ком написали отзывы, отвечает на них или редактирует ответ. | hint: Ответь на отзывы о тебе; callers: user; goal: чтобы рядом с отзывами был виден и мой ответ; start: openSchoolUi/peer-review/reviewOwnWord |
| [Отзывы после потока](writeFateReviews.md) `writeFateReviews` | Учёба студента в потоке кончилась: он пишет о менторе, ментор — о нём, затем студент, если хочет, — о соучениках, по одному. Написанное редактируют в любой день. | hint: Напиши отзыв, пока окно открыто; callers: user; goal: чтобы ментор, соученики и школа узнали, что было полезно и что мешало; start: openSchoolUi/peer-review/reviewInput |
| [Отзывы](writeReviews.md) `writeReviews` | Человек выбирает своё открытое окно и пишет отзывы по одному. | hint: Расскажи о менторе и соучениках, пока открыто окно отзывов; callers: user; goal: чтобы поделиться отзывом и помочь школе стать лучше; start: openSchoolUi/peer-review/reviewHub |

## Экран

| Узел | Описание | Свойства |
|---|---|---|
| [Окно отзывов](reviewCampaign.md) `reviewCampaign` | О ком человек уже написал и о ком ещё может: написанное редактируют, пропущенное дописывают в любой день. | hint: Напиши отзыв или отредактируй написанный; examples: student, finished, skipped, left, leftStopped, mentor, mentorFinished, unnamed, closed, returned, missing |
| [Как писать отзыв](reviewGuide.md) `reviewGuide` | Справка по отзыву: что и как писать. Действий нет. | hint: Короткие принципы честного и полезного отзыва; examples: default |
| [💬 Мои отзывы](reviewHub.md) `reviewHub` | Открытые окна отзывов человека: о чьей учёбе, до какого часа и ответил ли. | hint: Выбери окно и напиши отзыв; examples: empty, student, mixed, paged |
| [Отзыв](reviewInput.md) `reviewInput` | Отзыв одному человеку: написать или отредактировать. Первым пишут о менторе (ментор — о студенте), его можно пропустить; о соучениках — после, по желанию. | hint: Напиши отзыв или пропусти; primary: write; examples: toMentor, toMentorLeft, mentorToStudent, toPeer, unsent, edit, editLong, untitled, mentorFirst, closed, returned, missing, noRecipient |
| [💬 Ответить](reviewOwnWord.md) `reviewOwnWord` | Тот, о ком написали отзывы, отвечает на них — одним текстом на все отзывы окна; его можно отредактировать. | hint: Ответь на отзывы о тебе; primary: write; examples: first, said, longest, early, nothing, missing |
| [💬 Отзывы потока](scopeReviews.md) `scopeReviews` | Отзывы потока по одному, новые сверху: повод с потоком и сроком учёбы, дата, автор и адресат с ролью и статусом, сколько ответило, листание, текст и ответ адресата. Видны отзывы только закрытых окон. | hint: Прочитай, что участники потока написали друг о друге; examples: empty, toMentor, toClassmate, toLeftStudent, answered, mine, longestOwnWord, unknownNames, longest |
| [🕓 Целиком](wholeReview.md) `wholeReview` | Отзыв и ответ на него целиком, по одному тексту на странице: чьи и когда написаны. Видно всем, когда окно отзывов закрыто. | hint: Дочитай то, что не поместилось; examples: review, ownWord, missing, longest |

## Уведомление

| Узел | Описание | Свойства |
|---|---|---|
| [На отзыв ответили](ownReviewWord.md) `ownReviewWord` | Автору отзыва сообщают, что тот, о ком он написал, ответил или отредактировал ответ: поток и имя. Сам отзыв не меняется. | examples: student, unread, long |
| [Остался один день](reviewLastDay.md) `reviewLastDay` | Тому, кто ещё не написал и не пропустил отзыв, за сутки до конца окна напоминают о нём. | examples: titled, noTitle, long |
| [Новый отзыв](reviewReceived.md) `reviewReceived` | Адресату сообщают, что окно закрылось и о нём написали: поток, авторы и кем они ему приходятся. | examples: several, one, unread, long |
| [Отзыв отредактирован](reviewRevised.md) `reviewRevised` | Адресату сообщают, что автор отредактировал отзыв о нём или написал новый после закрытия окна: поток, автор и кем он приходится. | examples: mentor, first, unread, long |
| [Окно отзывов закрылось](reviewWindowClosed.md) `reviewWindowClosed` | Тому, кто до срока не написал и не пропустил отзыв, сообщают, что время вышло. | examples: titled, unread, long |

## Вклад

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="roundEndedTask"></a>Отзывы: учёба закончена `openSchoolUi/peer-review/roundEndedTask` | Задача «На мне»: учёба студента закончилась, окно отзывов открыто — написать или пропустить. | key: peer-review.ended; data: { askedId: string (uuid), firstId: string (uuid), streamTitle: string, heading: "mentor" \| "mentor_advanced" \| "mentor_not_advanced" \| "mentor_unfinished" \| "mentor_self" \| "mentor_stopped" \| "subject" \| "subject_advanced" \| "subject_not_advanced" \| "subject_unfinished" \| "subject_self" \| "subject_stopped", whom: "student" \| "mentor" \| "everyone", name: string, until: string } | → Вкладывает в место: [Вид задачи](../tasks/index.md#taskKind)<br>→ Читает UC: [Мой ответ в круге](../../open-school/questionnaires/getMyAnswer.md) (внешний модуль), [Поток](../../open-school/stream/getStream.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль) |
| <a id="roundLeftTask"></a>Отзывы: уход из потока `openSchoolUi/peer-review/roundLeftTask` | Задача «На мне»: студент ушёл из потока, окно отзывов открыто — написать или пропустить. | key: peer-review.left; data: { askedId: string (uuid), firstId: string (uuid), streamTitle: string, heading: "mentor" \| "mentor_advanced" \| "mentor_not_advanced" \| "mentor_unfinished" \| "mentor_self" \| "mentor_stopped" \| "subject" \| "subject_advanced" \| "subject_not_advanced" \| "subject_unfinished" \| "subject_self" \| "subject_stopped", whom: "student" \| "mentor" \| "everyone", name: string, until: string } | → Вкладывает в место: [Вид задачи](../tasks/index.md#taskKind)<br>→ Читает UC: [Мой ответ в круге](../../open-school/questionnaires/getMyAnswer.md) (внешний модуль), [Поток](../../open-school/stream/getStream.md), [Люди по списку uuid](../../open-school/user/getUsersByIds.md) (внешний модуль) |

## Вариант вклада

| Узел | Описание | Свойства | Связи |
|---|---|---|---|
| <a id="roundEndedTask/write"></a>✍️ Написать отзыв `openSchoolUi/peer-review/roundEndedTask/write` | Открывает ввод отзыва: студенту — о менторе, ментору — о студенте; не прочитано, о ком, — «Мои отзывы». | hint: Написать отзыв или пропустить; kind: go; effect: откроется ввод отзыва | → Ведёт на экран: [💬 Мои отзывы](reviewHub.md), [Отзыв](reviewInput.md) |
| <a id="roundLeftTask/write"></a>✍️ Написать отзыв `openSchoolUi/peer-review/roundLeftTask/write` | Открывает ввод отзыва: студенту — о менторе, ментору — о студенте; не прочитано, о ком, — «Мои отзывы». | hint: Написать отзыв или пропустить; kind: go; effect: откроется ввод отзыва | → Ведёт на экран: [💬 Мои отзывы](reviewHub.md), [Отзыв](reviewInput.md) |
