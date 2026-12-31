/**
 * Виды задач круга отзывов: их открывает и закрывает сам polis, школа только
 * показывает. `PEER_REVIEW_TASK_KINDS` — виды прежних окон, новых задач в них нет.
 */
export const REVIEW_ROUND_TASK_KINDS = {
  /** Студент закончил учёбу. */
  ended: 'peer-review.ended',
  /** Студент ушёл из потока. */
  left: 'peer-review.left',
} as const;

/** Повод круга и вид его задач — по виду судьбы. Подпись видят люди в polis. */
export const REVIEW_ROUND_OCCASIONS = {
  completed: {
    kind: 'study-ended',
    label: 'Учёба закончена',
    task: REVIEW_ROUND_TASK_KINDS.ended,
  },
  left: {
    kind: 'study-left',
    label: 'Уход из потока',
    task: REVIEW_ROUND_TASK_KINDS.left,
  },
} as const;

/** Вопрос в каждой части один, код у него везде один. */
export const REVIEW_QUESTION_CODE = 'text';

/**
 * Части листов — о ком спрашивают: вопрос, кем этот человек приходится
 * отвечающему (`as`) и кем отвечающий — ему (`author`).
 */
export const REVIEW_ROUND_PARTS = {
  student: {
    question: 'Отзыв о студенте',
    as: { code: 'student', label: 'студент' },
    author: 'mentor',
  },
  mentor: {
    question: 'Отзыв о менторе',
    as: { code: 'mentor', label: 'ментор' },
    author: 'student',
  },
  classmates: {
    question: 'Отзыв о соученике',
    as: { code: 'classmate', label: 'соученик' },
    author: 'classmate',
  },
} as const;

/** Отзывов на странице чтения агента: отзыв бывает до 3500 знаков. */
export const REVIEWS_PER_PAGE = 10;

/** Скольких людей и полисов polis принимает в одном вопросе о сказанном. */
export const REVIEWS_SEARCH_LIMIT = 100;
