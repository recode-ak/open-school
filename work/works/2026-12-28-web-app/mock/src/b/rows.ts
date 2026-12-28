/** Строки таблицы потока: факты общие, порядок и группы — Б. */
import { progressOf } from '../shared/facts.ts';
import { school } from '../shared/school.svelte.ts';
import { studyDays, type StudyDay } from '../shared/days.ts';
import { type Sign, signOf, type StreamRow } from '../shared/stream.ts';
import type { ModuleInfo, Stream } from '../../data/mock.types.ts';
import { urgencyOf } from './tone.ts';

export const DAYS_SHOWN = 14;

export type Row = StreamRow & {
  readonly id: string;
  readonly name: string;
  readonly sign: Sign | null;
  /** Пройдено уроков; `null` — ещё не в потоке. */
  readonly done: number | null;
  readonly where: string | null;
  readonly studiedAt: number;
  readonly days: readonly StudyDay[];
};

export type Column = 'name' | 'where' | 'last' | 'days' | 'state';
export type Order = { readonly by: Column; readonly up: boolean };

/** С какого конца сортировать по первому нажатию: с того, где вероятнее беда. */
export const firstUp: Readonly<Record<Column, boolean>> = {
  name: true,
  where: true,
  last: true,
  days: true,
  state: true,
};

export const rowOf = (row: StreamRow, module: ModuleInfo): Row => {
  const { record, request, personId } = row;
  const progress = record ? progressOf(module, record.currentStepId) : null;
  const current = progress?.current;
  const lessonNumber = current ? current.project.lessons.indexOf(current.lesson) + 1 : 0;
  return {
    ...row,
    id: record?.id ?? request?.id ?? personId,
    name: school.person(personId)?.name ?? personId,
    sign: record ? signOf(record) : null,
    done: progress?.lessonsDone ?? null,
    where: current
      ? `Проект ${current.projectNumber}, урок ${lessonNumber}`
      : progress
        ? 'Программа пройдена'
        : null,
    studiedAt: Date.parse(record?.lastStudiedAt ?? '') || 0,
    days: record ? studyDays(record, module, school.now, school.timeZone, DAYS_SHOWN) : [],
  };
};

const keys: Readonly<Record<Column, (row: Row) => number | string>> = {
  name: ({ name }) => name,
  where: ({ done }) => done ?? -1,
  last: ({ studiedAt }) => studiedAt,
  days: ({ days }) => days.filter(({ mark }) => mark === 'studied').length,
  state: ({ sign }) => (sign ? urgencyOf(sign) : -1),
};

export const sorted = (rows: readonly Row[], { by, up }: Order): readonly Row[] => {
  const key = keys[by];
  return rows.toSorted((a, b) => {
    const [x, y] = [key(a), key(b)];
    const order =
      typeof x === 'string' ? x.localeCompare(String(y), 'ru') : x - Number(y);
    return (up ? order : -order) || a.studiedAt - b.studiedAt || a.name.localeCompare(b.name, 'ru');
  });
};

export type RowGroup = { readonly title: string; readonly rows: readonly Row[] };

/** Учатся, просятся, с итогом, ушли: разные люди, в одну сортировку не мешаем. */
export const rowGroups = (stream: Stream, module: ModuleInfo, order: Order): readonly RowGroup[] => {
  const rows = Object.values(school.groupsOf(stream))
    .flat()
    .map((row) => rowOf(row, module));
  const titleOf = ({ record }: Row): string => {
    if (!record) return 'Заявки';
    if (record.status === 'active') return 'Учатся';
    if (record.status === 'enrolled') return 'Записаны';
    return record.status === 'abandoned' ? 'Ушли' : 'С итогом';
  };
  const grouped = Map.groupBy(rows, titleOf);
  return ['Заявки', 'Учатся', 'Записаны', 'С итогом', 'Ушли'].flatMap((title) => {
    const own = grouped.get(title);
    return own ? [{ title, rows: sorted(own, order) }] : [];
  });
};
