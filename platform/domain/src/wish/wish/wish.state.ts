import { BaseEntityFields, F } from 'dmg-core';
import * as v from 'valibot';

/** Цель-курс: желание пройти курс (вся программа, начиная со стартового модуля). */
export const WishCourseTargetVo = v.object({
  kind: v.pipe(v.literal('course'), v.description('Цель — курс')),
  courseId: F.uuid('курса'),
});

/** Цель-модуль: желание пройти конкретный модуль (следующий/тот же). */
export const WishModuleTargetVo = v.object({
  kind: v.pipe(v.literal('module'), v.description('Цель — модуль')),
  moduleId: F.uuid('модуля'),
});

/**
 * Цель желания — универсальная ссылка на объект желания.
 * Дискриминированный союз по `kind`: `course` или `module`.
 */
export const WishTargetVo = v.pipe(
  v.variant('kind', [WishCourseTargetVo, WishModuleTargetVo]),
  v.description('Цель желания'),
);

export type WishTargetVo = v.InferOutput<typeof WishTargetVo>;

/**
 * Статус желания.
 * - `expressed` — мгновенная фиксация (курс без пула анкеты);
 * - `pending` — анкета начата, желание зафиксировано в ожидании;
 * - `confirmed` — анкета завершена, желание подтверждено;
 * - `cancelled` — отменено пользователем (из expressed/confirmed);
 * - `abandoned` — анкета брошена (из pending);
 * - `fulfilled` — реализовано (трек C2).
 */
export const WishStatus = F.picklist(
  ['expressed', 'pending', 'confirmed', 'cancelled', 'abandoned', 'fulfilled'],
  'Статус желания',
);

export type WishStatus = v.InferOutput<typeof WishStatus>;

/** Entity желания — единственное место структуры состояния. */
export const WishState = v.object({
  ...BaseEntityFields,
  userId: F.uuid('пользователя'),
  target: WishTargetVo,
  status: WishStatus,
  invitedStreamIds: v.pipe(
    v.optional(v.array(F.uuid('потока, на который приглашено желание'))),
    v.description('Потоки, на которые желающий уже приглашён'),
  ),
  chosenAfterStreamId: v.pipe(
    v.optional(F.uuid('потока, после которого выбрано «что дальше»')),
    v.description(
      'Желание создано выбором «что дальше» выпускника этого потока; нет — выражено самим',
    ),
  ),
  roundId: v.pipe(
    v.optional(F.uuid('круга анкеты в polis')),
    v.description(
      'Каким кругом polis задана анкета; нет — анкеты не было или она начата до переноса в polis',
    ),
  ),
  remindedAt: v.pipe(
    v.optional(F.timestamp('напоминания через сутки')),
    v.description('Когда напомнили об анкете через сутки молчания'),
  ),
  remindedAgainAt: v.pipe(
    v.optional(F.timestamp('напоминания через неделю')),
    v.description('Когда напомнили об анкете через неделю молчания'),
  ),
});

export type WishState = v.InferOutput<typeof WishState>;
