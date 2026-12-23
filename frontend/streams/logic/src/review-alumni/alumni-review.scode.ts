import { ListAlumniReviewUcDef } from '@o-scl/domain/stream/contract';
import { People } from '@o-scl/fe-app';
import { AlumniReviewScreenDef } from '@o-scl/ui';
import { type DomainError, ok, type Result } from 'dmg-core';
import {
  type ActionSteps,
  Availability,
  type AvailabilityFns,
  type DataOf,
  type FieldChoices,
  type LoadContext,
  ScreenCode,
  type StateOf,
} from 'dmg-ui';

type Review = typeof AlumniReviewScreenDef;
type ReviewData = DataOf<Review>;
type ReviewState = StateOf<Review>;

/** Подпись выпускника без профиля: имени нет или чтение отказало. */
const NO_NAME = 'без имени';

/** Метка отмеченного варианта: канал показывает её в подписи. */
const MARK = '✅ ';

const NOTHING_MARKED = 'Отметь выпускников в списке';

/**
 * Код экрана «Пересмотр выпускников»: строки — из `listAlumniReview` в порядке
 * домена, имя — одним чтением `getUsersByIds` (отказ или нет профиля — строка
 * без имени). Выбор — состояние `selected` и локальные `toggle` и `selectAll`.
 * Действующий выбор — пересечение состояния с данными: состояние данных не
 * видит, поэтому доступность и команды считают только присутствующих. Оба UC
 * идемпотентны, перехватов нет.
 *
 * @see ./alumni-review.scode.test.ts
 */
export class AlumniReviewScreenCode extends ScreenCode<Review> {
  override readonly locals = {
    toggle: (
      state: ReviewState,
      data: ReviewData,
      input: { userId: string },
    ): ReviewState => {
      if (!data.alumni.some((row) => row.userId === input.userId)) return state;
      return {
        selected: state.selected.includes(input.userId)
          ? state.selected.filter((id) => id !== input.userId)
          : [...state.selected, input.userId],
      };
    },
    selectAll: (state: ReviewState, data: ReviewData): ReviewState => ({
      selected: [
        ...new Set([
          ...state.selected,
          ...data.alumni.map((row) => row.userId),
        ]),
      ],
    }),
  };

  override readonly actions: Partial<ActionSteps<Review>> = {
    dismiss: {
      command: ({ data, state }) => ({ userIds: this.marked(data, state) }),
      done: () => AlumniReviewScreenDef.at({}),
    },
    keep: {
      command: ({ data, state }) => ({ userIds: this.marked(data, state) }),
      done: () => AlumniReviewScreenDef.at({}),
    },
    mainMenu: { done: () => AlumniReviewScreenDef.exits.mainMenu.with() },
  };

  override readonly availability: Partial<AvailabilityFns<Review>> = {
    dismiss: ({ data, state }) => this.decision(data, state),
    keep: ({ data, state }) => this.decision(data, state),
    toggle: ({ data }) => this.listed(data),
    selectAll: ({ data }) => this.listed(data),
  };

  override async load({
    read,
  }: LoadContext<Review>): Promise<Result<ReviewData, DomainError>> {
    const list = await read(ListAlumniReviewUcDef, {});
    if (!list.ok) return list;
    const { reviewMonths, alumni } = list.value;
    if (alumni.length === 0) return ok({ reviewMonths, alumni: [] });
    const people = await People.readOrNone(
      read,
      alumni.map((row) => row.userId),
    );
    return ok({
      reviewMonths,
      alumni: alumni.map((row) => {
        const name = people.nameOf(row.userId);
        return {
          userId: row.userId,
          ...(name === undefined ? {} : { name }),
          streamTitle: row.streamTitle,
          lastStudiedAt: row.lastStudiedAt,
          nextPreference: row.nextPreference,
        };
      }),
    });
  }

  override initialState(): ReviewState {
    return { selected: [] };
  }

  override choices(
    name: string,
    data: ReviewData,
    state: ReviewState,
  ): FieldChoices {
    if (name !== 'toggle') return {};
    return {
      userId: data.alumni.map((row) => ({
        value: row.userId,
        label: `${state.selected.includes(row.userId) ? MARK : ''}${row.name ?? NO_NAME}`,
      })),
    };
  }

  /** Отмеченные, кто есть в данных, в порядке списка. */
  private marked(data: ReviewData, state: ReviewState): string[] {
    return data.alumni
      .map((row) => row.userId)
      .filter((userId) => state.selected.includes(userId));
  }

  private listed(data: ReviewData) {
    return data.alumni.length === 0
      ? Availability.hidden()
      : Availability.yes();
  }

  private decision(data: ReviewData, state: ReviewState) {
    if (data.alumni.length === 0) return Availability.hidden();
    return Availability.when(
      this.marked(data, state).length > 0,
      NOTHING_MARKED,
    );
  }
}
