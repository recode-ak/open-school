import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { OpenSchoolAgentUi } from '../../open-school-agent-ui';

/**
 * Что такое агент школы: кто отвечает, куда уходит вопрос, сколько их в день.
 * UC не читает; назад — автокнопка «Назад» беседы (D-UI-108).
 *
 * Файл напрямую не импортируют — только через сторис или вход пакета: экран
 * ведёт к агенту, агент — в сторис, а сторис создаётся после своего экрана.
 */
export const AboutAgentScreenDef = ScreenDef.define({
  name: 'aboutAgent',
  label: 'Как работает агент',
  description:
    'Кто отвечает на вопросы, что он читает, куда уходит вопрос и сколько вопросов в день.',
  params: v.strictObject({}),
  reads: [],
  data: v.object({
    questionsPerDay: F.int('Вопросов в день гостю и студенту'),
  }),
  actions: {
    ask: {
      label: 'Спросить',
      description: 'Новый разговор с агентом.',
      to: (): readonly AnyScreenDef[] => [OpenSchoolAgentUi.screen],
    },
  },
  examples: {
    full: {
      label: 'Как работает агент',
      description: 'Текст об агенте с пределом дня.',
      params: {},
      data: { questionsPerDay: 20 },
    },
  },
});
