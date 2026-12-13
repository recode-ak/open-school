import { WISH_PENDING_NOTE } from '@o-scl/fe-courses-chat/public';
import { ContactLinks } from '@o-scl/fe-profile-chat/public';
import { QUESTIONNAIRE_WORDS } from '@o-scl/fe-questionnaire-chat/public';
import { GROUP_REQUEST_HEAD } from '@o-scl/fe-streams-chat/public';
import { LocalZone } from '@o-scl/kernel';
import { MyTasksScreenDef, type PersonVo } from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';

type Data = NonNullable<DataOf<typeof MyTasksScreenDef>>;
type Card = NonNullable<Data['card']>;
type JoinCard = Extract<Card, { kind: 'groupJoinRequest' }>;
type OutsiderCard = Extract<Card, { kind: 'groupOutsider' }>;
type QuestionnaireCard = Extract<Card, { kind: 'questionnaireComplete' }>;
type Decided = NonNullable<Data['decided']>;
type JoinDecided = Extract<Decided, { kind: 'groupJoinRequest' }>;
type OutsiderDecided = Extract<Decided, { kind: 'groupOutsider' }>;

/** Имя вместо имени человека дела, когда профиль не прочитан. */
const NO_NAME = 'Без имени';

/** Слова «Моих задач» в беседе. */
const TEXTS = {
  head: '📋 Мои задачи',
  joinHead: GROUP_REQUEST_HEAD,
  joinContext:
    'Просится в группу студентов школы, но не учится в потоке и не работает в школе. Примешь — войдёт в группу; отклонишь — не войдёт, бот напишет ему почему.',
  other: 'Дело без карточки: реши его по сообщению-уведомлению.',
  empty: 'Ничего не ждёт. Новое дело придёт сообщением и появится здесь.',
  who: '👤 Кто:',
  waits: '⏳ Ждёт:',
  requestedToday: 'подана сегодня',
  joinedToday: 'вошёл сегодня',
  lessThanDay: 'меньше суток',
  joinAlready: {
    approved: 'ℹ️ Это дело уже решено: заявка принята.',
    declined: 'ℹ️ Это дело уже решено: заявка отклонена.',
  },
  outsiderHead: '🚪 Участник без основания',
  outsiderContext:
    'Вошёл в группу студентов школы, но не учится в потоке и не работает в школе. Исключишь — бот напишет ему почему и как вернуться; оставишь — больше не спрошу.',
  outsiderAlready: {
    excluded: 'ℹ️ Это дело уже решено: участник исключён.',
    kept: 'ℹ️ Это дело уже решено: участник оставлен.',
    gone: 'ℹ️ Решать уже не нужно: человек вышел из группы или теперь учится.',
  },
  questionnaireHead: '📝 Завершить анкету',
  questionnaireUnfinished: 'Анкета не закончена.',
  questionnaireContext: WISH_PENDING_NOTE,
  course: '📚 Курс:',
  remaining: '❓ Осталось вопросов:',
} as const;

/**
 * Значение строки «⏳ Ждёт:»: «3 дн., с 8 дек.»; дата не прочитана — «3 дн.»;
 * начало дела сегодня — `today` («подана сегодня», «вошёл сегодня»); сегодня и
 * даты нет — «меньше суток».
 */
const waiting = (
  days: number,
  since: string | undefined,
  today: string,
): string => {
  if (days === 0) return since === undefined ? TEXTS.lessThanDay : today;
  return since === undefined ? `${days} дн.` : `${days} дн., с ${since}`;
};

/** Начало карточки: вид дела и пояснение к нему — каждое своим абзацем. */
const head = (text: TextBuilder, kind: string, context: string) =>
  text.bold(kind).paragraph().text(context).paragraph();

/** Строка «подпись: значение»: подпись жирным, перед ней — перенос. */
const row = (text: TextBuilder, label: string, value: string) =>
  text.line().bold(label).text(` ${value}`);

/** Строки «👤 Кто:» и «💬 Ник:»: нет ника — нет строки; нет профиля — «👤 Кто: Без имени». */
const who = (text: TextBuilder, person: PersonVo | undefined) => {
  text.bold(TEXTS.who).text(` ${person?.name ?? NO_NAME}`);
  if (person !== undefined) {
    const contact = ContactLinks.of(person);
    if (contact.hasNick) {
      text.line();
      contact.appendNick(text);
    }
  }
};

/** Итог решения заявки в группу: исход и имя; уже решил другой — только исход. */
const joinDecidedLine = (decided: JoinDecided): string => {
  if (decided.already) return TEXTS.joinAlready[decided.outcome];
  const name = decided.person?.name ?? NO_NAME;
  return decided.outcome === 'approved'
    ? `✅ Заявка принята: ${name} в группе студентов.`
    : `❌ Заявка отклонена: ${name}.`;
};

/**
 * Итог решения об участнике без основания: исход и имя; уже решил другой или
 * участник уже не ждёт — только исход.
 */
const outsiderDecidedLine = (decided: OutsiderDecided): string => {
  if (decided.already || decided.outcome === 'gone') {
    return TEXTS.outsiderAlready[decided.outcome];
  }
  const name = decided.person?.name ?? NO_NAME;
  return decided.outcome === 'excluded'
    ? `🚪 Участник исключён из группы студентов: ${name}.`
    : `✅ Участник оставлен в группе студентов: ${name}.`;
};

