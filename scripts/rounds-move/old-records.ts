import { join } from 'node:path';
import { OLD_ROUND_FILES } from '@o-scl/assembly';
import { JsonFile } from 'dmg-core/app';
import * as v from 'valibot';
import type { OldRecords, Refusal } from './rounds-move.types';
import { SchemaIssues } from './schema-issues';

// Свои копии прежних схем: модуля анкет и записей отзывов в новой версии нет.
// Только то, что читает перенос.

const Base = {
  uuid: v.string(),
  createdAt: v.number(),
  updatedAt: v.optional(v.number()),
};

export const OldWindowSchema = v.object({
  ...Base,
  scopeId: v.string(),
  subjectId: v.string(),
  expiresAt: v.number(),
  participants: v.array(v.string()),
  payload: v.object({
    subjectOutcome: v.picklist([
      'completed_passed',
      'completed_not_passed',
      'dropped',
      'never_started',
    ]),
    mentorId: v.string(),
    moduleOutcome: v.optional(
      v.picklist(['advanced', 'not_advanced', 'unfinished']),
    ),
    leftBy: v.optional(v.picklist(['self', 'stopped'])),
  }),
});

export const OldReviewSchema = v.object({
  ...Base,
  ...{ campaignId: v.string(), scopeId: v.string() },
  authorId: v.string(),
  direction: v.picklist([
    'student_student',
    'student_mentor',
    'mentor_student',
  ]),
  recipientId: v.string(),
  text: v.string(),
});

/** Курсы, у которых была анкета: настоящий и тестовый. */
export const COURSES_WITH_QUESTIONS = [
  '29adc3be-873e-47ec-aa30-61f5e6e25d4e',
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
] as const;

const Asks = {
  question: v.string(),
  questionCode: v.string(),
  condition: v.optional(
    v.object({ questionCode: v.string(), answerCodes: v.array(v.string()) }),
  ),
};

const Question = v.variant('type', [
  v.object({ ...Asks, type: v.literal('text') }),
  v.object({
    ...{ ...Asks, type: v.literal('choice'), multiple: v.boolean() },
    answers: v.array(
      v.object({
        ...{ answer: v.string(), answerCode: v.string() },
        withText: v.optional(v.boolean()),
      }),
    ),
  }),
]);

const Filled = {
  ...Base,
  /** Шкалу и приглашения школа не заводила: такая запись — отказ. */
  kind: v.literal('standard'),
  respondentId: v.string(),
  ownerInfo: v.object({ courseId: v.picklist(COURSES_WITH_QUESTIONS) }),
  questionPool: v.object({ questions: v.array(Question) }),
  answers: v.array(
    v.object({
      ...{ questionCode: v.string(), answerCode: v.string() },
      ...{ answerText: v.optional(v.string()), answeredAt: v.number() },
    }),
  ),
};

export const OldQuestionnaireSchema = v.variant('status', [
  v.object({ ...Filled, status: v.literal('in_progress') }),
  v.object({
    ...Filled,
    status: v.literal('completed'),
    completedAt: v.number(),
  }),
  v.object({
    ...{ ...Filled, status: v.literal('abandoned') },
    abandonReason: v.picklist(['by_user', 'timeout']),
  }),
]);

/** Записи одного файла, которые прочлись, и отказы по остальным. */
type Read<T> = { readonly rows: T[]; readonly refusals: Refusal[] };

/** Прежние файлы отзывов и анкет в каталоге данных: только читает. */
export class OldRecordFiles {
  static readonly WINDOWS = OLD_ROUND_FILES.windows;
  static readonly REVIEWS = OLD_ROUND_FILES.reviews;
  static readonly QUESTIONNAIRES = OLD_ROUND_FILES.questionnaires;

  constructor(private readonly dbDir: string) {}

  /** Файла нет — исключение: пустая выгрузка потеряла бы записи молча. */
  async read(): Promise<{
    readonly records: OldRecords;
    readonly refusals: readonly Refusal[];
  }> {
    const windows = await this.rowsOf(OldRecordFiles.WINDOWS, OldWindowSchema);
    const reviews = await this.rowsOf(OldRecordFiles.REVIEWS, OldReviewSchema);
    const questionnaires = await this.rowsOf(
      OldRecordFiles.QUESTIONNAIRES,
      OldQuestionnaireSchema,
    );
    return {
      records: {
        ...{ windows: windows.rows, reviews: reviews.rows },
        questionnaires: questionnaires.rows,
      },
      refusals: [windows, reviews, questionnaires].flatMap(
        (each) => each.refusals,
      ),
    };
  }

  /** Текст ошибки разбора не выносится: в нём — куски файла, слова людей. */
  private static async jsonOf(path: string): Promise<unknown> {
    try {
      return await new JsonFile(path).read();
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      throw new Error(`файл не разобран: ${path}`);
    }
  }

  private async rowsOf<S extends v.GenericSchema>(
    file: string,
    schema: S,
  ): Promise<Read<v.InferOutput<S>>> {
    const path = join(this.dbDir, file);
    const raw = await OldRecordFiles.jsonOf(path);
    if (raw === undefined) throw new Error(`файла нет: ${path}`);
    if (!Array.isArray(raw)) throw new Error(`не список записей: ${path}`);
    const read: Read<v.InferOutput<S>> = { rows: [], refusals: [] };
    for (const [at, row] of raw.entries()) {
      const parsed = v.safeParse(schema, row);
      if (parsed.success) read.rows.push(parsed.output);
      else {
        const id = v.is(v.object({ uuid: v.string() }), row)
          ? row.uuid
          : `${file}, запись ${at + 1}`;
        const paths = new SchemaIssues(parsed.issues).paths.join(', ');
        read.refusals.push({ id, why: `запись не читается: ${paths}` });
      }
    }
    return read;
  }
}
