<!-- dmg-core docs gen — не править -->

# Пользователи по списку UUID

Вид: UC (`useCase`) · id: `open-school/user/getUsersByIds` · открыт человеку

Публичные профили пользователей одним запросом; ненайденные пропускаются, порядок — как во входе.

Код: `platform/domain/src/user/user/uc/get-users-by-ids.uc.ts`, `backend/user/src/user/uc/get-users-by-ids.uc.ts`

## Связи

- → Работает с агрегатом: [Пользователь](user.md)
- ← Читает UC: [Приглашение на поток](../../openSchoolUi/courses/streamInvite.md), [Желание подтверждено](../../openSchoolUi/courses/wishConfirmed.md), [📊 Прогресс студента](../../openSchoolUi/learning/studyProgress.md), [Пора поставить итог](../../openSchoolUi/mentoring/index.md#outcomeDueTask), [📜 История шагов](../../openSchoolUi/mentoring/studentHistory.md), [🎯 Итог](../../openSchoolUi/mentoring/studentOutcome.md), [Отзыв о подопечном](../../openSchoolUi/peer-review/index.md#mentorReviewTask), [Окно отзывов](../../openSchoolUi/peer-review/reviewCampaign.md), [💬 Мои отзывы](../../openSchoolUi/peer-review/reviewHub.md), [Отзыв](../../openSchoolUi/peer-review/reviewInput.md), [Новый отзыв](../../openSchoolUi/peer-review/reviewReceived.md), [Отзыв переписан](../../openSchoolUi/peer-review/reviewRewritten.md), [💬 Отзывы потока](../../openSchoolUi/peer-review/scopeReviews.md), [📥 Отзывы](../../openSchoolUi/profile/profileReviews.md), [Школа](../../openSchoolUi/school/schoolHub.md), [Отзывы о школе](../../openSchoolUi/school/schoolReviews.md), [Пересмотр выпускников](../../openSchoolUi/streams/alumniReview.md), [📨 Заявка в поток](../../openSchoolUi/streams/enrollmentRequest.md), [Заявка в идущий поток](../../openSchoolUi/streams/index.md#enrollmentRequestTask), [📨 Заявки](../../openSchoolUi/streams/enrollmentRequests.md), [Заявка в группу ждёт 3 дня](../../openSchoolUi/streams/groupJoinRequestLingeringReminder.md), [Заявка в группу студентов](../../openSchoolUi/streams/index.md#groupJoinTask), [Участник без основания](../../openSchoolUi/streams/index.md#groupOutsiderTask), [Участники без основания](../../openSchoolUi/streams/groupOutsiders.md), [Заявка в группу студентов](../../openSchoolUi/streams/groupRequest.md), [⏰ Напомнить позже](../../openSchoolUi/streams/keepTerm.md), [Записали «перестал учиться»](../../openSchoolUi/streams/lapseRecorded.md), [Студент не занимается — скоро запись](../../openSchoolUi/streams/lapseReported.md), [Студент на паузе](../../openSchoolUi/streams/pauseReported.md), [📝 Анкета](../../openSchoolUi/streams/requestQuestionnaire.md), [↩️ Просьба вернуться](../../openSchoolUi/streams/returnRequest.md), [Просьба вернуться в поток](../../openSchoolUi/streams/index.md#returnRequestTask), [Карточка потока](../../openSchoolUi/streams/streamCard.md), [📋 Сравнение студентов](../../openSchoolUi/streams/streamCompare.md), [📝 Запись на поток](../../openSchoolUi/streams/streamEnroll.md), [🎓 Карточка студента](../../openSchoolUi/streams/studentCard.md), [Новый студент](../../openSchoolUi/streams/studentEnrolled.md), [Студент покинул группу](../../openSchoolUi/streams/studentGroupLeft.md), [Студент не занимается](../../openSchoolUi/streams/index.md#studentIdleTask), [Студент покинул учёбу](../../openSchoolUi/streams/studentLeft.md), [📋 Мои задачи](../../openSchoolUi/tasks/myTasks.md)

## Свойства

- `type`: query
- `callers`: guest, user, system
- `policy`: без ограничений

### `input`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `userIds` | string (uuid)[] | да | Пользователи, чьи профили нужны |

### `output`

Массив:

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `uuid` | string (uuid) | да | Идентификатор сущности |
| `name` | string | да | Имя пользователя |
| `nick` | string | нет | Ник в Telegram |
| `nameSource` | "default" \| "given" | нет | Источник имени: default — имя по умолчанию, временное; given — задано самим человеком. Нет поля — имя из Telegram, пригодное |
| `directChannel` | "open" \| "blocked" | нет | Можно ли писать человеку в личку бота: open — да; blocked — нет: бот заблокирован или не открыт. Нет поля — неизвестно, считается open |
| `createdAt` | integer | да | Время создания |