/** Строка итога прошлого нажатия — по виду дела, у каждого вида своя ветка. */
const decidedLine = (decided: Decided): string => {
  switch (decided.kind) {
    case 'groupJoinRequest':
      return joinDecidedLine(decided);
    case 'groupOutsider':
      return outsiderDecidedLine(decided);
  }
};

/** Строка «✉️» отдельным абзацем: бот человеку не напишет, ник — если есть; профиля нет — «как найдёшь». */
const directClosed = (text: TextBuilder, person: PersonVo | undefined) =>
  (person === undefined
    ? ContactLinks.anonymous()
    : ContactLinks.of(person)
  ).appendDirectClosed(text.paragraph());

/** Карточка заявки: вид, пояснение, «👤 Кто:», «💬 Ник:», «⏳ Ждёт:» с датой подачи; личный чат закрыт — строка «✉️». */
const joinCard = (text: TextBuilder, card: JoinCard, zone: LocalZone) => {
  head(text, TEXTS.joinHead, TEXTS.joinContext);
  who(text, card.person);
  row(
    text,
    TEXTS.waits,
    waiting(
      card.waitingDays,
      card.requestedAt === undefined
        ? undefined
        : zone.formatShortDate(card.requestedAt),
      TEXTS.requestedToday,
    ),
  );
  if (card.directClosed) directClosed(text, card.person);
};

/**
 * Карточка участника без основания: вид, пояснение, «👤 Кто:», «💬 Ник:» и
 * «⏳ Ждёт: 9 дн., с 2 дек.» — с момента входа, как у заявки (вошёл сегодня —
 * «вошёл сегодня»; момент входа не прочитан — «N дн.» от открытия задачи);
 * личный чат закрыт — строка «✉️».
 */
const outsiderCard = (
  text: TextBuilder,
  card: OutsiderCard,
  zone: LocalZone,
) => {
  head(text, TEXTS.outsiderHead, TEXTS.outsiderContext);
  who(text, card.person);
  row(
    text,
    TEXTS.waits,
    waiting(
      card.waitingDays,
      card.since === undefined ? undefined : zone.formatShortDate(card.since),
      TEXTS.joinedToday,
    ),
  );
  if (card.directClosed) directClosed(text, card.person);
};

/**
 * Карточка начатой анкеты: вид, пояснение (с курсом — «Анкета по курсу «…» не
 * закончена»), «📚 Курс:» (курса нет — строки нет) и «❓ Осталось вопросов: k
 * из N». «Ждёт» нет: дело своё, а не чужое решение.
 */
const questionnaireCard = (text: TextBuilder, card: QuestionnaireCard) => {
  const unfinished =
    card.course === undefined
      ? TEXTS.questionnaireUnfinished
      : `${QUESTIONNAIRE_WORDS.ofCourse(card.course)} не закончена.`;
  head(
    text,
    TEXTS.questionnaireHead,
    `${unfinished} ${TEXTS.questionnaireContext}`,
  );
  if (card.course !== undefined) {
    text.bold(TEXTS.course).text(` ${card.course}`).line();
  }
  text.bold(TEXTS.remaining).text(` ${card.remaining} из ${card.total}`);
};

/**
 * «Мои задачи» в беседе: первым абзацем — строка итога прошлого нажатия
 * (если есть), затем «📋 Мои задачи · k из N» и карточка дела: вид дела,
 * пояснение и строки «эмодзи подпись: значение», как на экране заявки, —
 * абзацами. У обоих видов — «👤 Кто:», «💬 Ник:» (ссылкой) и «⏳ Ждёт:» с
 * датой начала дела по зоне места; у начатой анкеты — курс и «Осталось
 * вопросов»; незнакомое дело — подсказка решить по уведомлению. Автокнопка
 * «Назад» канала скрыта:
 * рядом «Главное меню» ведёт туда же, путь «Профиль → Назад» её не требует.
 * Дел нет — «Ничего не ждёт…». Ряды: решения (у анкеты — «Продолжить» и
 * «Прервать»), листание; «Профиль» и «Главное меню» — каждая своим рядом.
 */
export const MyTasksView = ScreenPresenter.of(MyTasksScreenDef, {
  render: ({ data, context }, kit) => {
    if (data === undefined) return kit.message(MyTasksScreenDef.label);
    const text = new TextBuilder();
    if (data.decided !== undefined) {
      text.text(decidedLine(data.decided)).paragraph();
    }
    if (data.card === undefined) {
      text.bold(TEXTS.head).paragraph().text(TEXTS.empty);
    } else {
      text
        .bold(`${TEXTS.head} · ${data.page + 1} из ${data.total}`)
        .paragraph();
      const zone = LocalZone.of(context.timeZone);
      if (data.card.kind === 'groupJoinRequest') {
        joinCard(text, data.card, zone);
      } else if (data.card.kind === 'groupOutsider') {
        outsiderCard(text, data.card, zone);
      } else if (data.card.kind === 'questionnaireComplete') {
        questionnaireCard(text, data.card);
      } else {
        text.text(TEXTS.other);
        row(
          text,
          TEXTS.waits,
          waiting(data.card.waitingDays, undefined, TEXTS.lessThanDay),
        );
      }
    }
    return kit.message(
      text.build(),
      ViewRows.of(kit.options.filter((option) => option.kind !== 'back'))
        .join('decide', [
          'approve',
          'decline',
          'exclude',
          'keep',
          'continueQuestionnaire',
          'abandonQuestionnaire',
        ])
        .join('pages', ['prev', 'next']).options,
    );
  },
});
