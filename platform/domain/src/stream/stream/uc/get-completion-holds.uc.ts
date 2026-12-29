import { F, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { ListTasksUcDef, PolisErrors } from '../../../projects/contract';
import { StreamArDef } from '../stream.ar';
import { StreamErrors } from '../stream.errors';
import { StreamPolicy } from '../stream.policy';

/**
 * Что держит завершение потока, когда итог есть у каждого и заявок нет: дела
 * его полиса. Отдельно от `getStream`: тот читают все, а это — обращение к polis.
 */
export const GetCompletionHoldsUcDef = UseCaseDef.define({
  name: 'getCompletionHolds',
  label: 'Что держит завершение потока',
  description:
    'Мешают ли завершить поток открытые дела его полиса. Ждут только отзывы — кого и до какого дня, что-то ещё — названия задач. Студентов без итога и заявки отдаёт getStream. polis молчит — отказ «сервис недоступен».',
  type: 'query',
  aggregate: StreamArDef,
  callers: ['user'],
  visible: true,
  policy: StreamPolicy.rules.canManage,
  calls: [ListTasksUcDef],
  input: v.object({ streamId: F.uuid('потока') }),
  output: v.object({
    held: F.boolean('Завершить нельзя: в полисе потока есть открытые дела'),
    reviews: v.optional(
      v.pipe(
        v.object({
          userIds: v.pipe(
            v.array(F.uuid('человека')),
            v.description('Чьих отзывов ждут'),
          ),
          until: v.optional(
            F.string('День школы ГГГГ-ММ-ДД, позже которого ждать не будут'),
          ),
        }),
        v.description('Держат одни отзывы; держит что-то ещё — поля нет'),
      ),
    ),
    tasks: v.optional(
      v.pipe(
        v.array(F.string('Название задачи')),
        v.description(
          'Открытые задачи полиса, кроме отзывов; нет их — нет поля',
        ),
      ),
    ),
  }),
  errors: [StreamErrors.NOT_FOUND, PolisErrors.NOT_FOUND],
});
