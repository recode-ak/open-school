import { TaskMarkEvents } from '@o-scl/domain/task/contract';
import { NotificationDef, PlugShow } from 'dmg-ui';
import * as v from 'valibot';
import { silentFlag } from '../../not-received';
import { TaskKindSocketDef } from '../shared/task-kind.socket';
import { MyTasksScreenDef } from './my-tasks.screen';

/** Payload примеров: задача условного вида у исполнителя. */
const EXAMPLE_PAYLOAD = {
  kind: 'sample.case',
  key: '00000000-0000-4000-8000-0000000c0001',
  refs: { caseId: '00000000-0000-4000-8000-0000000c0001' },
  executorId: '00000000-0000-4000-8000-0000000e0001',
} as const;

/**
 * Показ условного вклада на уведомлении — литералом по схеме места: сервис
 * не знает своих потребителей. Вариантов нет: на уведомлении они не
 * показываются.
 */
const SAMPLE_CASE = {
  plug: 'sampleTask',
  key: EXAMPLE_PAYLOAD.kind,
  texts: {
    title: '📌 Задача модуля',
    lines: ['Первая строка сведений'],
    notice: 'строка задачи для уведомления',
  },
  variants: [],
  given: { refs: EXAMPLE_PAYLOAD.refs },
  take: {},
  data: {},
};

/**
 * Худшая длина строки задачи (CH-01): не короче строки худшего вклада —
 * заявки в поток с длинными именем и названием потока. Литерал нейтральный:
 * имён потребителей в Def сервиса нет.
 */
const LONG_LINE =
  'Абдуллаева-Кенжебаева Айгерим Сериккызы Младшая ждёт решения по задаче «Fullstack JavaScript — осенний поток для начинающих с нуля: вечерняя группа, разбор домашних заданий и менторские созвоны каждую неделю»';

/** Строка задачи со спецсимволами MarkdownV2 — проверка экранирования. */
const MARKDOWN_LINE =
  'Иван_Петров*Студентов[1] ждёт решения по задаче «JS_Core*осень [2026] (вечер)»';

/**
 * «📋 Новая задача» — уведомление сервисного модуля `tasks`: исполнителю одно
 * сообщение о задаче, открытой по событию модуля задач (`task.task-mark.opened`).
 * Строку задачи приносит вклад владельца в место «вид задачи» на уведомлении
 * (`notice`, без него — «что случилось»); вклада или задачи нет — сообщение без
 * строки, не ответил сервис владельца — «Задача: данные не получены». Ссылка «▶️ К задаче» открывает «На мне» на этой задаче. Сверка и
 * задача о собственном действии события не дают — сообщения нет. Имён
 * владельцев задач в Def нет: примеры — с условным вкладом.
 */
export const NewCaseNotificationDef = NotificationDef.define({
  name: 'newCase',
  label: '📋 Новая задача',
  description:
    'Исполнителю — одно сообщение о задаче, открытой по событию: строка вида задачи и ссылка «▶️ К задаче» на эту задачу в «На мне». Сверка и задача о собственном действии сообщения не дают.',
  event: TaskMarkEvents.opened,
  recipients: { from: 'payload', fields: ['executorId'] },
  reads: [],
  data: v.object({
    line: v.pipe(
      v.optional(v.string()),
      v.description(
        'Что за задача: notice вклада, без него — title; вклада или задачи нет — поля нет',
      ),
    ),
    case: v.pipe(
      v.optional(PlugShow.schema(TaskKindSocketDef)),
      v.description(
        'Показ вклада владельца задачи; вклада или задачи нет — поля нет',
      ),
    ),
    silent: silentFlag('что это за задача'),
  }),
  sockets: [{ socket: TaskKindSocketDef, at: 'case' }],
  links: () => [{ screen: MyTasksScreenDef, label: '▶️ К задаче' }],
  examples: {
    notice: {
      label: 'Строка уведомления',
      description: 'Вклад дал строку уведомления (`notice`) — она в сообщении.',
      payload: EXAMPLE_PAYLOAD,
      data: { line: SAMPLE_CASE.texts.notice, case: SAMPLE_CASE },
    },
    titleOnly: {
      label: 'Без строки уведомления',
      description:
        'У вклада нет строки уведомления — в сообщении «что случилось».',
      payload: EXAMPLE_PAYLOAD,
      data: {
        line: SAMPLE_CASE.texts.title,
        case: {
          ...SAMPLE_CASE,
          texts: { title: SAMPLE_CASE.texts.title },
        },
      },
    },
    noCase: {
      label: 'Вклада или задачи нет',
      description:
        'Вида нет среди вкладов места или задача уже не ждёт — «📋 Новая задача.» без строки.',
      payload: EXAMPLE_PAYLOAD,
      data: {},
    },
    silent: {
      label: 'Сервис о задаче не ответил',
      description:
        'Сообщение уходит, на месте строки — «Задача: данные не получены»; ссылка ведёт к задаче.',
      payload: EXAMPLE_PAYLOAD,
      data: { silent: true },
    },
    long: {
      label: 'Длинная строка задачи',
      description:
        'Строка задачи не короче худшего вклада — проверка лимитов сообщения мессенджера.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        line: LONG_LINE,
        case: {
          ...SAMPLE_CASE,
          texts: { ...SAMPLE_CASE.texts, notice: LONG_LINE },
        },
      },
    },
    markdown: {
      label: 'Спецсимволы MarkdownV2',
      description:
        'Строка задачи со спецсимволами MarkdownV2 — проверка экранирования.',
      payload: EXAMPLE_PAYLOAD,
      data: {
        line: MARKDOWN_LINE,
        case: {
          ...SAMPLE_CASE,
          texts: { ...SAMPLE_CASE.texts, notice: MARKDOWN_LINE },
        },
      },
    },
  },
});
