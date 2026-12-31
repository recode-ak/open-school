<!-- dmg-core docs gen — не править -->

# Поток

Вид: UC (`useCase`) · id: `open-school/stream/getStream` · открыт человеку

Поток по идентификатору с признаками права правки, управления и допустимых переходов.

Код: `platform/domain/src/stream/stream/uc/get-stream.uc.ts`, `backend/stream/src/stream/uc/get-stream.uc.ts`

## Связи

- → Отказывает ошибкой: [Поток не найден](errors.md#stream/STREAM_NOT_FOUND)
- → Работает с агрегатом: [Поток](stream.md)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Вызывает UC: [Анкета подавшего заявку](../wish/getRequestQuestionnaire.md)
- ← Читает UC: [Приглашение на поток](../../openSchoolUi/courses/streamInvite.md), [Открылся набор](../../openSchoolUi/courses/wishInvited.md), [⏸ Пауза](../../openSchoolUi/learning/pauseTerm.md), [Урок программы](../../openSchoolUi/learning/programLesson.md), [Проект программы](../../openSchoolUi/learning/programProject.md), [Шаг программы](../../openSchoolUi/learning/programStep.md), [Шаг завершён](../../openSchoolUi/learning/stepDone.md), [📖 Программа модуля](../../openSchoolUi/learning/streamProgram.md), [📊 Прогресс студента](../../openSchoolUi/learning/studyProgress.md), [Учёба стоит](../../openSchoolUi/learning/index.md#studyStalledTask), [Шаг занятия](../../openSchoolUi/learning/studyStep.md), [Ментору напомнили о твоей задаче](../../openSchoolUi/learning/waitNoticed.md), [Пора поставить итог](../../openSchoolUi/mentoring/index.md#outcomeDueTask), [📜 История шагов](../../openSchoolUi/mentoring/studentHistory.md), [🎯 Итог](../../openSchoolUi/mentoring/studentOutcome.md), [К отзыву дописали своё](../../openSchoolUi/peer-review/ownReviewWord.md), [Окно отзывов](../../openSchoolUi/peer-review/reviewCampaign.md), [Отзыв](../../openSchoolUi/peer-review/reviewInput.md), [Остались сутки](../../openSchoolUi/peer-review/reviewLastDay.md), [✍️ Дописать своё](../../openSchoolUi/peer-review/reviewOwnWord.md), [Новый отзыв](../../openSchoolUi/peer-review/reviewReceived.md), [Отзыв изменён](../../openSchoolUi/peer-review/reviewRevised.md), [Исправить отзыв](../../openSchoolUi/peer-review/reviewRevision.md), [Окно отзывов закрылось](../../openSchoolUi/peer-review/reviewWindowClosed.md), [Отзывы: учёба закончена](../../openSchoolUi/peer-review/index.md#roundEndedTask), [Отзывы: уход из потока](../../openSchoolUi/peer-review/index.md#roundLeftTask), [🧭 Менторство](../../openSchoolUi/profile/profileMentoring.md), [📥 Отзывы](../../openSchoolUi/profile/profileReviews.md), [Ты больше не в группе студентов](../../openSchoolUi/streams/alumniGroupExcluded.md), [Поток можно завершить](../../openSchoolUi/streams/index.md#completableTask), [Заявка принята](../../openSchoolUi/streams/enrollmentApproved.md), [Заявка отклонена](../../openSchoolUi/streams/enrollmentDeclined.md), [📨 Заявка в поток](../../openSchoolUi/streams/enrollmentRequest.md), [Заявка в идущий поток](../../openSchoolUi/streams/index.md#enrollmentRequestTask), [📨 Заявки](../../openSchoolUi/streams/enrollmentRequests.md), [Записали «перестал учиться»](../../openSchoolUi/streams/lapseRecorded.md), [Студент не занимается — скоро запись](../../openSchoolUi/streams/lapseReported.md), [Скоро запишем «перестал учиться»](../../openSchoolUi/streams/lapseWarning.md), [Студент на паузе](../../openSchoolUi/streams/pauseReported.md), [Просьба вернуться не принята](../../openSchoolUi/streams/returnDeclined.md), [↩️ Просьба вернуться](../../openSchoolUi/streams/returnRequest.md), [📨 Попроситься обратно?](../../openSchoolUi/streams/returnRequestConfirm.md), [📨 Просьба отправлена](../../openSchoolUi/streams/returnRequestSent.md), [Просьба вернуться в поток](../../openSchoolUi/streams/index.md#returnRequestTask), [Пора запустить поток](../../openSchoolUi/streams/index.md#startDueTask), [Карточка потока](../../openSchoolUi/streams/streamCard.md), [📋 Сравнение студентов](../../openSchoolUi/streams/streamCompare.md), [🎓 Поток завершён](../../openSchoolUi/streams/streamCompleted.md), [📋 Детали потока](../../openSchoolUi/streams/streamDetails.md), [✏️ Изменить поток](../../openSchoolUi/streams/streamEdit.md), [📝 Запись на поток](../../openSchoolUi/streams/streamEnroll.md), [✅ Запись прошла](../../openSchoolUi/streams/streamEnrolled.md), [✏️ Срок без занятий](../../openSchoolUi/streams/streamIdleTerm.md), [🚀 Поток начался](../../openSchoolUi/streams/streamLaunched.md), [🚪 Ты покинул учёбу](../../openSchoolUi/streams/streamLeft.md), [🤔 Что дальше?](../../openSchoolUi/streams/streamNext.md), [✅ Выбор записан](../../openSchoolUi/streams/streamNextChosen.md), [Поток завершён: сообщение в тему](../../openSchoolUi/streams/streamTopicFinished.md), [Тема потока создана: приветствие](../../openSchoolUi/streams/streamTopicWelcome.md), [🎓 Карточка студента](../../openSchoolUi/streams/studentCard.md), [Новый студент](../../openSchoolUi/streams/studentEnrolled.md), [Студент покинул группу](../../openSchoolUi/streams/studentGroupLeft.md), [Студент не занимается](../../openSchoolUi/streams/index.md#studentIdleTask), [Ментор знает о простое](../../openSchoolUi/streams/studentKept.md), [Ты перестал учиться](../../openSchoolUi/streams/studentLapsed.md), [Студент покинул учёбу](../../openSchoolUi/streams/studentLeft.md), [Возврат в поток](../../openSchoolUi/streams/studentReinstated.md), [🎓 Итог по модулю](../../openSchoolUi/streams/studyOutcome.md), [🎓 Итог по модулю изменён](../../openSchoolUi/streams/studyOutcomeChanged.md), [Ты больше не в группе студентов](../../openSchoolUi/streams/topicGroupExcluded.md), [Ты больше не в группе студентов](../../openSchoolUi/streams/topicGroupExcludedOnChoice.md), [⏳ Тема потока скоро удалится](../../openSchoolUi/streams/topicRemovalSoon.md)

## Свойства

- `type`: query
- `callers`: user, guest, system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `streamId` | string (uuid) | да | Идентификатор потока |

### `output`

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |  |
| `createdAt` | integer | да | Время создания |  |
| `updatedAt` | integer | да | Время изменения |  |
| `version` | integer | нет | Версия сущности (оптимистичная блокировка) |  |
| `schoolId` | string (uuid) | да | Идентификатор школы |  |
| `mentorId` | string (uuid) | да | Идентификатор ментора потока |  |
| `moduleId` | string (uuid) | да | Идентификатор модуля потока |  |
| `title` | string | да | Заголовок потока |  |
| `description` | string | да | Описание потока |  |
| `startDate` | integer | да | Время начала потока |  |
| `venue` | string | нет | Место встречи потока: адрес или ссылка; нет — не указано |  |
| `status` | "enrollment" \| "active" \| "completed" \| "archived" | да | Статус потока: набор, идёт, завершён, в архиве |  |
| `goal` | string | нет | Цель обучения |  |
| `result` | string | нет | Результат обучения |  |
| `rules` | string | нет | Правила прохождения |  |
| `additional` | string | нет | Дополнительные материалы |  |
| `targetAudience` | string | нет | Целевая аудитория |  |
| `completedAt` | integer | нет | Время завершения потока |  |
| `contentSnapshot` | object[] (поля — в Def, отпечаток d569) | да | Снимок контента модуля на момент создания потока |  |
| `requiresEnrollmentKey` | boolean | да | Для зачисления нужно кодовое слово |  |
| `idleTermDays` | integer | да | Срок без занятий в днях: свой срок потока или 30 по умолчанию |  |
| `polisId` | string (uuid) | да | Идентификатор полиса потока |  |
| `topicRemovalDay` | string | нет | День удаления темы потока в зоне школы: ГГГГ-ММ-ДД; живой темы или срока нет — поля нет |  |
| `canManage` | boolean | да | Вызывающий управляет потоком |  |
| `canActivate` | boolean | да | Управляет потоком и его можно запустить |  |
| `canComplete` | boolean | да | Управляет потоком и его можно завершить |  |
| `canDecideRequests` | boolean | да | Вызывающий — ментор потока: вправе решать по заявкам в идущий поток |  |
| `canReinstate` | boolean | да | Вызывающий — ментор потока и поток идёт: можно вернуть выбывшего студента |  |
| `canArchive` | boolean | да | Управляет потоком и его можно отправить в архив |  |
| `canEditDescription` | boolean | да | Вправе править тексты потока: право правки и поток не в архиве |  |
| `canEditEnrollment` | boolean | да | Вправе править кодовое слово: право правки и поток в наборе или идёт; дату старта — только в наборе |  |
| `isEnrolling` | boolean | да | Поток в наборе: студент может записаться |  |
| `startDue` | "today" \| "past" | нет | Поток в наборе и пора запустить (с 09:00 по школе в день старта): today — день старта сегодня, past — прошёл; не пора — поля нет |  |
| `acceptsEntry` | boolean | да | Набор или поток идёт — вход по записи или заявке |  |
| `completionBlockers` | object (поля — в Def, отпечаток cb0a) | нет | Кто мешает завершить поток: есть только при canComplete (право управления и поток идёт); пусто и 0 — завершать можно |  |

Служебные поля (нужны приложению, предмет не описывают):

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `enrollmentKeyChangedAt` | integer | нет | Время последней смены кодового слова |  |
