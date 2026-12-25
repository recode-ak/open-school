import { StoryDef } from 'dmg-ui';
import { GroupOutsidersScreenDef } from './group-outsiders.screen';
// gen:imports

/**
 * Разбор участников без основания: организатор открывает список переходом
 * «📋 Весь список» с карточки задачи «Мои задачи» (вклад `groupOutsiderTask`) и
 * решает по каждому — исключить или оставить. Один экран, выходов и связей нет
 * — возврат «Назад» беседы.
 */
export const ReviewOutsidersStoryDef = StoryDef.define({
  name: 'reviewOutsiders',
  label: 'Участники без основания',
  description:
    'Организатор школы видит вошедших в группу студентов без основания и решает по каждому с подтверждением: исключить из группы или оставить.',
  hint: 'Реши, кого исключить из группы, а кого оставить',
  callers: ['user'],
  goal: 'чтобы решить, кого из вошедших без основания вывести из группы студентов, а кого оставить',
  start: GroupOutsidersScreenDef,
  screens: [
    GroupOutsidersScreenDef,
    // gen:screens
  ],
  outcomes: {},
});
