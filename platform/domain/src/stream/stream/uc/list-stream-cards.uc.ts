import { allowAll, UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { StreamArDef, StreamCardVo } from '../stream.ar';
import { ListStreamsUcDef } from './list-streams.uc';

/**
 * Потоки карточками: `listStreams` отдаёт каждый поток с программой, для
 * ответа агента это лишний объём. Фильтры и права — те же; `system` — для
 * отзывов о человеке: по карточкам `peer-review` узнаёт полисы школы.
 */
export const ListStreamCardsUcDef = UseCaseDef.define({
  name: 'listStreamCards',
  label: 'Карточки потоков',
  description:
    'Потоки с фильтрами по статусу, ментору и школе: название, модуль, ментор, статус, даты. Подробности потока — отдельным чтением.',
  type: 'query',
  aggregate: StreamArDef,
  callers: ['user', 'guest', 'system'],
  policy: allowAll,
  input: ListStreamsUcDef.input,
  output: v.pipe(v.array(StreamCardVo), v.description('Карточки потоков')),
  errors: [],
});
