import type { StudyPastPlan } from '@o-scl/be-stream';
import type { WriteOutcome } from './study-past.types';

type Count = StudyPastPlan['numbers']['finished'];

const ROWS: readonly (readonly [keyof Count, string])[] = [
  ['records', 'записей'],
  ['studentGoals', 'целей студентов'],
  ['projects', 'проектов'],
  ['completed', 'выполнено'],
  ['left', 'остановлено: ушли'],
  ['ended', 'остановлено: исход раньше конца'],
  ['open', 'открыто'],
  ['begun', 'уроков начато'],
  ['done', 'уроков закончено'],
];

/** Слова отчёта: числа и id, без имён людей. */
export class StudyPastReport {
  private constructor() {}

  static plan({
    numbers,
    causes,
    calls,
    links,
    ...plan
  }: StudyPastPlan): readonly string[] {
    const { finished, running } = numbers;
    const kinds = Map.groupBy(calls, ({ uc }) => uc);
    const counts = [...kinds].map(([uc, its]) => `${uc} ${its.length}`);
    const lists: readonly (readonly [string, readonly string[]])[] = [
      ['Целей не будет, ни одного шага', plan.idle],
      ['Конец — последний день учёбы, а не день из polis', plan.shifted],
      ['Без имени', plan.nameless],
    ];
    return [
      'Потоки: завершённые / идущие / всего',
      ...ROWS.map(([key, label]) => {
        const [past, now] = [finished[key], running[key]];
        return `  ${label}: ${past} / ${now} / ${past + now}`;
      }),
      `Ушли: сами ${causes.voluntary}, долго без занятий ${causes.inactivity}, решение ментора ${causes.by_mentor}`,
      ...lists
        .filter(([, ids]) => ids.length > 0)
        .map(([label, ids]) => `${label}: ${ids.join(', ')}`),
      `Всего вызовов ${calls.length}: ${counts.join(', ')}; ссылок ${links.length}`,
    ];
  }

  static written(
    outcome: WriteOutcome,
    total: number,
    ms: number,
  ): readonly string[] {
    const { kind, written, already } = outcome;
    const counts = `Записано: ${written}, уже было: ${already}, за ${Math.round(ms / 1000)} с.`;
    if (kind === 'done') return [counts, 'Дальше — check.'];
    const { at, call, code } = outcome;
    const { input } = call;
    const id = 'projectId' in input ? input.projectId : undefined;
    const key = 'key' in input ? input.key : 'без id';
    const where = `вызов ${at} из ${total}, ${call.uc} ${id ?? key}`;
    if (kind === 'broken') {
      return [
        counts,
        `polis сломался посреди вызова: ${where} — ${code}. Запись остановлена.`,
        'Повторять write нельзя, пока не проверена история polis: history_ok, шаг 5 в docs/guides/ops/data.md. Объект без единой записи — возвращать снимок.',
      ];
    }
    return kind === 'refused'
      ? [counts, `polis отказал: ${where} — ${code}. Запись остановлена.`]
      : [
          counts,
          `polis молчит, исход неизвестен: ${where}.`,
          'Сервис жив — повтори write тем же файлом. Падал или перезапускался — сперва проверь его данные: возможно, нужен снимок (docs/guides/ops/data.md).',
        ];
  }
}
