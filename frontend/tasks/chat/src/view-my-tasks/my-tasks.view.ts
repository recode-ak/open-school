import { ContactLinks } from '@o-scl/fe-profile-chat/public';
import { LocalZone } from '@o-scl/kernel';
import { MyTasksScreenDef, type PersonVo } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import {
  PlugLines,
  ScreenPresenter,
  TextBuilder,
  ViewRows,
} from 'dmg-ui/chat-ui';

type Data = NonNullable<DataOf<typeof MyTasksScreenDef>>;
type Card = NonNullable<Data['card']>;
type CaseCard = Extract<Card, { kind: 'case' }>;

/** Ключ ряда вариантов вклада: ряд — первый в клавиатуре карточки. */
const DECIDE = 'decide';

/** Имя вместо имени человека задачи, когда профиль не прочитан. */
const NO_NAME = 'Без имени';

/** Слова «Моих задач» в беседе: только сервиса — тексты задачи приносит вклад. */
const TEXTS = {
  head: '📋 Мои задачи',
  other: 'Задача без карточки: реши её по сообщению-уведомлению.',
  empty: 'Ничего не ждёт. Новая задача придёт сообщением и появится здесь.',
  who: '👤 Кто:',
  waits: '⏳ Ждёт:',
  today: 'с сегодня',
  lessThanDay: 'меньше суток',
} as const;

/**
 * Текст «Моих задач»: шапка «k из N», тексты показа вклада и строки сервиса —
 * «о ком», «сколько ждёт», «✉️» и варианты; собирает один `TextBuilder`.
 */
class MyTasksCardText {
  private readonly text = new TextBuilder();

  constructor(private readonly zone: LocalZone) {}

  /** Текст экрана по данным. */
  static of(data: Data, zone: LocalZone): TextBuilder {
    return new MyTasksCardText(zone).screen(data);
  }

  private screen(data: Data): TextBuilder {
    const { text } = this;
    if (data.card === undefined) {
      return text.bold(TEXTS.head).paragraph().text(TEXTS.empty);
    }
    text.bold(`${TEXTS.head} · ${data.page + 1} из ${data.total}`).paragraph();
    if (data.card.kind === 'other') {
      return text
        .text(TEXTS.other)
        .line()
        .bold(TEXTS.waits)
        .text(` ${MyTasksCardText.days(data.card.waitingDays)}`);
    }
    this.caseLines(data.card);
    return text;
  }

  /**
   * Карточка задачи с вкладом: «что случилось», описание и факты — абзацами,
   * о ком и сколько ждёт, варианты.
   */
  private caseLines(card: CaseCard): void {
    const { text } = this;
    const { title, lines = [], facts = [] } = card.case.texts;
    if (title !== undefined) text.bold(title);
    this.block(lines);
    this.block(facts);
    if (card.about !== undefined || card.waiting !== undefined) {
      text.paragraph();
      if (card.about !== undefined) this.who(card.about.person);
      if (card.waiting !== undefined) {
        if (card.about !== undefined) text.line();
        text.bold(TEXTS.waits).text(` ${this.waiting(card.waiting)}`);
      }
    }
    if (card.about?.directClosed === true) {
      (card.about.person === undefined
        ? ContactLinks.anonymous()
        : ContactLinks.of(card.about.person)
      ).appendDirectClosed(text.paragraph());
    }
    const variants = PlugLines.variants(card.case);
    if (variants.length > 0) text.paragraph();
    variants.forEach((line, at) => {
      if (at > 0) text.line();
      text.text(line);
    });
  }

  /** Блок строк задачи абзацем — описание или факты; пустой — без абзаца. */
  private block(lines: readonly string[]): void {
    if (lines.length === 0) return;
    this.text.paragraph();
    lines.forEach((line, at) => {
      if (at > 0) this.text.line();
      this.text.text(line);
    });
  }

  /** Строки «👤 Кто:» и «💬 Ник:»: нет ника — нет строки; нет профиля — «Без имени». */
  private who(person: PersonVo | undefined): void {
    this.text.bold(TEXTS.who).text(` ${person?.name ?? NO_NAME}`);
    if (person === undefined) return;
    const contact = ContactLinks.of(person);
    if (contact.hasNick) {
      this.text.line();
      contact.appendNick(this.text);
    }
  }

  /** Значение «⏳ Ждёт:»: сегодня — «с сегодня», иначе «3 дн., с 8 дек.». */
  private waiting({ days, since }: { days: number; since: number }): string {
    return days === 0
      ? TEXTS.today
      : `${days} дн., с ${this.zone.formatShortDate(since)}`;
  }

  /** Дни задачи без вклада: сегодня — «меньше суток». */
  private static days(days: number): string {
    return days === 0 ? TEXTS.lessThanDay : `${days} дн.`;
  }
}

/**
 * «Мои задачи» в беседе — представление сервиса: «📋 Мои задачи · k из N»
 * жирным; карточка задачи — тексты показа вклада («что случилось» жирным,
 * сведения построчно; строку уведомления `notice` карточка не печатает);
 * абзацем — «👤 Кто:», «💬 Ник:» (по «о ком») и «⏳ Ждёт:» («с сегодня» или
 * «N дн., с <дата>» по зоне места); строка «✉️», если бот не сможет человеку
 * написать; абзацем — строки вариантов «подпись — что будет». Задача без
 * вклада — подсказка решить по уведомлению и дни от открытия задачи; задач нет —
 * «Ничего не ждёт…». Кнопки: варианты вклада — первым рядом в порядке показа
 * (пакет кладёт их после действий экрана — представление переставляет), затем
 * «Профиль», листание рядом и «↩️ Главное меню» (вместо автокнопки «Назад»,
 * пометка `back`). Слов видов задач у сервиса нет.
 */
export const MyTasksView = ScreenPresenter.of(MyTasksScreenDef, {
  render: ({ data, context }, kit) => {
    if (data === undefined) return kit.message(MyTasksScreenDef.label);
    const variants =
      data.card?.kind === 'case'
        ? data.card.case.variants.map((variant) => variant.action)
        : [];
    const options = ViewRows.of(kit.options)
      .join(DECIDE, variants)
      .join('pages', ['prev', 'next']).options;
    return kit.message(
      MyTasksCardText.of(data, LocalZone.of(context.timeZone)).build(),
      [
        ...options.filter((option) => option.row === DECIDE),
        ...options.filter((option) => option.row !== DECIDE),
      ],
    );
  },
});
