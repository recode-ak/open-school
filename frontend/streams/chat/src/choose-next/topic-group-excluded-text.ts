import { GROUP_EXCLUDED_TEXTS } from '@o-scl/ui';
import { DayText } from '../shared/day-text';

/** Данные сообщения: название потока и день его завершения. */
type TopicExclusion = {
  readonly streamTitle: string;
  readonly endedDay?: string;
};

/**
 * Текст «Ты больше не в группе студентов школы» после удаления темы потока
 * (SC-12) — один у двух поводов (удаление темы и смена выбора после него):
 * тема удалена — поток закончился (дня нет — без него), кто остаётся в
 * группе, пути назад — «Хочу учиться дальше» кнопкой и запись на поток.
 * Кнопки — ссылки кода. Абзацы — через пустую строку.
 */
export class TopicGroupExcludedText {
  private constructor() {}

  static of({ streamTitle, endedDay }: TopicExclusion): string {
    const removed =
      endedDay === undefined
        ? `Тема потока «${streamTitle}» удалена.`
        : `Тема потока «${streamTitle}» удалена: поток закончился ${DayText.format(endedDay)}.`;
    return [
      GROUP_EXCLUDED_TEXTS.title,
      `${removed} В группе остаются те, кто учится или выбрал «Хочу учиться дальше» или «Хочу повторить».`,
      'Вернуться можно: выбери «Хочу учиться дальше» — кнопка ниже, бот пригласит на следующий поток; или запишись на поток сам — потоки в разделе «Школа».',
    ].join('\n\n');
  }
}
