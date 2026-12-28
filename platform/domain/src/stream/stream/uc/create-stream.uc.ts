import {
  GetModuleSnapshotUcDef,
  GetModuleTitleUcDef,
  ModuleErrors,
} from '@o-scl/domain/course/contract';
import { UseCaseDef } from 'dmg-core';
import * as v from 'valibot';
import { enrollmentKeyInput } from '../../shared/stream-fields';
import { StreamArDef } from '../stream.ar';
import { StreamErrors } from '../stream.errors';
import { StreamEvents } from '../stream.events';
import { StreamPolicy } from '../stream.policy';
import { StreamRules } from '../stream.rules';
import { StreamState } from '../stream.state';
import {
  STREAM_POLIS_CALLS,
  STREAM_POLIS_REFUSALS,
} from '../stream-polis.const';

const { entries } = StreamState;

/**
 * Создание потока — сразу в наборе. Ментор потока — субъект, школа — из
 * настроек приложения, поэтому их во входе нет; снимок контента UC берёт
 * у модуля курсов в момент создания (`getModuleSnapshot`). Старт — момент
 * UTC: дату и время по зоне школы переводит экран. Номер потока
 * школа выдаёт сама — во входе его нет; UC расходует следующий номер школы,
 * но в название его не подставляет: номером назван полис потока.
 */
export const CreateStreamUcDef = UseCaseDef.define({
  name: 'createStream',
  label: 'Создать поток',
  description:
    'Создаёт поток по модулю курса с набором студентов, расходует следующий номер школы (UC в название его не подставляет) и фиксирует снимок контента модуля.',
  type: 'command',
  aggregate: StreamArDef,
  callers: ['user'],
  visible: true,
  policy: StreamPolicy.rules.canCreate,
  rules: [StreamRules.rules.startNotInPast, StreamRules.rules.titleFree],
  calls: [
    GetModuleSnapshotUcDef,
    GetModuleTitleUcDef,
    ...STREAM_POLIS_CALLS.create,
  ],
  input: v.object({
    title: entries.title,
    description: entries.description,
    moduleId: entries.moduleId,
    startDate: entries.startDate,
    venue: entries.venue,
    goal: entries.goal,
    result: entries.result,
    rules: entries.rules,
    additional: entries.additional,
    targetAudience: entries.targetAudience,
    enrollmentKey: enrollmentKeyInput,
  }),
  output: v.object({ streamId: entries.uuid }),
  errors: [
    ModuleErrors.NOT_FOUND,
    StreamErrors.START_IN_PAST,
    StreamErrors.TITLE_TAKEN,
    StreamErrors.NOT_ORGANIZER,
    StreamErrors.POLIS_SILENT,
    ...STREAM_POLIS_REFUSALS,
  ],
  emits: [StreamEvents.created],
});
