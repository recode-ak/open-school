import { ProgressBar, type StudyLeaveKind } from '@o-scl/fe-app';
import {
  PAUSE_TEXTS,
  StudyHubScreenDef,
  type StudyRecordStateName,
} from '@o-scl/ui';
import type { DataOf } from 'dmg-ui';
import { ScreenPresenter, TextBuilder, ViewRows } from 'dmg-ui/chat-ui';
import { PauseLines } from '../shared/pause-lines';
import { SessionTexts } from '../shared/session-texts';

/** Строка состояния записи — по одной на каждое состояние хаба. */
const STATE_TEXTS: Readonly<Record<StudyRecordStateName, string>> = {
  studying: '▶️ Учишься',
  waiting:
    '⏳ Поток ещё не начался. Когда ментор его запустит, тебе придёт сообщение — занятия откроются сразу.',
  programDone: '🏆 Программа модуля пройдена. Итог поставит ментор.',
  advanced: '✅ Модуль пройден.',
  notAdvanced: '🟡 Модуль пройден, но не освоен.',
  unfinished: '❌ Модуль не пройден.',
  left: '🚪 Учёба в этом потоке закончилась.',
  requested: '📨 Заявка отправлена — ментор ещё не решил.',
  declined: '🚫 Заявка отклонена.',
};

/** Строка «Учёба» ушедшего по инициатору; признака нет — `STATE_TEXTS.left`. */
const LEFT_TEXTS: Readonly<Record<StudyLeaveKind, string>> = {
  self: '🚪 Ты покинул учёбу в этом потоке.',
  stopped: '🚪 Ты перестал учиться в этом потоке.',
};

/** Название потока, когда его нет в ответе. */
const NO_TITLE = 'без названия';

/** Признак закрытого потока у записи с итогом. */
const STREAM_ENDED = '🏁 Поток завершён.';

type HubRecord = NonNullable<DataOf<typeof StudyHubScreenDef>['record']>;

/** Строка «Учёба:» хаба: на паузе, как ушёл или по состоянию записи. */
class StudyHubLines {
  private constructor() {}

  static state(record: HubRecord): string {
    if (record.pause?.lastDay !== undefined) {
      return PauseLines.hubPaused(record.pause.lastDay);
    }
    return record.left === undefined
      ? STATE_TEXTS[record.state]
      : LEFT_TEXTS[record.left];
  }
}

/**
 * Хаб учёбы в беседе: три режима данных — одна запись (группа учёбы: поток,
 * «Учёба», закрытый поток, прогресс модуля; группа занятия: «Сейчас»,
 * «Последнее занятие»), список записей и «записей нет». Строки
 * списка идут кнопками: подпись и переход приносит код экрана, вид их не
 * печатает.
 */
export const StudyHubView = ScreenPresenter.of(StudyHubScreenDef, {
  render: ({ data, context }, kit) => {
    if (data === undefined) return kit.message(StudyHubScreenDef.label);
    // Однотипные — рядом: занятие с паузой, разделы учёбы, переходы из хаба.
    // Пауза — в ряду занятия: учиться сейчас или взять паузу — один выбор.
    const options = ViewRows.of(kit.options)
      .join('session', [
        'startSession',
        'resumeSession',
        'endSession',
        'returnSession',
        'pause',
        'extendPause',
      ])
      .join('study', ['toProgram', 'toProgress'])
      .join('exits', ['toAll', 'toStreams', 'mainMenu']).options;
    const text = new TextBuilder().bold(StudyHubScreenDef.label);
    const record = data.record;
    if (record !== undefined) {
      text
        .paragraph()
        .bold('Поток:')
        .text(` ${record.title ?? NO_TITLE}`)
        .line()
        .bold('Учёба:')
        .text(` ${StudyHubLines.state(record)}`);
      if (record.streamEnded) text.line().text(STREAM_ENDED);
      if (record.module !== undefined) {
        text
          .line()
          .bold('📊 Прогресс:')
          .text(
            ` ${ProgressBar.of(record.module.completed, record.module.total).text}`,
          );
      }
      if (record.session !== undefined) {
        text.paragraph();
        const rows = SessionTexts.of(record.session, context.timeZone).rows();
        rows.forEach((row, index) => {
          if (index > 0) text.line();
          text.bold(row.label).text(` ${row.value}`);
        });
      }
      // Пауза — последним абзацем, у кнопок: как вернуться раньше и почему
      // кнопки паузы нет.
      const pause = record.pause;
      if (pause?.lastDay !== undefined) {
        text.paragraph().text(PAUSE_TEXTS.hubEarlier);
      }
      if (pause?.studied !== undefined) {
        text.paragraph().text(PauseLines.hubStudied(pause.studied));
      }
      if (pause?.usedUp !== undefined) {
        text.paragraph().text(PauseLines.left(0, pause.usedUp));
      }
      return kit.message(text.build(), options);
    }
    if (data.records !== undefined) {
      return kit.message(
        text.paragraph().text('Выбери поток, чтобы открыть:').build(),
        options,
      );
    }
    return kit.message(
      text
        .paragraph()
        .text('📖 Ты пока не учишься ни в одном потоке')
        .line()
        .text('Выбери поток в каталоге.')
        .build(),
      options,
    );
  },
});
