<!-- dmg-core docs gen — не править -->

# Люди по списку uuid

Вид: UC (`useCase`) · id: `open-school/user/getUsersByIds` · открыт человеку · внешний модуль

Люди в порядке входа и без повторов. Кого нет ни в users, ни в unavailable, того сервис не знает.

## Связи

- → Работает с агрегатом: [Пользователь](user.md) (внешний модуль)
- ← Читает для агента: [Спросить агента](../agent/ask.md)
- ← Вызывает UC: [Выдать роль платформы](../member/grantRole.md), [Снять роль платформы](../member/revokeRole.md), [Запустить поток](../stream/activateStream.md), [Принять заявку в поток](../stream/approveEnrollmentRequest.md), [Завершить шаг](../stream/completeStep.md), [Указать исход студента](../stream/completeStudent.md), [Выйти из потока](../stream/dropStudent.md), [Записаться на поток](../stream/enrollStudent.md), [Доделать действия, на которые polis не ответил](../stream/index.md#finishPolisSteps), [Мониторинг бездействующих студентов](../stream/index.md#inactivitySweep), [Вернуть студента в поток](../stream/reinstateStudent.md), [Пригласить желающих при открытии набора](../wish/index.md#inviteWishers)
- ← Читает UC: [Приглашение на поток](../../openSchoolUi/courses/streamInvite.md), [Желание подтверждено](../../openSchoolUi/courses/wishConfirmed.md), [📊 Прогресс студента](../../openSchoolUi/learning/studyProgress.md), [Пора поставить итог](../../openSchoolUi/mentoring/index.md#outcomeDueTask), [📜 История шагов](../../openSchoolUi/mentoring/studentHistory.md), [🎯 Итог](../../openSchoolUi/mentoring/studentOutcome.md), [К отзыву дописали своё](../../openSchoolUi/peer-review/ownReviewWord.md), [Окно отзывов](../../openSchoolUi/peer-review/reviewCampaign.md), [🕓 Прежний текст](../../openSchoolUi/peer-review/reviewHistory.md), [💬 Мои отзывы](../../openSchoolUi/peer-review/reviewHub.md), [Отзыв](../../openSchoolUi/peer-review/reviewInput.md), [Новый отзыв](../../openSchoolUi/peer-review/reviewReceived.md), [Отзыв изменён](../../openSchoolUi/peer-review/reviewRevised.md), [Исправить отзыв](../../openSchoolUi/peer-review/reviewRevision.md), [Снять отзыв](../../openSchoolUi/peer-review/reviewTakeBack.md), [Отзывы: учёба закончена](../../openSchoolUi/peer-review/index.md#roundEndedTask), [Отзывы: уход из потока](../../openSchoolUi/peer-review/index.md#roundLeftTask), [💬 Отзывы потока](../../openSchoolUi/peer-review/scopeReviews.md), [👤 Профиль](../../openSchoolUi/profile/profile.md), [📥 Отзывы](../../openSchoolUi/profile/profileReviews.md), [🕐 Часовой пояс](../../openSchoolUi/profile/timeZone.md), [Школа](../../openSchoolUi/school/schoolHub.md), [Отзывы о школе](../../openSchoolUi/school/schoolReviews.md), [Пересмотр выпускников](../../openSchoolUi/streams/alumniReview.md), [📨 Заявка в поток](../../openSchoolUi/streams/enrollmentRequest.md), [Заявка в идущий поток](../../openSchoolUi/streams/index.md#enrollmentRequestTask), [📨 Заявки](../../openSchoolUi/streams/enrollmentRequests.md), [Заявка в группу студентов](../../openSchoolUi/streams/index.md#groupJoinTask), [Участник без основания](../../openSchoolUi/streams/index.md#groupOutsiderTask), [Участники без основания](../../openSchoolUi/streams/groupOutsiders.md), [⏰ Напомнить позже](../../openSchoolUi/streams/keepTerm.md), [Записали «перестал учиться»](../../openSchoolUi/streams/lapseRecorded.md), [Студент не занимается — скоро запись](../../openSchoolUi/streams/lapseReported.md), [Студент на паузе](../../openSchoolUi/streams/pauseReported.md), [📝 Анкета](../../openSchoolUi/streams/requestQuestionnaire.md), [↩️ Просьба вернуться](../../openSchoolUi/streams/returnRequest.md), [Просьба вернуться в поток](../../openSchoolUi/streams/index.md#returnRequestTask), [Карточка потока](../../openSchoolUi/streams/streamCard.md), [📋 Сравнение студентов](../../openSchoolUi/streams/streamCompare.md), [Итог дня потока](../../openSchoolUi/streams/streamDaySummary.md), [📝 Запись на поток](../../openSchoolUi/streams/streamEnroll.md), [Итог недели потока](../../openSchoolUi/streams/streamWeekSummary.md), [🎓 Карточка студента](../../openSchoolUi/streams/studentCard.md), [Новый студент](../../openSchoolUi/streams/studentEnrolled.md), [Студент покинул группу](../../openSchoolUi/streams/studentGroupLeft.md), [Студент не занимается](../../openSchoolUi/streams/index.md#studentIdleTask), [Студент покинул учёбу](../../openSchoolUi/streams/studentLeft.md), [📋 На мне](../../openSchoolUi/tasks/myTasks.md)

## Свойства

- `type`: query
- `callers`: guest, user, system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userIds` | string (uuid)[] | да | О ком спрашивают; длина любая |

### `output`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `users` | object[] (поля — в Def, отпечаток c437) | да | Известные люди |
| `unavailable` | string (uuid)[] | да | О ком спросить не у кого: сервис недоступен, в копии их нет. При работающем сервисе — пусто |
