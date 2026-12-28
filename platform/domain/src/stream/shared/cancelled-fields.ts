import { F } from 'dmg-core';
import * as v from 'valibot';

/**
 * Общие поля событий о снятом действии: его начали в polis, ответа не было, а
 * потом polis отказал. Название потока — сразу: новый поток уже исчез.
 */
export const cancelledFields = {
  streamId: F.uuid('потока'),
  streamTitle: F.string('Название потока'),
  by: F.uuid('нажавшего: ему и сообщают'),
  reason: v.pipe(
    v.string(),
    v.description('Почему polis отказал — словами для человека'),
  ),
};
