import { F } from 'dmg-core';
import * as v from 'valibot';
import { silentFlag } from '../../not-received';

/** Использование курса: что уже сделано по его программе. */
export const CourseUsageVo = v.object({
  steps: F.int('Шагов в программе курса'),
  streams: F.int('Проведённых потоков по курсу'),
  schools: F.int('Различных школ среди потоков'),
  mentors: F.int('Различных менторов среди потоков'),
});

/** Использование курса. */
export type CourseUsageVo = v.InferOutput<typeof CourseUsageVo>;

/**
 * Авторский курс — карточка окна «Авторство»: название, модулей в программе
 * и, если прочиталось, использование курса. Описание, этапы и статусы в данные
 * не идут.
 */
export const AuthoredItemVo = v.object({
  title: v.pipe(v.string(), v.description('Название курса')),
  modules: F.int('Модулей в программе курса'),
  usage: v.pipe(
    v.optional(CourseUsageVo),
    v.description('Использование курса; чтение не удалось — нет'),
  ),
  usageSilent: silentFlag('как используют курс'),
});

/** Авторский курс в окне «Авторство». */
export type AuthoredItemVo = v.InferOutput<typeof AuthoredItemVo>;
