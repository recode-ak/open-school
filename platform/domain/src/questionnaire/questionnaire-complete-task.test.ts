import { describe, expect, it } from 'bun:test';
import { testUuid } from 'dmg-core/testing';
import { QuestionnaireAr } from './questionnaire/questionnaire.ar';
import {
  COURSE,
  OTHER_USER,
  OWNER_INFO,
  QUESTIONNAIRE,
  RESPONDENT,
  simplePool,
  T0,
  T1,
} from './questionnaire/questionnaire.fixture';
import { QuestionnaireCompleteTask } from './questionnaire-complete-task';

const POLIS = testUuid(900);
const rule = new QuestionnaireCompleteTask(POLIS);

const started = (ownerInfo: Record<string, unknown> = OWNER_INFO) => {
  const created = QuestionnaireAr.createStandard(
    {
      uuid: QUESTIONNAIRE,
      respondentId: RESPONDENT,
      pool: simplePool(),
      ownerInfo,
    },
    T0,
  );
  if (!created.ok) throw new Error('анкета не создана');
  return created.value;
};

describe('QuestionnaireCompleteTask', () => {
  it('начатая анкета ждёт отвечающего — в полисе школы, с мига начала, без имён', () => {
    expect(rule.waiting(started())).toEqual([
      {
        kind: 'questionnaire.complete',
        key: QUESTIONNAIRE,
        text: 'Закончить анкету',
        refs: { questionnaireId: QUESTIONNAIRE, courseId: COURSE },
        personIds: [RESPONDENT],
        polisId: POLIS,
        since: T0,
      },
    ]);
  });

  it('ответ посередине миг не сдвигает', () => {
    const questionnaire = started();
    const before = rule.waiting(questionnaire);

    questionnaire.answer(T1, { questionCode: 'q1', answer: 'yes' });

    expect(rule.waiting(questionnaire)).toEqual(before);
  });

  it.each([
    ['курса нет', {}],
    ['курс не строка', { courseId: 42 }],
    ['курс — пустая строка', { courseId: '' }],
    ['курс не uuid', { courseId: 'js-basics' }],
  ])('%s — в refs только анкета', (_, ownerInfo) => {
    expect(rule.waiting(started(ownerInfo))[0]?.refs).toEqual({
      questionnaireId: QUESTIONNAIRE,
    });
  });

  it('прерванная и законченная никого не ждут', () => {
    const abandoned = started();
    abandoned.abandon(T1);
    const completed = started();
    completed.answer(T1, { questionCode: 'q1', answer: 'yes' });
    completed.answer(T1, { questionCode: 'q2', answer: 'ok' });

    expect(rule.waiting(abandoned)).toEqual([]);
    expect(rule.waiting(completed)).toEqual([]);
  });

  it('likert-анкета делом не становится — ни приглашение, ни начатая', () => {
    const created = QuestionnaireAr.createLikert(
      {
        uuid: QUESTIONNAIRE,
        respondentId: OTHER_USER,
        pool: {
          questions: [
            {
              questionCode: 'm1',
              question: 'Пишет код чисто',
              likertMapping: {
                category: 'professional_skills',
                subcategory: 'work_quality',
                weight: 1,
              },
            },
          ],
        },
        ownerInfo: {},
      },
      T0,
    );
    if (!created.ok) throw new Error('анкета не создана');
    const questionnaire = created.value;
    expect(rule.waiting(questionnaire)).toEqual([]);

    questionnaire.start(T1);

    expect(rule.waiting(questionnaire)).toEqual([]);
  });
});
