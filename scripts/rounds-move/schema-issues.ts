import * as v from 'valibot';

/**
 * Замечания схемы как имена полей: в самих замечаниях видно значение, а в нём —
 * слова людей. В терминал и в отчёт идут только имена.
 */
export class SchemaIssues {
  /** Без повторов; замечаний нет — пусто. */
  readonly paths: readonly string[];

  constructor(issues: readonly v.BaseIssue<unknown>[] | undefined = []) {
    const paths = issues.map((issue) => v.getDotPath(issue) ?? 'вся запись');
    this.paths = [...new Set(paths)];
  }
}
