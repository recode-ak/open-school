import { OpenAppTaskUcDef } from '@o-scl/domain/projects/contract';
import {
  GetStreamMembersUcDef,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import { EventReactionDef } from 'dmg-core';
import { ReviewCampaignArDef } from '../review-campaign.ar';
import { ReviewCampaignEvents } from '../review-campaign.events';

/**
 * Создание кампании по судьбе студента: событие `student.completed` или
 * `student.abandoned` потока открывает окно отзывов. Проекцию исхода и
 * адресатов строит `StudentFateDqs`, уникальность (пара, вид судьбы) —
 * `ReviewCampaignRules`, кампанию — `ReviewCampaignAr.create`. Вид — из имени
 * события (`completed` → «завершил», `abandoned` → «ушёл»). Кампания этого
 * вида уже есть — успех без записи; состав потока недоступен — предупреждение
 * и выход без кампании. Реакции идут не дожидаясь друг друга: запись ухода в
 * прочитанном составе уже не «ушёл» (повторная запись в наборе или возврат
 * ментором обогнали создание) — окна нет, успех без записи; так закрыта гонка
 * с `closeLeftCampaign`. Сначала две задачи в polis, потом окно: первую он не
 * взял — окна нет, его откроет `openMissedWindows`; не взял вторую — окно есть,
 * задачу добавит `syncReviewTasks`; поток уже завершён — окна не будет.
 */
export const CreateStudentCampaignErDef = EventReactionDef.define({
  name: 'createStudentCampaign',
  label: 'Создать кампанию по судьбе студента',
  description:
    'Когда студент завершил модуль потока или ушёл с него, открывается окно отзывов о его судьбе для него самого и ментора; повтор того же вида судьбы для пары (поток, студент) кампанию не создаёт, а вернувшийся и завершивший студент получает окно «завершил» рядом с прежним окном «ушёл». Если к моменту создания ушедший уже снова записался в наборе или возвращён ментором, окно «ушёл» не открывается. Ментору и студенту сразу открываются задачи об отзывах.',
  on: [StudentEvents.completed, StudentEvents.abandoned],
  touches: [ReviewCampaignArDef],
  calls: [GetStreamMembersUcDef, OpenAppTaskUcDef],
  emits: [ReviewCampaignEvents.created],
});
