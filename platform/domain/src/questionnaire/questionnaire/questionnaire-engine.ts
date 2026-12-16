import * as v from 'valibot';
import type { Condition, Question } from './question';
import { QuestionSchema } from './question';
import type { AnswerVo } from './questionnaire.state';

/**
 * Движок анкеты.
 * Знает структуру вопросов-ответов, логику ветвления, валидацию.
 * Предоставляет для агрегата API навигации по вопросам.
 */
export class QuestionnaireEngine {
  private readonly pool: Question[];
  private readonly index: Map<string, Question>;

  /**
   * @param pool — полный пул вопросов. Все вопросы итерируются с учётом ветвлений.
   */
  constructor(pool: Question[]) {
    this.pool = this.validate(pool);
    this.index = new Map(this.pool.map((q) => [q.questionCode, q]));
  }

  /**
   * Следующий вопрос маршрута после `currentCode` (null — первый вопрос).
   * Код вне пула — null.
   */
  getNextQuestion(
    currentCode: string | null,
    answers: AnswerVo[],
  ): Question | null {
    const start =
      currentCode === null
        ? 0
        : this.pool.findIndex((q) => q.questionCode === currentCode) + 1;
    if (start === 0 && currentCode !== null) return null;
    const onRoute = new Set(this.route(answers));
    return (
      this.pool.slice(start).find((q) => onRoute.has(q.questionCode)) ?? null
    );
  }

  /**
   * Коды вопросов активного маршрута по ответам, в порядке показа. Один проход
   * по пулу: условный вопрос входит, только если вопрос-источник уже вошёл в
   * маршрут и его ответ совпадает по any-of. Условие ссылается только назад
   * (`validate`), поэтому ответ вопроса вне маршрута не включает зависимых —
   * цепочка рвётся целиком. Дубли по `questionCode` — берётся первый ответ.
   */
  route(answers: AnswerVo[]): string[] {
    const byCode = new Map<string, AnswerVo>();
    for (const answer of answers) {
      if (!byCode.has(answer.questionCode)) {
        byCode.set(answer.questionCode, answer);
      }
    }
    const route: string[] = [];
    const onRoute = new Set<string>();
    for (const question of this.pool) {
      const { condition } = question;
      const shown =
        condition === undefined ||
        (onRoute.has(condition.questionCode) &&
          this.matches(condition, byCode.get(condition.questionCode)));
      if (shown) {
        route.push(question.questionCode);
        onRoute.add(question.questionCode);
      }
    }
    return route;
  }

  /** Ответы вопросов маршрута в прежнем порядке; прочие снимаются. */
  retainOnRoute(answers: AnswerVo[]): AnswerVo[] {
    const onRoute = new Set(this.route(answers));
    return answers.filter((a) => onRoute.has(a.questionCode));
  }

  /**
   * Вопрос маршрута перед `code`; у первого — null. Код вне маршрута —
   * дефект записи (текущий вопрос не на маршруте ответов), исключение.
   */
  getPrevious(code: string, answers: AnswerVo[]): Question | null {
    const route = this.route(answers);
    const idx = route.indexOf(code);
    if (idx === -1) {
      throw new Error(`Вопрос "${code}" вне маршрута ответов`);
    }
    const previous = route[idx - 1];
    return previous === undefined ? null : this.getRequiredByCode(previous);
  }

  /**
   * Совпадает ли ответ с условием any-of: multiple-ответ хранится склейкой
   * кодов через запятую ('mon,wed'), достаточно пересечения хотя бы одного.
   */
  private matches(condition: Condition, answer: AnswerVo | undefined): boolean {
    if (answer === undefined) return false;
    const selectedCodes = answer.answerCode.split(',').filter(Boolean);
    return condition.answerCodes.some((code) => selectedCodes.includes(code));
  }

  /** Вопрос по коду */
  getByCode(code: string): Question | undefined {
    return this.index.get(code);
  }

  /** Вопрос по коду; запись с вопросом вне пула — исключение. */
  getRequiredByCode(code: string): Question {
    const question = this.index.get(code);
    if (question === undefined) {
      throw new Error(`Вопрос "${code}" не найден в пуле`);
    }
    return question;
  }

