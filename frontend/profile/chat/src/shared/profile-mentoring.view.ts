import { StreamBreakdownLines, StreamStatusMarks } from '@o-scl/fe-app';
import { LocalZone } from '@o-scl/kernel';
import { NOT_RECEIVED, ProfileMentoringScreenDef } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';
import { WindowCard } from '../shared/window-card';
import { MENTORING_WORDS } from './mentoring-words';

type Data = DataOf<typeof ProfileMentoringScreenDef>;
type Row = NonNullable<Data['row']>;
type Summary = NonNullable<Data['summary']>;

/** Кнопки самой карточки потока — одним рядом, перед кнопками окон. */
const CARD_ACTIONS = ['reviews', 'students', 'stream'] as const;

/** Черта между итогами за все потоки и карточкой потока. */
const DIVIDER = '—————';

/** Слова карточки «Менторство»: строка без данных не показывается. */
class MentoringCardText {
  constructor(
    private readonly text: TextBuilder,
    private readonly zone: LocalZone,
  ) {}

  /**
   * Поток под чертой: «Поток N из M: 📚 «название»» одной строкой, статус,
   * даты, студенты с разбивкой, отзывы после пустой строки.
   */
  row(row: Row, index: number, total: number): void {
    this.text.paragraph().text(DIVIDER).paragraph();
    WindowCard.titleLine(
      this.text,
      WindowCard.counter('Поток', index, total),
      `📚 «${row.title}»`,
    );
    this.labelled('Статус:', StreamStatusMarks.label(row.status));
    this.labelled('📅 Старт:', this.zone.formatDate(row.startDate));
    if (row.completedAt !== undefined) {
      this.labelled('🏁 Завершён:', this.zone.formatDate(row.completedAt));
    }
    this.labelled(MENTORING_WORDS.studentsLabel, String(row.breakdown.total));
    this.breakdown(row.breakdown);
    this.text.paragraph();
    if (row.reviewsSilent) {
      this.text.bold('📥 Отзывы:').text(` ${NOT_RECEIVED}`);
    } else if (row.reviews > 0) {
      this.text.bold('📥 Отзывы:').text(` ${row.reviews}`);
    } else this.text.text(MENTORING_WORDS.noReviews);
  }

  /** Итоги за все потоки — на каждой карточке, над чертой; группы через пустую строку. */
  summary(total: number, summary: Summary): void {
    this.text.paragraph().bold('🧭 Вёл потоков:').text(` ${total}`);
    this.labelled('▶️ Ведёт сейчас:', String(summary.active));
    this.text.paragraph();
    this.text
      .bold('👥 Студентов за все потоки:')
      .text(` ${summary.breakdown.total}`);
    this.breakdown(summary.breakdown);
    const reviews = summary.reviewsSilent
      ? NOT_RECEIVED
      : summary.reviewsAsMentor;
    if (reviews !== undefined) {
      this.text.paragraph().bold('📥 Отзывов о менторе:').text(` ${reviews}`);
    }
    if (summary.onlyLatest !== undefined) {
      this.text.text(` (последние потоки: ${summary.onlyLatest})`);
    }
  }

  private breakdown(breakdown: Row['breakdown']): void {
    for (const line of StreamBreakdownLines.of(breakdown)) {
      this.text.line().text(`  ${line}`);
    }
  }

  private labelled(label: string, value: string): void {
    this.text.line().bold(label).text(` ${value}`);
  }
}

/**
 * Окно «Менторство» в беседе — карточка потока, который вёл человек: статус,
 * даты по зоне места беседы, студенты и их разбивка (слова шапки «Студентов»),
 * отзывы потока; над ней — итоги за все потоки (ux §1: общая часть сверху). Только факты, без мест и
 * сравнений; строка без данных скрыта. Кнопки потока — одним рядом, листание и
 * кнопки других окон — `WindowCard`; возврат — автокнопка «Назад» беседы.
 *
 * @see ../shared/window-card.test.ts
 */
export const ProfileMentoringView = ScreenPresenter.of(
  ProfileMentoringScreenDef,
  {
    render: ({ data, context }, kit) => {
      if (data === undefined) {
        return kit.message(ProfileMentoringScreenDef.label);
      }

      const label = ProfileMentoringScreenDef.label;
      const options = WindowCard.rows(kit.options, CARD_ACTIONS);
      if (data.row === undefined || data.summary === undefined) {
        const text = new TextBuilder().bold(label);
        text.paragraph().text('Потоков пока нет.');
        return kit.message(text.build(), options);
      }

      const text = new TextBuilder().bold(label);
      const words = new MentoringCardText(text, LocalZone.of(context.timeZone));
      words.summary(data.total, data.summary);
      words.row(data.row, data.index, data.total);
      return kit.message(text.build(), options);
    },
  },
);
