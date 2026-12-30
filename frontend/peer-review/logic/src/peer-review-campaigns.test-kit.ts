import {
  CreateReviewUcDef,
  GetCampaignRecipientsUcDef,
  GetMyCampaignsUcDef,
  GetMyReviewUcDef,
  type MyCampaignCard,
  type MyRecipientsView,
  ReviewCampaignErrors,
  type StudentLeftBy,
  type StudentOutcome,
} from '@o-scl/domain/peer-review/contract';
import type { ModuleOutcome } from '@o-scl/domain/stream/contract';
import {
  GetStreamUcDef,
  StreamErrors,
  type StreamWithRights,
} from '@o-scl/domain/stream/contract';
import { streamPolisOf } from '@o-scl/domain/stream/testing';
import { GetUsersByIdsUcDef, type UserView } from '@o-scl/domain/user/contract';
import { userOf as personOf, usersFound } from '@o-scl/fe-app/testing';
import { CoreErrors, type DomainError, ErrorDef, err, ok } from 'dmg-core';
import type { RuntimeKit } from 'dmg-ui/testing/fixtures';

// Данные тестов кода экранов отзывов: мир кампаний автора и ответы пяти
// читающих UC и `createReview`. Все имена и тексты вымышленные.

/** Ментор потока, студент — субъект окна и два его одногруппника. */
export const MENTOR = '00000000-0000-4000-8000-0000000b0001';
export const SUBJECT = '00000000-0000-4000-8000-0000000b0002';
export const PEER_A = '00000000-0000-4000-8000-0000000b0003';
export const PEER_B = '00000000-0000-4000-8000-0000000b0004';
export const SUBJECT_2 = '00000000-0000-4000-8000-0000000b0005';

/** Потоки кампаний. */
export const STREAM_1 = '00000000-0000-4000-8000-0000000d0001';
export const STREAM_2 = '00000000-0000-4000-8000-0000000d0002';
export const STREAM_3 = '00000000-0000-4000-8000-0000000d0003';

/** Название потока по умолчанию (`STREAM_1`). */
export const STREAM_TITLE = 'JS Core — Поток 1';

const TITLES: Readonly<Record<string, string>> = {
  [STREAM_1]: STREAM_TITLE,
  [STREAM_2]: 'JS Core — Поток 2',
  [STREAM_3]: 'JS Core — Поток 3',
};

/** Имена людей по умолчанию. */
export const NAMES: Readonly<Record<string, string>> = {
  [MENTOR]: 'Алексей Ментор',
  [SUBJECT]: 'Иван Студентов',
  [PEER_A]: 'Пётр Одногруппников',
  [PEER_B]: 'Мария Одногруппникова',
  [SUBJECT_2]: 'Ольга Студентова',
};

/** Адреса экранов в ответах `moved`. */
export const SCREEN = {
  hub: 'openSchoolUi/peer-review/reviewHub',
  campaign: 'openSchoolUi/peer-review/reviewCampaign',
  input: 'openSchoolUi/peer-review/reviewInput',
  guide: 'openSchoolUi/peer-review/reviewGuide',
} as const;

const T0 = Date.UTC(2026, 10, 20, 10);
const REVIEW_ID = '00000000-0000-4000-8000-0000000e0001';

/** Идентификатор кампании по номеру. */
export const campaignId = (n: number): string =>
  `00000000-0000-4000-8000-0000000c${String(n).padStart(4, '0')}`;

/** Адресат окна автора. */
export type RecipientSpec = {
  readonly userId: string;
  readonly hasMyReview?: boolean;
};

/** Кампания мира: что не задано — автор-студент, ментор и два одногруппника. */
export type CampaignSpec = {
  readonly scopeId?: string;
  readonly myRole?: 'subject' | 'mentor';
  readonly subjectId?: string;
  readonly subjectOutcome?: StudentOutcome;
  /** Снимок окна «завершил»: итог модуля; нет — окно до снимка. */
  readonly moduleOutcome?: ModuleOutcome;
  /** Снимок окна «ушёл»: кто закончил учёбу; нет — окно до снимка. */
  readonly leftBy?: StudentLeftBy;
  readonly daysLeft?: number;
  readonly mentorId?: string;
  readonly recipients?: readonly RecipientSpec[];
};

/** Отказ UC на проводе. */
export const refuse = (error: DomainError) => err(ErrorDef.serialize(error));

const accessDenied = () =>
  refuse(
    CoreErrors.ACCESS_DENIED.make({ rule: 'allowAll', denyMessage: 'Нет' }),
  );

/**
 * Мир автора отзывов: кампании, адресаты, написанные тексты, имена и потоки.
 * `serve` отвечает ими за читающие UC и `createReview`; тест меняет мир между
 * чтениями (закрыл окно, убрал кампанию) — перечитывание это видит.
 */
export class ReviewWorld {
  readonly names = new Map<string, string>(Object.entries(NAMES));
  readonly streams = new Map<string, string>(Object.entries(TITLES));
  private readonly cards = new Map<string, MyCampaignCard>();
  private readonly recipients = new Map<string, MyRecipientsView>();
  private readonly texts = new Map<string, string>();
  private readonly denied = new Set<string>();
  private counter = 0;