  /**
   * Прогресс вопроса: позиция (1-based) и total — по активному маршруту
   * (`route`), а не по полному пулу: base — 10, intensive — 9 при пуле в 11.
   * Вопрос вне маршрута — undefined.
   */
  getProgress(
    questionCode: string,
    answers: AnswerVo[],
  ): { index: number; total: number } | undefined {
    const route = this.route(answers);
    const idx = route.indexOf(questionCode);
    if (idx === -1) return undefined;
    return { index: idx + 1, total: route.length };
  }

  /**
   * Строит Valibot-схему валидации ответа для вопроса.
   */
  buildValidationSchema(
    questionCode: string,
  ): v.BaseSchema<unknown, unknown, v.BaseIssue<unknown>> {
    const question = this.getByCode(questionCode);
    if (!question) {
      throw new Error(`Вопрос "${questionCode}" не найден в пуле`);
    }

    if (question.type === 'text') {
      return v.pipe(v.string(), v.nonEmpty('Ответ не может быть пустым'));
    }

    // choice
    const answerCodes = question.answers.map((a) => a.answerCode);

    if (!question.multiple) {
      return v.picklist(answerCodes, 'Выбери один из предложенных вариантов');
    }

    return v.pipe(
      v.array(v.string()),
      v.minLength(1, 'Выбери хотя бы один вариант'),
      v.check(
        (items) => items.every((item) => answerCodes.includes(item)),
        'Все выбранные значения должны быть допустимыми вариантами',
      ),
    );
  }

  /** Валидация целостности пула */
  private validate(rawItems: unknown[]): Question[] {
    const parsed = rawItems.map((item, idx) => {
      try {
        return v.parse(QuestionSchema, item);
      } catch (e) {
        const msg = e instanceof v.ValiError ? e.message : String(e);
        throw new Error(`Ошибка валидации вопроса #${idx}: ${msg}`);
      }
    });

    const codes = new Set<string>();
    for (const q of parsed) {
      if (codes.has(q.questionCode)) {
        throw new Error(`Дублирующийся questionCode: ${q.questionCode}`);
      }
      codes.add(q.questionCode);
    }

    for (const q of parsed) {
      if (q.type === 'choice') {
        const answerCodes = new Set<string>();
        for (const a of q.answers) {
          if (answerCodes.has(a.answerCode)) {
            throw new Error(
              `Дублирующийся answerCode "${a.answerCode}" в вопросе "${q.questionCode}"`,
            );
          }
          answerCodes.add(a.answerCode);
        }
      }
    }

    // Text-вопрос не должен содержать answers
    for (let i = 0; i < parsed.length; i++) {
      const q = parsed[i];
      if (q?.type === 'text') {
        const raw = rawItems[i];
        if (raw && typeof raw === 'object' && 'answers' in raw) {
          throw new Error(
            `Текстовый вопрос "${q.questionCode}" не должен содержать answers`,
          );
        }
      }
    }

    const codeToIndex = new Map(
      parsed.map((q, idx) => [q.questionCode, idx] as const),
    );
    for (const q of parsed) {
      if (q.condition) {
        if (!codeToIndex.has(q.condition.questionCode)) {
          throw new Error(
            `condition в вопросе "${q.questionCode}" ссылается на несуществующий questionCode: ${q.condition.questionCode}`,
          );
        }
        // Инвариант «условие только назад»: условие обязано ссылаться на вопрос,
        // стоящий раньше по пулу. Это гарантирует разрешимость условия
        // на момент показа вопроса (ответ на источник условия уже получен).
        const targetIdx = codeToIndex.get(q.condition.questionCode);
        const ownIdx = codeToIndex.get(q.questionCode);
        if (
          targetIdx !== undefined &&
          ownIdx !== undefined &&
          targetIdx >= ownIdx
        ) {
          throw new Error(
            `condition в вопросе "${q.questionCode}" ссылается на вопрос, стоящий позже в пуле: ${q.condition.questionCode}`,
          );
        }
      }
    }

    return parsed;
  }
}
