<!-- dmg-core docs gen — не править -->

# Спросить агента

Вид: UC (`useCase`) · id: `open-school/agent/ask` · открыт человеку

Задаёт агенту вопрос в текущем или новом разговоре.

## Связи

- → Читает для агента: [Курс](../course/getCourse.md), [Курс модуля](../course/getCourseByModule.md), [Урок](../course/getLesson.md), [Модуль](../course/getModule.md), [Место модуля в курсе](../course/getModulePlace.md), [Снимок контента модуля](../course/getModuleSnapshot.md), [Шаг](../course/getStep.md), [Шаги уроков](../course/getStepsByLessons.md), [Курсы](../course/listCourses.md), [Модули](../course/listModules.md), [Кто я](../member/getMe.md), [У кого закрыта личка бота](../member/listClosedChannels.md), [Адресаты отзывов в кампании](../peer-review/getCampaignRecipients.md), [Мои кампании отзывов](../peer-review/getMyCampaigns.md), [Мой отзыв адресату](../peer-review/getMyReview.md), [Поводы отзывов](../peer-review/getReviewOccasions.md), [Мои отзывы в окне к закрытию](../peer-review/getWindowMiss.md), [Отзывы о человеке](../peer-review/listReviewsAbout.md), [Факты отзывов скоупа](../peer-review/listScopeFacts.md), [Отзывы скоупов](../peer-review/listScopeReviews.md), [Получить анкету](../questionnaire/getQuestionnaire.md), [Получить анкеты пользователя](../questionnaire/getQuestionnairesByUser.md), [Получить анкету для респондента](../questionnaire/getRespondentView.md), [Итоги курса](../stream/getCourseOutcomes.md), [Использование курса](../stream/getCourseUsage.md), [Попытки записаться на поток](../stream/getEnrollmentAttempts.md), [Ссылка в группу студентов](../stream/getGroupInvite.md), [Заявка на вход в группу](../stream/getGroupJoinRequest.md), [Участник без основания](../stream/getGroupOutsider.md), [Ссылка в группу с заявкой](../stream/getGroupRequestLink.md), [Основание остаться в группе студентов](../stream/getGroupStanding.md), [Номер следующего потока](../stream/getNextStreamNumber.md), [Поток](../stream/getStream.md), [Кодовое слово потока](../stream/getStreamEnrollmentKey.md), [Шаги уроков потока](../stream/getStreamLessonSteps.md), [Состав потока](../stream/getStreamMembers.md), [Прогресс студентов потока](../stream/getStreamProgress.md), [Шаг потока](../stream/getStreamStep.md), [История шагов студента](../stream/getStudentHistory.md), [Простой студента](../stream/getStudentIdle.md), [Запись студента в потоке](../stream/getStudentInStream.md), [Прогресс студента](../stream/getStudentProgress.md), [Сколько ждёт запись](../stream/getStudentWait.md), [Менторство человека](../stream/getUserMentoring.md), [Учёба человека](../stream/getUserStudy.md), [Пересмотр выпускников](../stream/listAlumniReview.md), [Заявки в поток](../stream/listEnrollmentRequests.md), [Участники без основания](../stream/listGroupOutsiders.md), [Мои записи](../stream/listOwnStudents.md), [Карточки потоков](../stream/listStreamCards.md), [Предпросмотр обновления контента потока](../stream/previewStreamContentSync.md), [Мои задачи](../task/listMyTasks.md), [Люди по списку uuid](../user/getUsersByIds.md) (внешний модуль), [Анкета подавшего заявку](../wish/getRequestQuestionnaire.md), [Мои желания](../wish/listUserWishes.md)
- → Работает с агрегатом: [Разговор](talk.md)
- ← Вызывает UC: [Спросить](../../openSchoolUi/agent/agent.md#ask)

## Свойства

- `type`: command
- `callers`: user
- `personal`: true
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание | Метка |
|---|---|---|---|---|
| `text` | string | да | Вопрос человека | чувствительное |
| `fresh` | boolean | да | Начать разговор заново |  |

### `output`

Вариант 1:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `outcome` | "answered" | да | Ответ готов |

Вариант 2:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `outcome` | "failed" | да | Ответить не получилось |
