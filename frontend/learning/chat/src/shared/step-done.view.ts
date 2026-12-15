import { ProgressBar } from '@o-scl/fe-app';
import { StepDoneScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';
import { SessionTexts } from './session-texts';

/** Строка полосы: «**📊 {подпись}:** [███░░░░░░░] 1/5» — подпись жирным. */
const bar = (
  text: TextBuilder,
  caption: string,
  completed: number,
  total: number,
): TextBuilder =>
  text.bold(`📊 ${caption}:`).text(` ${ProgressBar.of(completed, total).text}`);

/** Предупреждение вместо итога: данных нет или адрес устарел. */
const MISSING = '⚠️ Страница доступна только студенту потока';

/** Итог не сходится с деревом прогресса — показывать его нельзя. */
const STALE = '⚠️ Этот итог устарел — откройте программу';

/**
 * Итог завершения шага в беседе: что закончилось — урок, проект или
 * программа — и прогресс по модулю (у урока ещё и по проекту); у программы
 * ещё и блок «⏱ Занятие закрыто», когда занятие закрыл её конец. Подписи
 * действий даёт вид по умолчанию из Def; устаревший итог — предупреждение на
 * одну строку. След — адрес итога (D-UI-52): итог остаётся в беседе,
 * следующий урок приходит новым сообщением.
 */
export const StepDoneView = ScreenPresenter.of(StepDoneScreenDef, {
  history: 'address',
  render: ({ data }, kit) => {
    if (data?.stale === true) return kit.message(STALE);
    const done = data?.done;
    if (done === undefined) return kit.message(MISSING);
    const text = new TextBuilder();
    if (done.level === 'program') {
      text.bold('🏆 Программа модуля пройдена!');
      text.line().text('Итог поставит ментор.');
      if (done.closed !== undefined) {
        text.paragraph().text(SessionTexts.closedOnProgramEnd(done.closed));
      }
    } else {
      const title = done.title;
      if (title === undefined) return kit.message(MISSING);
      if (done.level === 'lesson') {
        text.bold(`🎉 Урок «${title}» пройден!`);
      } else {
        text.bold(`🚀 Проект «${title}» пройден!`);
      }
    }
    bar(
      text.paragraph(),
      'Прогресс по модулю',
      done.module.completed,
      done.module.total,
    );
    if (done.project !== undefined) {
      bar(
        text.line(),
        'Прогресс по проекту',
        done.project.completed,
        done.project.total,
      );
    }
    return kit.message(text.build());
  },
});
