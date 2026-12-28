import type { ScriptIo } from './script-io.types';

/** Ввод-вывод в память; ответы на вопросы — по порядку. */
export function memoryIo(answers: string[] = []) {
  const out: string[] = [];
  const err: string[] = [];
  const asked: string[] = [];
  const io: ScriptIo = {
    log: (line) => out.push(line),
    error: (line) => err.push(line),
    prompt: (question) => {
      asked.push(question);
      return answers.shift() ?? null;
    },
  };
  return { io, out, err, asked };
}
