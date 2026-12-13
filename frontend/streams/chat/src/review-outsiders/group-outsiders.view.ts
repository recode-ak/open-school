import { GroupOutsidersScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';
import { GroupMoment } from '../student-group/group-moment';
import { GroupPerson } from '../student-group/group-person';

const HEAD = '🚪 Участники без основания';
const EMPTY = '✅ Участников без основания нет.';
const CONTEXT =
  'Вошли в группу студентов школы, но не учатся в потоке и не работают в школе:';
const NOTE =
  'Исключённому бот напишет, почему и как вернуться; с пометкой ✉️ — не сможет, напиши сам. Оставленного больше не спрашиваю, пока он не выйдет из группы.';
const DIRECT_CLOSED = ' — ✉️ бот не напишет: личный чат закрыт';

/**
 * «Участники без основания» в беседе: заголовок, пояснение — что за группа и
 * что значит «без основания», строки «— Имя (@ник), вошёл дд.мм.гггг, чч:мм»
 * в порядке данных (у кого личный чат закрыт — хвост «— ✉️ бот не напишет») и
 * пояснение про исключение и «Оставить»;
 * список пуст — «✅ Участников без основания нет.» без пояснения. Кнопки
 * «🚪 Исключить: …» и «✅ Оставить» — пара действий строки, вид их не рисует:
 * беседа ставит пару одним рядом у каждой строки (D-UI-177); строку итога
 * решения — заметкой экрана перед видом (D-UI-175).
 */
export const GroupOutsidersView = ScreenPresenter.of(GroupOutsidersScreenDef, {
  render: ({ data, context }, kit) => {
    if (data === undefined)
      return kit.message(
        new TextBuilder().text(GroupOutsidersScreenDef.label).build(),
      );
    const text = new TextBuilder().bold(HEAD).paragraph();
    if (data.outsiders.length === 0) {
      return kit.message(text.text(EMPTY).build());
    }
    text.text(CONTEXT).line();
    for (const [index, row] of data.outsiders.entries()) {
      const who = GroupPerson.label(row.name, row.nick);
      const moment = `вошёл ${GroupMoment.format(row.since, context.timeZone)}`;
      if (index > 0) text.line();
      text.text(`— ${who === '' ? moment : `${who}, ${moment}`}`);
      if (row.directClosed) text.text(DIRECT_CLOSED);
    }
    return kit.message(text.paragraph().text(NOTE).build());
  },
});
