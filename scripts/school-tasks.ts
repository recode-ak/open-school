import {
  ListAppTasksUcDef,
  ProjectsModuleDef,
  SCHOOL_APP,
} from '@o-scl/domain/projects/contract';
import { PolisLink } from './polis-link';

/** Открытые дела школы в polis: вид → ключи дел. */
type Tasks = ReadonlyMap<string, readonly string[]>;

/** Открытые дела школы в polis на миг чтения: сколько каких и чем стали. */
export class SchoolTasks {
  /** Дело перенесённой анкеты: новая версия его не закрывает и не задваивает. */
  static readonly MOVED = 'questionnaire.complete';

  private constructor(private readonly tasks: Tasks) {}

  /** `script` — кто спрашивает. */
  static async read(polisUrl: string, script: string): Promise<SchoolTasks> {
    const { call } = new PolisLink(polisUrl, ProjectsModuleDef, script);
    const res = await call(ListAppTasksUcDef, { app: SCHOOL_APP });
    if (!res.ok) throw new Error(`polis, listAppTasks: ${res.error.code}`);
    const tasks = new Map<string, string[]>();
    for (const { taskId, app } of res.value) {
      const kind = app?.kind ?? 'без вида';
      tasks.set(kind, [...(tasks.get(kind) ?? []), taskId].sort());
    }
    return new SchoolTasks(tasks);
  }

  count(kind: string): number {
    return this.tasks.get(kind)?.length ?? 0;
  }

  isSame(after: SchoolTasks, kind: string): boolean {
    return Bun.deepEquals(this.tasks.get(kind), after.tasks.get(kind));
  }

  /** Виды, где дела стали другими: «вид: было → стало». */
  changes(after: SchoolTasks): readonly string[] {
    return [...new Set([...this.tasks.keys(), ...after.tasks.keys()])]
      .filter((kind) => !this.isSame(after, kind))
      .map((kind) => `${kind}: ${this.count(kind)} → ${after.count(kind)}`);
  }
}