  /** Добавляет кампанию и возвращает её идентификатор. */
  add(spec: CampaignSpec = {}): string {
    this.counter += 1;
    const id = campaignId(this.counter);
    const recipients = spec.recipients ?? [
      { userId: MENTOR },
      { userId: PEER_A },
      { userId: PEER_B },
    ];
    const myRole = spec.myRole ?? 'subject';
    const subjectOutcome = spec.subjectOutcome ?? 'completed_passed';
    const daysLeft = spec.daysLeft ?? 5;
    // Карточки закрытых окон в «моих» нет: контракт отдаёт только живые.
    if (daysLeft > 0) {
      this.cards.set(id, {
        campaignId: id,
        context: 'stream_fate',
        scopeId: spec.scopeId ?? STREAM_1,
        subjectId: spec.subjectId ?? SUBJECT,
        myRole,
        expiresAt: T0 + daysLeft * 86_400_000,
        subjectOutcome,
        ...(spec.moduleOutcome === undefined
          ? {}
          : { moduleOutcome: spec.moduleOutcome }),
        ...(spec.leftBy === undefined ? {} : { leftBy: spec.leftBy }),
        daysLeft,
        progress: {
          done: recipients.filter((item) => item.hasMyReview === true).length,
          total: recipients.length,
        },
      });
    }
    this.recipients.set(id, {
      campaignId: id,
      context: 'stream_fate',
      myRole,
      mentorId: spec.mentorId ?? MENTOR,
      subjectOutcome,
      daysLeft,
      recipients: recipients.map((item) => ({
        userId: item.userId,
        hasMyReview: item.hasMyReview === true,
      })),
    });
    return id;
  }

  /** Окно закрылось: остаток 0 у адресатов, карточка из «моих» уходит. */
  close(id: string): void {
    const view = this.recipients.get(id);
    if (view === undefined) return;
    this.cards.delete(id);
    this.recipients.set(id, { ...view, daysLeft: 0 });
  }

  /** Состав адресатов автора изменился между чтениями. */
  setRecipients(id: string, recipients: readonly RecipientSpec[]): void {
    const view = this.recipients.get(id);
    if (view === undefined) return;
    this.recipients.set(id, {
      ...view,
      recipients: recipients.map((item) => ({
        userId: item.userId,
        hasMyReview: item.hasMyReview === true,
      })),
    });
  }

  /** Живой кампании в списке «моих» нет, адресаты читаются. */
  hideCard(id: string): void {
    this.cards.delete(id);
  }

  /** Кампании нет вовсе: адресаты — `NOT_FOUND`. */
  remove(id: string): void {
    this.cards.delete(id);
    this.recipients.delete(id);
  }

  /** Чужая кампания: адресаты — `ACCESS_DENIED`. */
  deny(id: string): void {
    this.denied.add(id);
  }

  /** Написанный автором текст отзыва адресату. */
  write(id: string, recipientId: string, text: string): void {
    this.texts.set(`${id}:${recipientId}`, text);
  }

  /** Отвечает за все UC экранов отзывов. */
  serve(kit: RuntimeKit): RuntimeKit {
    kit.ucs
      .answer(GetMyCampaignsUcDef, () => ok([...this.cards.values()]))
      .answer(GetCampaignRecipientsUcDef, (call) => {
        const { campaignId: id } = call.input as { campaignId: string };
        if (this.denied.has(id)) return accessDenied();
        const view = this.recipients.get(id);
        return view === undefined
          ? refuse(ReviewCampaignErrors.NOT_FOUND.make({ campaignId: id }))
          : ok(view);
      })
      .answer(GetMyReviewUcDef, (call) => {
        const { campaignId: id, recipientId } = call.input as {
          campaignId: string;
          recipientId: string;
        };
        const text = this.texts.get(`${id}:${recipientId}`);
        return ok(
          text === undefined ? { found: false } : { found: true, text },
        );
      })
      .answer(GetStreamUcDef, (call) => {
        const { streamId } = call.input as { streamId: string };
        const title = this.streams.get(streamId);
        return title === undefined
          ? refuse(StreamErrors.NOT_FOUND.make({ streamId }))
          : ok(streamOf(streamId, title));
      })
      .answer(GetUsersByIdsUcDef, (call) => {
        const { userIds } = call.input as { userIds: string[] };
        return usersFound(
          ...userIds
            .filter((id) => this.names.has(id))
            .map((id) => userOf(id, this.names.get(id) ?? '')),
        );
      })
      .answer(CreateReviewUcDef, (call) => {
        const input = call.input as { campaignId: string; recipientId: string };
        return ok({
          reviewId: REVIEW_ID,
          campaignId: input.campaignId,
          recipientId: input.recipientId,
        });
      });
    return kit;
  }
}

/** Ответ `getStream`: завершённый поток без прав управления. */
export const streamOf = (
  streamId: string,
  title: string,
): StreamWithRights => ({
  uuid: streamId,
  polisId: streamPolisOf(streamId),
  schoolId: '00000000-0000-4000-8000-0000000f0001',
  mentorId: MENTOR,
  moduleId: '00000000-0000-4000-8000-0000000f0002',
  title,
  description: 'Поток курса',
  startDate: T0,
  status: 'completed',
  contentSnapshot: [],
  requiresEnrollmentKey: false,
  idleTermDays: 30,
  canManage: false,
  canActivate: false,
  canComplete: false,
  canReinstate: false,
  canDecideRequests: false,
  canArchive: false,
  canEditDescription: false,
  canEditEnrollment: false,
  isEnrolling: false,
  acceptsEntry: false,
  createdAt: T0,
  updatedAt: T0,
  version: 1,
});

/** Профиль из `getUsersByIds`. */
export const userOf = (uuid: string, name: string): UserView =>
  personOf({ uuid, name, createdAt: T0 });
