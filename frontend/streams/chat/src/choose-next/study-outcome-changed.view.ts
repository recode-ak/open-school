import { ModuleOutcomeWords } from '@o-scl/fe-app';
import { StudyOutcomeChangedNotificationDef } from '@o-scl/ui';
import type { NotificationDataOf } from 'dmg-ui';
import { NotificationPresenter } from 'dmg-ui/chat-ui';

type ModuleOutcome = NotificationDataOf<
  typeof StudyOutcomeChangedNotificationDef
>['outcome'];

/**
 * Что новый итог значит для студента и что можно сделать. О следующем модуле
 * не говорим: у последнего модуля курса его нет, а «Что дальше?» знает это сам.
 */
const MEANING: Readonly<Record<ModuleOutcome, string>> = {
  advanced:
    'Модуль засчитан. Что делать дальше, реши кнопкой «🤔 Что дальше?».',
  not_advanced:
    'Модуль закрыт, но материал стоит закрепить. Повторить модуль можно кнопкой «🤔 Что дальше?»: выбери «Хочу повторить».',
  unfinished:
    'Модуль не засчитан. Пройти его заново можно кнопкой «🤔 Что дальше?»: выбери «Хочу повторить».',
};

/** Куда идти, если итог непонятен или кажется неверным. */
const QUESTIONS = 'Если есть вопросы по итогу — напиши ментору потока.';

/**
 * «🎓 Итог по модулю изменён» студенту: каким итог был и каким стал — теми же
 * словами, что в первом сообщении об итоге, — что новый итог значит и куда
 * идти с вопросом (принцип «Уведомление — „знай“»,
 * node_modules/dmg-ui/docs/product/path-principles.md). Название потока не
 * получено — фраза без него. Кнопка «🤔 Что дальше?» — ссылка кода, не текст.
 */
export const StudyOutcomeChangedView = NotificationPresenter.for(
  StudyOutcomeChangedNotificationDef,
  ({ streamTitle, outcome, previousOutcome }) => {
    const inStream =
      streamTitle === undefined ? '' : ` в потоке «${streamTitle}»`;
    return [
      StudyOutcomeChangedNotificationDef.label,
      `Ментор пересмотрел итог модуля${inStream}: было — «${ModuleOutcomeWords.of(previousOutcome)}», теперь — «${ModuleOutcomeWords.of(outcome)}».`,
      MEANING[outcome],
      QUESTIONS,
    ].join('\n\n');
  },
);
