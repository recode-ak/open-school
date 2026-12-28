import { DeterministicId } from '../deterministic-id';

/**
 * Id учебного дня: одна запись на поток и день — id выводится из них
 * (`DeterministicId`), поэтому перезапуск узнаёт, что сводка ушла, а гонка двух
 * прогонов — конфликт версии, а не вторая сводка. Не класс: у него только
 * статический член (`noStaticOnlyClass`).
 */
export const StudyDayId = {
  /** `day` — день школы, `ГГГГ-ММ-ДД`. */
  of(streamId: string, day: string): string {
    return new DeterministicId(`study-day:${streamId}:${day}`).uuid();
  },
};
