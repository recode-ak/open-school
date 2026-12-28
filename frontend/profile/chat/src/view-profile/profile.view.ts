import { LocalZone } from '@o-scl/kernel';
import { ProfileScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';
import { ContactLinks } from '../shared/contact-links';
import { ParticipationText } from '../shared/participation-text';

/**
 * Карточка профиля в беседе: имя (временное — как есть), ник,
 * дата регистрации, школа и сводка участия (`ParticipationText`); пустые строки скрыты.
 * Строки одинаковы для владельца и чужого; чужому —
 * связь (`ContactLinks`: ник строкой, без ника подсказка; кнопка группы — действие экрана). Кнопки
 * рядами: правки рядом, окна рядом. Дата — по зоне места
 * беседы.
 *
 * @see ./profile.view.test.ts
 */
export const ProfileView = ScreenPresenter.of(ProfileScreenDef, {
  render: ({ data, context }, kit) => {
    if (data === undefined) return kit.message(ProfileScreenDef.label);
    const contact = ContactLinks.of(data.person);
    const zone = LocalZone.of(context.timeZone);

    const text = new TextBuilder().bold(`👤 ${data.person.name}`);

    text.paragraph();
    if (contact.hasNick) {
      contact.appendNick(text);
      text.line();
    }
    text.bold('📅 Регистрация:').text(` ${zone.formatDate(data.createdAt)}`);
    text.line().bold('🏫 Школа:').text(` ${data.schoolName}`);
    const participation = ParticipationText.lines(
      data.participation,
      data.silentKinds,
    );
    participation.forEach((line, at) => {
      if (at === 0) text.paragraph();
      else text.line();
      text.text(line);
    });

    const options = ViewRows.of(kit.options)
      .join('me', ['rename', 'timeZone'])
      .join('windows', ['study', 'mentoring', 'authoring']).options;
    if (!data.owner && !contact.hasNick) {
      text.paragraph();
      contact.appendHint(text);
    }
    return kit.message(text.build(), options);
  },
});
