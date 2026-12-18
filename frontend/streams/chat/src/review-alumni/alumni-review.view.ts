import { LocalZone } from '@o-scl/kernel';
import { AlumniReviewScreenDef, STREAM_NEXT_TEXTS } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';

const HEAD = '🎓 Пересмотр выпускников';
const EMPTY = '✅ Выпускников для пересмотра нет.';
const NO_NAME = 'без имени';
const MARK = '✅ ';

/**
 * «Пересмотр выпускников» в беседе: заголовок, строки «— Имя, «Поток», выпуск
 * дд.мм.гггг, выбор: «подпись»» в порядке данных и пояснение с числом месяцев
 * (сокращение «мес.» — без склонения); список пуст — «✅ Выпускников для
 * пересмотра нет.» без пояснения. Переключатели и кнопки действий — не текст
 * вида. Отмеченные в выборе строки начинаются с «✅ ». День выпуска — по зоне
 * школы.
 */
export const AlumniReviewView = ScreenPresenter.of(AlumniReviewScreenDef, {
  render: ({ data, state, context }, kit) => {
    if (data === undefined)
      return kit.message(
        new TextBuilder().text(AlumniReviewScreenDef.label).build(),
      );
    const text = new TextBuilder().bold(HEAD).paragraph();
    if (data.alumni.length === 0) {
      return kit.message(text.text(EMPTY).build());
    }
    const zone = LocalZone.of(context.timeZone);
    const selected = new Set(state?.selected ?? []);
    for (const [index, row] of data.alumni.entries()) {
      if (index > 0) text.line();
      const mark = selected.has(row.userId) ? MARK : '';
      text.text(
        `${mark}— ${row.name ?? NO_NAME}, «${row.streamTitle}», выпуск ${zone.formatDate(row.lastStudiedAt)}, выбор: «${STREAM_NEXT_TEXTS.preference[row.nextPreference]}»`,
      );
    }
    return kit.message(
      text
        .paragraph()
        .text(
          `«Убрать» — бот исключит из группы (если других оснований остаться нет) и напишет человеку, как вернуться. «Оставить» — бот спросит снова через ${data.reviewMonths} мес.`,
        )
        .build(),
    );
  },
});
