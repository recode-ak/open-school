import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { ReadReviewHistoryStoryDef } from '../../peer-review/read-review-history/read-review-history.story';
import { SayOwnReviewWordStoryDef } from '../../peer-review/say-own-review-word/say-own-review-word.story';
import { WriteRoundStoryDef } from '../../peer-review/write-round/write-round.story';
import { ViewStreamStoryDef } from '../../streams/view-stream/view-stream.story';
import { ViewStreamStudentsStoryDef } from '../../streams/view-stream-students/view-stream-students.story';
import { EditProfileStoryDef } from '../edit-profile/edit-profile.story';
import { ProfileAuthoringScreenDef } from '../shared/profile-authoring.screen';
import { ProfileMentoringScreenDef } from '../shared/profile-mentoring.screen';
import { ProfileReviewsScreenDef } from '../shared/profile-reviews.screen';
import { ProfileScreenDef } from './profile.screen';
// gen:imports

/**
 * Профиль человека: свой — из главного меню, чужой — по адресу с `userId`.
 * Исход «Имя сохранено» возвращает на свою карточку (адрес того же экрана в
 * `after`): человек видит текст выхода и карточку с новым именем. «Часовой
 * пояс» — своя сторис `editProfile` (`leads`); из «Менторства» — к потоку
 * (`viewStream`) и его студентам (`viewStreamStudents`).
 */
export const ViewProfileStoryDef = StoryDef.define({
  name: 'viewProfile',
  label: 'Профиль',
  description:
    'Человек смотрит свой или чужой профиль: имя, ник, достижения, потоки; из карточки открывается карточка студента по человеку («Студенчество», `viewStreamStudents`) и окна «Менторство», «Авторство» (по достижениям); экран «Отзывы» открывается из окон (по потоку и роли); из «Менторства» — поток и его студенты (последние — управляющему потоком); владелец меняет имя и задаёт часовой пояс, чужой — связывается по нику или через группу сообщества.',
  hint: 'Кто этот человек и как с ним связаться',
  callers: ['user'],
  goal: 'чтобы узнать, кто этот человек, и связаться',
  start: ProfileScreenDef,
  screens: [
    ProfileScreenDef,
    ProfileMentoringScreenDef,
    ProfileAuthoringScreenDef,
    ProfileReviewsScreenDef,
    // gen:screens
  ],
  outcomes: {
    renamed: {
      label: 'Имя сохранено',
      description:
        'Владелец сохранил имя; цель — его же карточка (адрес профиля без userId), с новым именем и без пометки.',
      exits: [ProfileScreenDef.exits.renamed],
      after: ProfileScreenDef.at({}),
    },
  },
  leads: (): readonly AnyStoryDef[] => [
    EditProfileStoryDef,
    ViewStreamStoryDef,
    ViewStreamStudentsStoryDef,
    ReadReviewHistoryStoryDef,
    SayOwnReviewWordStoryDef,
    WriteRoundStoryDef,
  ],
});
