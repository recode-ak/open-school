import { TaskEvents } from '@o-scl/domain/task/contract';
import { NotificationDef, PlugShow } from 'dmg-ui';
import * as v from 'valibot';
import { TaskKindSocketDef } from '../shared/task-kind.socket';
import { MyTasksScreenDef } from './my-tasks.screen';

/** Payload примеров: дело условного вида у исполнителя. */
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
    title: '📌 Дело модуля',
    lines: ['Первая строка сведений'],
    notice: 'строка дела для уведомления',
  },
  variants: [],
  given: { refs: EXAMPLE_PAYLOAD.refs },
  take: {},
  data: {},
};

/**
 * Худшая длина строки дела (CH-01): не короче строки худшего вклада —
 * заявки в поток с длинными именем и названием потока. Литерал нейтральный:
 * имён потребителей в Def сервиса нет.
 */
const LONG_LINE =
  'Абдуллаева-Кенжебаева Айгерим Сериккызы Младшая ждёт решения по делу «Fullstack JavaScript — осенний поток для начинающих с нуля: вечерняя группа, разбор домашних заданий и менторские созвоны каждую неделю»';

/** Строка дела со спецсимволами MarkdownV2 — проверка экранирования. */
const MARKDOWN_LINE =
  'Иван_Петров*Студентов[1] ждёт решения по делу «JS_Core*осень [2026] (вечер)»';

/**
 * «📋 Новое дело» — уведомление сервисного модуля `tasks`: исполнителю одно
 * сообщение о деле, открытом по событию модуля задач (`task.task.opened`).
 * Строку дела приносит вклад владельца в место «вид дела» на уведомлении
 * (`notice`, без него — «что случилось»); вклада или дела нет — сообщение без
 * строки. Ссылка «▶️ К задаче» открывает «Мои задачи» на этом деле. Сверка и
 * дело о собственном действии события не дают — сообщения нет. Имён
 * владельцев дел в Def нет: примеры — с условным вкладом.
 */
export const NewCaseNotificationDef = NotificationDef.define({
  name: 'newCase',
  label: '📋 Новое дело',
  description:
    'Исполнителю — одно сообщение о деле, открытом по событию: строка вида дела и ссылка «▶️ К задаче» на это дело в «Моих задачах». Сверка и дело о собственном действии сообщения не дают.',
  event: TaskEvents.opened,
  recipients: { from: 'payload', fields: ['executorId'] },
  reads: [],
  data: v.object({
    line: v.pipe(
      v.optional(v.string()),
      v.description(
        'Что за дело: notice вклада, без него — title; вклада или дела нет — поля нет',
      ),
    ),
    case: v.pipe(
      v.optional(PlugShow.schema(TaskKindSocketDef)),
      v.description(
        'Показ вклада владельца дела; вклада или дела нет — поля нет',
      ),
    ),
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
      label: 'Вклада или дела нет',
      description:
        'Вида нет среди вкладов места или дело уже не ждёт — «📋 Новое дело.» без строки.',
      payload: EXAMPLE_PAYLOAD,
      data: {},
    },
    long: {
      label: 'Длинная строка дела',
      description:
        'Строка дела не короче худшего вклада — проверка лимитов сообщения мессенджера.',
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
        'Строка дела со спецсимволами MarkdownV2 — проверка экранирования.',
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
