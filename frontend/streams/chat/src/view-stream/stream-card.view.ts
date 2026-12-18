import { ContactLinks, MENTORING_WORDS } from '@o-scl/fe-profile-chat/public';
import { LocalZone } from '@o-scl/kernel';
import {
  GROUP_INVITE_TEXTS,
  RETURN_REQUEST_TEXTS,
  StreamCardScreenDef,
} from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';

/**
 * Предел описания в карточке, знаков: остальные строки карточки укладываются
 * в лимит сообщения мессенджера вместе с описанием такого размера.
 */
const DESCRIPTION_LIMIT = 3000;

/** Описание по пределу: длинное обрезается, последний знак — «…». */
const cut = (text: string): string => {
  const chars = [...text];
  return chars.length <= DESCRIPTION_LIMIT
    ? text
    : `${chars.slice(0, DESCRIPTION_LIMIT - 1).join('')}…`;
};

/** Своя ушедшая запись в данных карточки. */
type Left = NonNullable<DataOf<typeof StreamCardScreenDef>['left']>;

/** Строки ушедшего на карточке (spec leave-return SC-4, SC-6 п. 3). */
const LEFT_TEXTS = {
  self: '🚪 Ты покинул учёбу в этом потоке',
  lapsed: '🚪 Ты перестал учиться в этом потоке',
  other: '🚪 Ты покинул учёбу в этом потоке',
  kept: ' — прогресс сохранён',
  closed:
    '. Поток завершён — вернуться в него нельзя; новый поток курса — открой курс и выбери поток.',
  pending:
    '⏳ Ты попросился обратно {day} — ждёт решения ментора, бот напишет.',
  lastDecline: '🚫 Ментор не принял прошлую просьбу: ',
} as const;

/**
 * Строки ухода и просьбы вернуться: первая — как ушёл и прогресс (закрытый
 * поток — без прогресса, с «вернуться нельзя»); затем ждущая просьба либо
 * прошлый отказ и строка о кнопке.
 */
const appendLeft = (text: TextBuilder, left: Left, zone: LocalZone): void => {
  const head = LEFT_TEXTS[left.how];
  if (left.closed) {
    text.text(`${head}${LEFT_TEXTS.closed}`);
    return;
  }
  text.text(
    left.progress === undefined
      ? `${head}${LEFT_TEXTS.kept}.`
      : `${head}${LEFT_TEXTS.kept}: пройдено ${left.progress.completed} из ${left.progress.total} шагов.`,
  );
  if (left.pendingAt !== undefined) {
    text
      .line()
      .text(
        LEFT_TEXTS.pending.replace(
          '{day}',
          zone.formatShortDate(left.pendingAt),
        ),
      );
    return;
  }
  if (left.lastDecline !== undefined) {
    text.line().text(`${LEFT_TEXTS.lastDecline}${left.lastDecline}`);
  }
  text.line().text(`${RETURN_REQUEST_TEXTS.offer}.`);
};

/**
 * Карточка потока в беседе: название, описание, ментор (ник ссылкой, без ника
 * — только имя, связь через «👤 Ментор»), старт — дата и время по зоне места
 * с подписью зоны, место, студенты, статус и модуль. Строки ментора, места и
 * модуля — только когда они есть. Кодовое слово видит тот, кто вправе править поток; остальным
 * — только признак «запись по слову». Действия и «Назад» — вид и
 * автокнопка беседы. У своей живой записи — строка про заявку; кнопка-ссылка
 * «Войти в группу» — действие экрана. Своя ушедшая запись — абзац ухода и
 * просьбы вернуться после строк потока.
 */
export const StreamCardView = ScreenPresenter.of(StreamCardScreenDef, {
  render: ({ data, context }, kit) => {
    if (data === undefined) return kit.message(StreamCardScreenDef.label);
    // Однотипные — рядом: сведения о потоке («Детали», «Отзывы»), люди
    // («Студенты», «Ментор»), управление, переходы. Число ждущих заявок — в
    // подписи кнопки: «📨 Заявки (N)».
    const labelled = kit.options.map((option) =>
      option.kind === 'action' &&
      option.name === 'requests' &&
      data.requestsCount !== undefined
        ? { ...option, label: `${option.label} (${data.requestsCount})` }
        : option,
    );
    // Отключённая «Завершить» (завершать рано, SC-4) — не в ряду управления, а
    // своим рядом внизу, где беседа ставит отключённые; доступная — на прежнем
    // месте.
    const completeBlocked = labelled.some(
      (option) => option.kind === 'disabled' && option.name === 'complete',
    );
    const options = ViewRows.of(labelled)
      .join('about', ['details', 'reviews'])
      .join('people', ['students', 'profile'])
      .join(
        'manage',
        completeBlocked
          ? ['edit', 'activate', 'archive']
          : ['edit', 'activate', 'complete', 'archive'],
      )
      .join('exits', ['myStreams', 'mainMenu']).options;
    const text = new TextBuilder()
      .bold(`📋 «${data.title}»`)
      .paragraph()
      .italic(cut(data.description))
      .paragraph();
    const contact =
      data.mentor === undefined ? undefined : ContactLinks.of(data.mentor);
    if (data.mentor !== undefined && contact !== undefined) {
      text.bold('👤 Ментор:').text(` ${data.mentor.name}`).line();
      if (contact.hasNick) {
        contact.appendNick(text);
        text.line();
      }
    }
    const zone = LocalZone.of(context.timeZone);
    text
      .bold('📅 Старт:')
      .text(
        ` ${zone.formatDate(data.startDate)} в ${zone.formatTime(data.startDate)}`,
      )
      .line();
    if (data.venue !== undefined) {
      text.bold('📍 Место:').text(` ${data.venue}`).line();
    }
    text
      .bold(MENTORING_WORDS.studentsLabel)
      .text(` ${data.studentsCount}`)
      .line()
      .bold('📌 Статус:')
      .text(` ${data.statusLabel}`);
    if (data.moduleTitle !== undefined) {
      text.line().bold('📚 Модуль:').text(` «${data.moduleTitle}»`);
    }
    const mayEdit = data.canEditDescription || data.canEditEnrollment;
    if (mayEdit && data.enrollmentKey !== undefined) {
      text.line().bold('🔑 Кодовое слово:').text(` «${data.enrollmentKey}»`);
    } else if (mayEdit && !data.requiresEnrollmentKey) {
      text.line().bold('🔑 Кодовое слово:').text(' не задано');
    } else if (!mayEdit && data.requiresEnrollmentKey) {
      text.line().text('🔑 Запись по кодовому слову');
    }
    if (data.left !== undefined) {
      text.paragraph();
      appendLeft(text, data.left, zone);
    }
    if (data.groupInviteUrl !== undefined) {
      text.paragraph().text(GROUP_INVITE_TEXTS.note);
    }
    return kit.message(text.build(), options);
  },
});
