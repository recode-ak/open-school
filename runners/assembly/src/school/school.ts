import type { SchoolPolis } from '@o-scl/be-stream';
import type { TimeZoneVo } from '@o-scl/kernel';

/** Идентификатор школы U7 в системе (связка со Stream.schoolId) */
export const U7_SCHOOL_ID = 'a0000000-0000-4000-8000-000000000001';

/** Статические данные школы U7 */
export const U7_SCHOOL_STATIC = {
  id: U7_SCHOOL_ID,
  name: 'U7 School',
  timeZone: 'Asia/Oral',
  description:
    'Мы учим не программированию. Мы учим быть программистом и работать в команде.',
  address:
    'Оффлайн уроки на территории BatysHub. Адрес: г. Уральск, ул. Исатая-Махамбета, 84 (здание ЦОН по Чагано-Набережной).',
  contacts: {
    phone: '+7 777 287 8182',
  },
  mentors: ['8d9a56f6-51e7-49f0-ba58-2832b157e718'],
  organizers: ['8d9a56f6-51e7-49f0-ba58-2832b157e718'],
  /** Срок жизни темы потока, дней. */
  topicLifetimeDays: 7,
  /** Срок пересмотра выпускника, месяцев. */
  alumniReviewMonths: 6,
  /**
   * Последний номер потока «до системы»: от него считается первый номер новой
   * школы; после первой выдачи главнее запись нумератора.
   */
  streamNumberBase: 9,
  /** «U7 School» в живом polis; под этим началом имён перенесены её потоки. */
  polis: {
    id: 'f6ff5b1f-72d7-4608-9a11-d8f4930b4f64',
    namePrefix: 'u7-school',
  },
} as const;

/** Сущность школы платформы */
export type School = {
  id: string;
  name: string;
  timeZone: TimeZoneVo;
  description: string;
  address: string;
  contacts: { phone: string; site?: string };
  mentors: string[];
  organizers: string[];
  topicLifetimeDays: number;
  alumniReviewMonths: number;
  streamNumberBase: number;
  /**
   * Полис школы в polis и начало имён её потоков: `<начало>/<модуль> - <номер>`.
   * Начало не менять: полисы, которые уже есть, останутся под старым именем.
   */
  polis: SchoolPolis;
  communityGroup: { id: number; url: string };
  studentGroup: { id: number; inviteUrl: string };
};

/**
 * Фабрика сборки сущности School из статических данных и групп из окружения
 */
export function createSchool(params: {
  communityGroup: { id: number; url: string };
  studentGroup: { id: number; inviteUrl: string };
  contacts?: { site?: string };
  mentors?: readonly string[];
  organizers?: readonly string[];
  polis?: SchoolPolis | undefined;
}): School {
  return {
    ...U7_SCHOOL_STATIC,
    mentors: params.mentors
      ? [...params.mentors]
      : [...U7_SCHOOL_STATIC.mentors],
    organizers: params.organizers
      ? [...params.organizers]
      : [...U7_SCHOOL_STATIC.organizers],
    contacts: {
      ...U7_SCHOOL_STATIC.contacts,
      ...(params.contacts?.site ? { site: params.contacts.site } : {}),
    },
    ...(params.polis ? { polis: params.polis } : {}),
    communityGroup: params.communityGroup,
    studentGroup: params.studentGroup,
  };
}

/**
 * Дефолтная сущность школы для тестов и фикстур. Её `mentors` и `organizers`
 * бот берёт вне production без SCHOOL_*_IDS (`schoolListsOf` раннера бота):
 * это люди мира `core-education` (dev:fixtures) — менять только вместе с ним.
 */
export const TEST_SCHOOL: School = createSchool({
  communityGroup: {
    id: -100123456789,
    url: 'https://t.me/+communityInvite',
  },
  studentGroup: {
    id: -100987654321,
    inviteUrl: 'https://t.me/+studentInvite',
  },
  mentors: [
    '44444444-4444-4444-4444-444444444444',
    '99999999-9999-4999-8999-999999999999',
  ],
  organizers: ['0e0e0e0e-0e0e-4e0e-8e0e-0e0e0e0e0e0e'],
  polis: {
    id: '5c400100-0000-4000-8000-000000000001',
    namePrefix: 'u7-school',
  },
});
