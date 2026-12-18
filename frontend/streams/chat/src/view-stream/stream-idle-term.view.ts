import { StreamIdleTermScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';

/**
 * Слова экрана срока: что происходит по сроку. Как задать новый — в
 * `render`: формат кодом (`30d`, `4w`), как на экране «⏰ Напомнить позже».
 */
const TEXTS = {
  chain:
    'Студент, который столько не занимается, получит предупреждение; через 2 дня — ментор потока; ещё через 2 дня запишем, что студент перестал учиться. Занятие в любой из этих дней всё отменяет.',
  already:
    'Кто уже не занимается дольше нового срока, сначала получит предупреждение; запись — не раньше чем через 4 дня.',
  closed: 'Поток завершён: срок без занятий больше не меняется.',
} as const;

/**
 * Экран «Срок без занятий» в беседе: срок потока, что по нему происходит и,
 * пока поток не завершён, как задать новый — сообщением (основное действие
 * кнопкой не показываем: текст зовёт писать сразу). Поток завершён — вместо
 * приглашения — что срок больше не меняется, отключённой кнопки ввода нет.
 * Кнопка — «Назад» беседы.
 */
export const StreamIdleTermView = ScreenPresenter.of(StreamIdleTermScreenDef, {
  render: ({ data }, kit) => {
    if (data === undefined) return kit.message(StreamIdleTermScreenDef.label);
    const text = new TextBuilder()
      .text(
        `✏️ Срок без занятий в потоке «${data.title}»: ${data.idleTermDays} дн.`,
      )
      .paragraph()
      .text(TEXTS.chain)
      .paragraph();
    if (data.canEditEnrollment) {
      text
        .text('Новый срок — напиши сообщением: ')
        .code('30d')
        .text(' — тридцать дней, ')
        .code('4w')
        .text(' — четыре недели. Можно от ')
        .code('10d')
        .text(' до ')
        .code('90d')
        .text('.')
        .line()
        .text(TEXTS.already);
    } else {
      text.text(TEXTS.closed);
    }
    const shown = kit.options.filter(
      (option) => !('name' in option && option.name === 'write'),
    );
    return kit.message(text.build(), shown);
  },
});
