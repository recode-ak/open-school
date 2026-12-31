import {
  CourseWishScreenDef,
  NOT_NOW_TEXTS,
  WISH_PENDING_NOTE,
} from '@o-scl/ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';

/**
 * Желание курса в беседе: текст — по состоянию желания, у ждущего анкету —
 * с числом оставшихся вопросов, если оно прочитано; варианты и «Назад» даёт
 * вид и автокнопка беседы (D-UI-108).
 */
export const CourseWishView = ScreenPresenter.of(CourseWishScreenDef, {
  caught: NOT_NOW_TEXTS,
  render: ({ data }, kit) => {
    if (data === undefined) return kit.message(CourseWishScreenDef.label);
    const { title, remaining } = data;
    const left =
      remaining === undefined ? '' : ` — осталось вопросов: ${remaining}`;
    const texts = {
      none: `🎓 Курс «${title}». Нажми «Хочу пройти курс» — напишем, когда откроется набор.`,
      expressed: `🎯 Желание пройти курс «${title}» зафиксировано. Напишем, когда откроется набор.`,
      pending:
        remaining === 0
          ? `📝 Ты ответил на все вопросы анкеты по курсу «${title}» — осталось нажать «Готово». ${WISH_PENDING_NOTE}`
          : `📝 Анкета по курсу «${title}» ждёт ответов${left}. ${WISH_PENDING_NOTE}`,
      confirmed: `✅ Желание пройти курс «${title}» подтверждено анкетой. Напишем, когда откроется набор.`,
    };
    return kit.message(new TextBuilder().text(texts[data.wish]).build());
  },
});
