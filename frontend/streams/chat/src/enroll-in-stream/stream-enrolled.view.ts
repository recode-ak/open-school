import { LocalZone } from '@o-scl/kernel';
import {
  GROUP_INVITE_TEXTS,
  NOT_RECEIVED,
  STREAM_ENROLL_TEXTS,
  StreamEnrolledScreenDef,
} from '@o-scl/ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';

/** Своей живой записи в этом потоке нет: ни названия, ни кнопки входа в группу. */
const MISSING = '⚠️ Запись не найдена или недоступна';
const HEAD = '🎉 Запись на поток прошла!';
const STARTED = '📅 Поток идёт с:';
const STARTS = '📅 Обучение начнётся:';

/**
 * «✅ Запись прошла» в беседе: запись в учёбе — название, дата старта (`enrolled`
 * «Обучение начнётся», `active` «Поток идёт с»), место и кнопка «Войти в
 * группу» (действие-ссылка экрана; не ответил сервис — `NOT_RECEIVED` вместо
 * неё); заявка — только «Заявка отправлена» и
 * название. Чужой адрес — «запись не найдена».
 */
export const StreamEnrolledView = ScreenPresenter.of(StreamEnrolledScreenDef, {
  render: ({ data, context }, kit) => {
    const enrolled = data?.enrolled;
    if (enrolled === undefined) return kit.message(MISSING);
    if (enrolled.state === 'requested') {
      return kit.message(
        new TextBuilder()
          .text(STREAM_ENROLL_TEXTS.requestSent)
          .paragraph()
          .bold(`📚 «${enrolled.title}»`)
          .build(),
      );
    }
    const zone = LocalZone.of(context.timeZone);
    const text = new TextBuilder()
      .text(HEAD)
      .paragraph()
      .bold(`📚 «${enrolled.title}»`)
      .line()
      .bold(enrolled.state === 'active' ? STARTED : STARTS)
      .text(
        ` ${zone.formatDate(enrolled.startDate)} в ${zone.formatTime(enrolled.startDate)}`,
      );
    if (enrolled.venue !== undefined) {
      text.line().bold('📍 Место:').text(` ${enrolled.venue}`);
    }
    if (enrolled.groupSilent) {
      text
        .paragraph()
        .bold('👥 Вход в группу студентов:')
        .text(` ${NOT_RECEIVED}`);
    }
    if (enrolled.groupInviteUrl === undefined) {
      return kit.message(text.build());
    }
    text.paragraph().text(GROUP_INVITE_TEXTS.note);
    return kit.message(text.build(), kit.options);
  },
});
