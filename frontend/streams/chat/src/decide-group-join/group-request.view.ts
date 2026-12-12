import { ContactLinks } from '@o-scl/fe-profile-chat/public';
import { GroupRequestScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';
import { GroupMoment } from '../student-group/group-moment';
import { GROUP_REQUEST_HEAD } from './group-request-head';

const REASON =
  'Основания войти нет: человек не учится в потоке и не работает в школе. Примешь — войдёт в группу студентов школы; отклонишь — не войдёт, бот напишет ему почему.';

/**
 * Заявка в группу студентов в беседе: заголовок, «👤 Кто:» — подавший (если
 * есть) с ником ссылкой (без ника — только имя; связаться — через
 * «Профиль»), «📅 Подана:» по зоне школы и либо пояснение — почему заявка ждёт
 * и что значит решение, — либо строка итога решённой заявки; у ждущей заявки
 * с закрытым личным чатом подавшего — строка «✉️»: бот ему не напишет. Кнопки «Принять», «Отклонить» и «Профиль» — действия
 * экрана, вид их не рисует.
 */
export const GroupRequestView = ScreenPresenter.of(GroupRequestScreenDef, {
  render: ({ data, context }, kit) => {
    if (data === undefined)
      return kit.message(
        new TextBuilder().text(GroupRequestScreenDef.label).build(),
      );
    const text = new TextBuilder().bold(GROUP_REQUEST_HEAD).paragraph();
    const contact =
      data.applicant === undefined
        ? undefined
        : ContactLinks.of(data.applicant);
    if (data.applicant !== undefined && contact !== undefined) {
      text.bold('👤 Кто:').text(` ${data.applicant.name}`).line();
      if (contact.hasNick) {
        contact.appendNick(text);
        text.line();
      }
    }
    text
      .bold('📅 Подана:')
      .text(` ${GroupMoment.format(data.requestedAt, context.timeZone)}`);
    text.paragraph().text(data.decisionLabel ?? REASON);
    if (data.directClosed && data.status === 'pending') {
      (contact ?? ContactLinks.anonymous()).appendDirectClosed(
        text.paragraph(),
      );
    }
    return kit.message(text.build(), kit.options);
  },
});
