import { type AnyStoryDef, StoryDef } from 'dmg-ui';
import { ViewProfileStoryDef } from '../../profile/view-profile/view-profile.story';
import { GroupRequestScreenDef } from './group-request.screen';
// gen:imports

/**
 * Решение по заявке в группу студентов: организатор открывает заявку по ссылке
 * напоминания о долго ждущей заявке и принимает её или отклоняет. Выходов нет —
 * возврат «Назад» беседы. То же решение без этой сторис — на карточке дела
 * «Мои задачи» (вклад `groupJoinTask`).
 */
export const DecideGroupJoinStoryDef = StoryDef.define({
  name: 'decideGroupJoin',
  label: 'Заявка в группу студентов',
  description:
    'Организатор школы решает, пускать ли человека без основания в группу студентов: принимает заявку или отклоняет её, добавив при желании своё слово.',
  hint: 'Реши, пускать ли человека в группу студентов',
  callers: ['user'],
  goal: 'чтобы решить, пускать ли человека в группу студентов школы',
  start: GroupRequestScreenDef,
  screens: [
    GroupRequestScreenDef,
    // gen:screens
  ],
  outcomes: {},
  leads: (): readonly AnyStoryDef[] => [ViewProfileStoryDef],
});
