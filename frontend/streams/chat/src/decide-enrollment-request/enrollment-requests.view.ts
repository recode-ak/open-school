import { ROW_LABEL_LIMIT } from '@o-scl/fe-app';
import { LocalZone } from '@o-scl/kernel';
import { EnrollmentRequestsScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';

/** Подпись строки: имя, обрезанное так, чтобы день подачи уместился в предел кнопки. */
const rowLabel = (name: string, day: string): string => {
  const suffix = ` — ${day}`;
  const room = ROW_LABEL_LIMIT - [...suffix].length;
  const chars = [...name];
  const head =
    chars.length <= room ? name : `${chars.slice(0, room - 1).join('')}…`;
  return `${head}${suffix}`;
};

/**
 * «Заявки» в беседе: заголовок с названием потока и числом заявок, «Страница»
 * при нескольких страницах — или слова о том, что заявок нет. Строки подписаны
 * «имя — день подачи» в зоне места беседы, просьба вернуться — с «↩️ »
 * впереди (SC-5 п. 5); листание — рядом, «К потоку» — отдельно.
 */
export const EnrollmentRequestsView = ScreenPresenter.of(
  EnrollmentRequestsScreenDef,
  {
    render: ({ data, context }, kit) => {
      if (data === undefined) {
        return kit.message(EnrollmentRequestsScreenDef.label);
      }
      const zone = LocalZone.of(context.timeZone);
      const text = new TextBuilder()
        .bold(`${EnrollmentRequestsScreenDef.label} — «${data.streamTitle}»`)
        .paragraph()
        .bold('Ждут решения:')
        .text(` ${data.total}`);
      if (data.pages > 1) {
        text
          .line()
          .bold('Страница:')
          .text(` ${data.page + 1} из ${data.pages}`);
      }
      text
        .paragraph()
        .text(
          data.requests.length === 0
            ? 'Заявок нет'
            : 'Открой заявку, чтобы принять её или отклонить с причиной.',
        );
      const options = kit.options.map((option) => {
        if (option.kind !== 'row' || option.name !== 'open') return option;
        const request = data.requests.find(
          (item) => item.studentId === option.value,
        );
        if (request === undefined) return option;
        return {
          ...option,
          label: rowLabel(
            request.return === true ? `↩️ ${request.label}` : request.label,
            zone.formatDate(request.requestedAt),
          ),
        };
      });
      return kit.message(
        text.build(),
        ViewRows.of(options).join('pages', ['prev', 'next']).options,
      );
    },
  },
);
