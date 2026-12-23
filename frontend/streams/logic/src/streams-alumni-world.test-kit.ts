import {
  DismissAlumniUcDef,
  KeepAlumniUcDef,
  ListAlumniReviewUcDef,
} from '@o-scl/domain/stream/contract';
import { GetUsersByIdsUcDef, type UserView } from '@o-scl/domain/user/contract';
import { userOf } from '@o-scl/fe-app/testing';
import { ok } from 'dmg-core';
import type { RuntimeKit } from 'dmg-ui/testing/fixtures';
import { StreamsWorld } from './streams-world.test-kit';

// Мир потоков для экрана «Пересмотр выпускников»: ответы
// `listAlumniReview`, `dismissAlumni`, `keepAlumni` и профили людей. Мир ведёт
// состояние по минимуму домена — решённый человек (убран или оставлен) уходит
// из списка, повтор решения тишина (`unchanged` без ошибки); кому пора и
// право решает домен, тест мира их не пересчитывает. Порядок строк — как отдал
// домен (давние первыми), экран его не меняет. Имена вымышленные.

/** Выпускники мира: человек, поток выпуска, момент выпуска и выбор «что дальше». */
export type AlumniSeed = {
  readonly userId: string;
  readonly streamTitle: string;
  readonly lastStudiedAt: number;
  readonly nextPreference: 'wants_next' | 'wants_repeat' | 'undecided';
};

export const ALUMNI_ONE: AlumniSeed = {
  userId: '00000000-0000-4000-8000-0000000a0011',
  streamTitle: 'Fullstack JavaScript — осень',
  lastStudiedAt: Date.UTC(2026, 5, 2, 9, 35),
  nextPreference: 'wants_next',
};
export const ALUMNI_TWO: AlumniSeed = {
  userId: '00000000-0000-4000-8000-0000000a0012',
  streamTitle: 'Fullstack JavaScript — весна',
  lastStudiedAt: Date.UTC(2026, 2, 15, 9, 35),
  nextPreference: 'wants_repeat',
};
export const ALUMNI_THREE: AlumniSeed = {
  userId: '00000000-0000-4000-8000-0000000a0013',
  streamTitle: 'Fullstack JavaScript — зима',
  lastStudiedAt: Date.UTC(2026, 0, 20, 9, 35),
  nextPreference: 'undecided',
};
export const ALUMNI_ONE_NAME = 'Аскар Жумабаев';
export const ALUMNI_TWO_NAME = 'Иван Петров';
export const ALUMNI_THREE_NAME = 'Айгерим Нурлан';

/** Человек, которого в списке нет (решил другой организатор). */
export const ALUMNI_GONE = '00000000-0000-4000-8000-0000000a00ff';

/** Срок пересмотра школы мира, месяцев. */
export const REVIEW_MONTHS = 6;

const T0 = Date.UTC(2026, 7, 26, 10);

const profileOf = (userId: string, name: string): UserView =>
  userOf({ uuid: userId, name, createdAt: T0 });

export class AlumniWorld extends StreamsWorld {
  /** Строки списка в порядке ответа. */
  alumni: readonly AlumniSeed[] = [];
  /** Люди с профилем: имя по id; прочие — без профиля. */
  private readonly people = new Map<string, string>();

  /** Строки списка: в том порядке, в каком их отдаёт домен. */
  withAlumni(...rows: readonly AlumniSeed[]): this {
    this.alumni = rows;
    return this;
  }

  /** Профиль человека; без него `getUsersByIds` его не находит. */
  withPerson(userId: string, name: string): this {
    this.people.set(userId, name);
    return this;
  }

  /** Другой организатор уже решил этих людей: из списка они ушли, открытый экран не знает. */
  decideElsewhere(...userIds: readonly string[]): this {
    this.alumni = this.alumni.filter((row) => !userIds.includes(row.userId));
    return this;
  }

  override kit(): RuntimeKit {
    const kit = super.kit();
    kit.ucs.answer(GetUsersByIdsUcDef, (call) => {
      const ids = (call.input as { userIds: readonly string[] }).userIds;
      return this.found(
        ids.flatMap((id) => {
          const name = this.people.get(id);
          return name === undefined ? [] : [profileOf(id, name)];
        }),
      );
    });
    kit.ucs.answer(ListAlumniReviewUcDef, () =>
      ok({
        reviewMonths: REVIEW_MONTHS,
        alumni: this.alumni.map((row) => ({ ...row })),
      }),
    );
    for (const uc of [DismissAlumniUcDef, KeepAlumniUcDef]) {
      kit.ucs.answer(uc, (call) => {
        const ids = (call.input as { userIds: readonly string[] }).userIds;
        this.decideElsewhere(...ids);
        return ok({});
      });
    }
    return kit;
  }
}
