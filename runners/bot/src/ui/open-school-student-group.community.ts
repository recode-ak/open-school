import {
  AcceptGroupJoinUcDef,
  AcceptGroupLeaveUcDef,
  AcceptOutsiderLeaveUcDef,
  GroupParticipantEvents,
  ListGroupExclusionsUcDef,
  ListJoinApprovalsUcDef,
  ListJoinDeclinesUcDef,
  ListOutsiderExclusionsUcDef,
  ListStreamGroupExclusionsUcDef,
  RequestGroupJoinUcDef,
  StreamEvents,
  StudentEvents,
} from '@o-scl/domain/stream/contract';
import type { ChatCommunitySpec } from 'dmg-ui/chat-ui';

/**
 * Манифест сообщества «группа студентов школы» — единственный у приложения:
 * сообщество школы без манифеста, бот в его группе ничего не делает. Объект
 * один — для `Communities` и графа (D-UI-60). Человека без аккаунта до сигнала
 * отсекает `StudentGroupGuard` (заявку и прямое вступление), поэтому `strangers`
 * у сигналов нет; зарегистрированного — пропускает.
 *
 * @see student-group-guard.ts
 */
export const OPEN_SCHOOL_STUDENT_GROUP_COMMUNITY: ChatCommunitySpec = {
  signals: [
    {
      name: 'studentJoined',
      label: 'Участник вступил в группу студентов',
      description:
        'Вступление в группу студентов: с основанием — тишина, без основания и без решения организатора — уведомление организаторам об участнике без основания.',
      signal: 'joined',
      uc: AcceptGroupJoinUcDef,
      input: { userId: 'person' },
    },
    {
      name: 'studentJoinRequested',
      label: 'Заявка на вступление в группу студентов',
      description:
        'Заявка в группу студентов: с основанием бот одобряет её сам, без основания — организаторам уходит заявка на решение.',
      signal: 'requested',
      uc: RequestGroupJoinUcDef,
      input: { userId: 'person' },
    },
    {
      name: 'studentLeft',
      label: 'Участник вышел из группы студентов',
      description:
        'Уход из группы студентов: у живой записи студента публикуется событие для ментора его потока.',
      signal: 'left',
      uc: AcceptGroupLeaveUcDef,
      input: { userId: 'person' },
    },
    {
      name: 'studentOutsiderLeft',
      label: 'Участник без основания вышел из группы студентов',
      description:
        'Уход из группы студентов: вышедшего убирают из списка «Участников без основания», задача о нём уходит из «Моих задач» организаторов.',
      signal: 'left',
      uc: AcceptOutsiderLeaveUcDef,
      input: { userId: 'person' },
    },
  ],
  reactions: [
    {
      name: 'studentExclusion',
      label: 'Исключить ушедшего из группы студентов',
      description:
        'Студент ушёл с потока любым путём — его исключают из группы студентов школы, только если оснований остаться у него нет.',
      event: StudentEvents.abandoned,
      uc: ListGroupExclusionsUcDef,
      input: { studentId: 'studentId' },
      operation: 'exclude',
      targets: { community: 'community', person: 'person' },
    },
    {
      name: 'studentPreferenceExclusion',
      label: 'Пересчитать группу после смены выбора «что дальше»',
      description:
        'Выбор выпускника изменился — основания членства пересчитываются, и если их больше нет, его исключают из группы студентов школы.',
      event: StudentEvents.nextPreferenceChosen,
      uc: ListGroupExclusionsUcDef,
      input: { studentId: 'studentId' },
      operation: 'exclude',
      targets: { community: 'community', person: 'person' },
    },
    {
      name: 'groupJoinApproval',
      label: 'Одобрить заявку в группу студентов',
      description:
        'Заявка одобрена по основанию или организатором — бот одобряет заявку в Telegram. Сбой Telegram — недоставка, команда домена остаётся выполненной.',
      event: GroupParticipantEvents.joinApproved,
      uc: ListJoinApprovalsUcDef,
      input: { participantId: 'participantId' },
      operation: 'approve',
      targets: { community: 'community', person: 'person' },
    },
    {
      name: 'groupJoinDecline',
      label: 'Отклонить заявку в группу студентов',
      description:
        'Организатор отклонил заявку — бот отклоняет её в Telegram; причину и слово организатора человеку пишет уведомление `groupJoinDeclined`, не эта реакция. Сбой Telegram — недоставка, команда домена остаётся выполненной.',
      event: GroupParticipantEvents.joinDeclined,
      uc: ListJoinDeclinesUcDef,
      input: { participantId: 'participantId' },
      operation: 'decline',
      targets: { community: 'community', person: 'person' },
    },
    {
      name: 'outsiderExclusion',
      label: 'Исключить участника без основания из группы студентов',
      description:
        'Организатор исключил участника без основания — бот исключает его из группы студентов; причину и путь назад человеку пишет уведомление `groupOutsiderExcluded`, не эта реакция. Сбой Telegram — недоставка, команда домена остаётся выполненной.',
      event: GroupParticipantEvents.outsiderExcluded,
      uc: ListOutsiderExclusionsUcDef,
      input: { participantId: 'participantId' },
      operation: 'exclude',
      targets: { community: 'community', person: 'person' },
    },
    {
      name: 'topicRemovalExclusion',
      label: 'Исключить выпускников после удаления темы потока',
      description:
        'Тема завершённого потока удалена — выпускников потока, у которых не осталось оснований, исключают из группы студентов. Сбой Telegram — недоставка, команда домена остаётся выполненной.',
      event: StreamEvents.topicRemoved,
      uc: ListStreamGroupExclusionsUcDef,
      input: { streamId: 'streamId' },
      operation: 'exclude',
      targets: { community: 'community', person: 'person' },
    },
    {
      name: 'alumniRemovalExclusion',
      label: 'Исключить выпускника после «Убрать»',
      description:
        'Организатор убрал выпускника при пересмотре — если у человека не осталось оснований, его исключают из группы студентов. У человека с двумя записями-выпускниками событие на каждую, а цель исключения даёт одна — убранная последней (П-7); сообщение о выводе пишет уведомление `alumniGroupExcluded`, не эта реакция. Сбой Telegram — недоставка, команда домена остаётся выполненной.',
      event: StudentEvents.alumniRemoved,
      uc: ListGroupExclusionsUcDef,
      input: { studentId: 'studentId' },
      operation: 'exclude',
      targets: { community: 'community', person: 'person' },
    },
  ],
};
