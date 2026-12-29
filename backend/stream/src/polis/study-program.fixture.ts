import type { StreamState } from '@o-scl/domain/stream';
import { testUuid } from 'dmg-core/testing';

/** Программа тестов учёбы: визитка — уроки из двух шагов и из одного, магазин. */
export const [CARD, SHOP] = [testUuid(1), testUuid(2)];
export const [HEADER, FOOTER, CART] = [
  testUuid(11),
  testUuid(12),
  testUuid(13),
];
export const [H1, H2, F1, C1] = [
  testUuid(21),
  testUuid(22),
  testUuid(23),
  testUuid(24),
];

export const PROGRAM: StreamState['contentSnapshot'] = [
  {
    projectId: CARD,
    projectTitle: 'Сайт-визитка',
    lessons: [
      { lessonId: HEADER, lessonTitle: 'Вёрстка шапки', stepIds: [H1, H2] },
      { lessonId: FOOTER, lessonTitle: 'Подвал', stepIds: [F1] },
    ],
  },
  {
    projectId: SHOP,
    projectTitle: 'Магазин',
    lessons: [{ lessonId: CART, lessonTitle: 'Корзина', stepIds: [C1] }],
  },
];
