import { OldAnswers } from './old-answers';
import { QuestionnaireRounds } from './questionnaire-rounds';
import type {
  MovedFile,
  OldRecords,
  Refusal,
  RoundPlaces,
} from './rounds-move.types';
import { WindowRounds } from './window-rounds';

/**
 * Все прежние записи — кругами одного файла. Порядок — по дню открытия, затем по
 * id: от порядка в прежних файлах он не зависит, и второй файл такой же.
 */
export class RoundsExport {
  readonly file: MovedFile;
  readonly refusals: readonly Refusal[];

  constructor(
    private readonly records: OldRecords,
    places: RoundPlaces,
    now: number,
  ) {
    const { questionnaires } = records;
    const windows = new WindowRounds(records, places, now).moved();
    const courses = new QuestionnaireRounds(questionnaires, places).moved();
    const rounds = [...windows.rounds, ...courses.rounds];
    this.file = {
      rounds: rounds.toSorted(
        (a, b) => a.openedAt - b.openedAt || (a.roundId < b.roundId ? -1 : 1),
      ),
    };
    this.refusals = [
      ...windows.refusals,
      ...courses.refusals,
      ...RoundsExport.twins(rounds.map(({ roundId }) => roundId)),
    ];
  }

  /** Числа для оператора: по ним сверяют перенос. */
  report(): readonly string[] {
    const { rounds } = this.file;
    const { windows, reviews, questionnaires } = this.records;
    const ids = new Set(rounds.map(({ roundId }) => roundId));
    const ends = (by: string) =>
      rounds.filter(({ closed, refs }) => refs?.streamId && closed?.by === by)
        .length;
    const status = (name: string) =>
      questionnaires.filter((it) => it.status === name).length;
    const told = new Set(reviews.map(({ campaignId }) => campaignId));
    const empty = windows.filter(({ uuid }) => !told.has(uuid)).length;
    const renamed = windows.filter(({ uuid }) => !ids.has(uuid)).length;
    const trimmed = questionnaires.flatMap((it) =>
      new OldAnswers(it).hidden.map((code) => `${it.uuid} ${code}`),
    );
    return [
      `Кругов: ${rounds.length}`,
      `Окон: ${windows.length} — написали все: ${ends('all')}, вышел срок: ${ends('expired')}; пустых: ${empty}`,
      `Отзывов: ${reviews.length}`,
      `Анкет: ${questionnaires.length} — законченных: ${status('completed')}, прерванных: ${status('abandoned')}, идущих: ${status('in_progress')}`,
      `Окон, чей id сменился: ${renamed}`,
      `Снято ответов на скрытые вопросы: ${trimmed.length}`,
      ...trimmed.map((it) => `  ${it}`),
    ];
  }

  /** Два круга с одним id polis принял бы за повтор и потерял бы второй. */
  private static twins(ids: readonly string[]): Refusal[] {
    const again = ids.filter((id, at) => ids.indexOf(id) !== at);
    return again.map((id) => ({ id, why: 'этот id круга у двух записей' }));
  }
}
