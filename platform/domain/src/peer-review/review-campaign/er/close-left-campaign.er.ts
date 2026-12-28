import { CloseAppTaskUcDef } from '@o-scl/domain/projects/contract';
import { StudentEvents } from '@o-scl/domain/stream/contract';
import { EventReactionDef } from 'dmg-core';
import { ReviewCampaignArDef } from '../review-campaign.ar';

/**
 * Возврат студента в поток (`student.reinstated`) или его повторная запись в
 * наборе (`student.enrolled` той же записи) досрочно закрывает его окно
 * «ушёл» этого потока — `ReviewCampaignAr.closeWindow`. Кампании «ушёл» нет
 * (новая запись; событие обогнало создание — тогда окно не откроет и
 * `createStudentCampaign`; состав был недоступен) — успех без записи. Окно «завершил» и чужие пары не трогаются; события нет — окно
 * читают по времени. Обе задачи окна отменяются в polis; реакцию никто не
 * повторит, поэтому его молчание окна не держит — задачи закроет сверка.
 */
export const CloseLeftCampaignErDef = EventReactionDef.define({
  name: 'closeLeftCampaign',
  label: 'Закрыть окно отзывов об уходе вернувшегося',
  description:
    'Когда ушедший студент возвращается в поток или снова записывается в него в наборе, окно отзывов о его уходе закрывается в этот момент; написанные отзывы остаются, новые в этом окне не принимаются, задачи о них отменяются. У новой записи окна об уходе нет — ничего не меняется.',
  on: [StudentEvents.reinstated, StudentEvents.enrolled],
  touches: [ReviewCampaignArDef],
  calls: [CloseAppTaskUcDef],
  emits: [],
});
