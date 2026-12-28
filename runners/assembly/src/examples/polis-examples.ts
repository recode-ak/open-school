import { existsSync, readFileSync } from 'node:fs';
import { DerivedPolisIds, type SchoolPolis } from '@o-scl/be-stream';
import {
  type CompaniesSource,
  company,
  type OpenPolisSource,
} from 'open-polis/connect';
import { DATA_FILES } from '../data-layout';
import type { School } from '../school';
import type { ExampleRow } from './polis-examples.types';

type CompanyExample = CompaniesSource['companies'][number];

const SCHOOL_POLIS: SchoolPolis = {
  id: '5c400100-0000-4000-8000-000000000001',
  namePrefix: 'u7-school',
};
const PEOPLE_POLIS = '5c400100-0000-4000-8000-000000000002';

/**
 * Полисы школы в памяти для мира без сервиса polis (`POLIS_URL` не задан):
 * школа, её потоки и компания «Люди» — без неё сервис людей в памяти не знал бы
 * тех, кто ни в одном полисе не состоит. Проекты, набор и
 * участие сюда не помещаются, их заносит `StreamExamples`. Файлы читаются синхронно: приложение
 * собирается в конструкторе, а источник нужен ему сразу.
 */
export class PolisExamples {
  /** Полис школы в этом мире. */
  static readonly SCHOOL = SCHOOL_POLIS;

  constructor(
    private readonly dbDir: string,
    private readonly school: Pick<School, 'mentors' | 'organizers'>,
    private readonly polis: SchoolPolis,
  ) {}

  /** `live.down` слушается и здесь: молчащий polis остаётся молчащим. */
  source(live: OpenPolisSource): CompaniesSource {
    const companies = this.companies();
    return {
      app: 'open-school',
      companies,
      get down() {
        return 'down' in live && live.down === true;
      },
    };
  }

  private companies(): readonly CompanyExample[] {
    const users = this.rows(DATA_FILES.user);
    const streams = this.rows(DATA_FILES.stream);
    const names = new Map(users.map((it) => [it.uuid, it.name]));
    // Без имени человек для сервиса людей — незнакомый
    const person = (personId: string) => ({
      personId,
      name: names.get(personId) ?? 'Без имени',
    });
    const staff = PolisExamples.distinct([
      ...this.school.mentors,
      ...this.school.organizers,
      ...streams.map((it) => it.mentorId),
    ]);
    const people = PolisExamples.distinct([
      ...users.map((it) => it.uuid),
      ...this.rows(DATA_FILES.student).map((it) => it.userId),
      ...staff,
    ]);
    const [leader, ...others] = staff;
    const [first, ...rest] = people;
    if (leader === undefined || first === undefined) return [];
    return [
      company({
        polisId: this.polis.id,
        name: 'U7 School',
        ownerApp: 'open-school',
        leader: person(leader),
        members: others.map((id) => ({
          ...person(id),
          voice: true,
          organizer: true,
        })),
      }),
      company({
        polisId: PEOPLE_POLIS,
        name: 'Люди',
        leader: person(first),
        members: rest.map((id) => ({ ...person(id), voice: false })),
      }),
      ...streams.flatMap(({ uuid, mentorId, number, title }) =>
        mentorId === undefined
          ? []
          : [
              company({
                polisId: new DerivedPolisIds(this.polis.id, uuid).polisId,
                name: `${this.polis.namePrefix}/${title} - ${number ?? uuid}`,
                kind: 'project',
                parentId: this.polis.id,
                ownerApp: 'open-school',
                leader: person(mentorId),
              }),
            ],
      ),
    ];
  }

  private rows(file: string): readonly ExampleRow[] {
    const path = `${this.dbDir}/${file}`;
    return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : [];
  }

  private static distinct(ids: readonly (string | undefined)[]): string[] {
    return [...new Set(ids.filter((id) => id !== undefined))];
  }
}
