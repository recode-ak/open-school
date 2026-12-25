import { F } from 'dmg-core';
import { type AnyScreenDef, ScreenDef } from 'dmg-ui';
import * as v from 'valibot';
import { OpenSchoolAgentUi } from '../../open-school-agent-ui';

/**
 * Что такое агент школы: кто отвечает, куда уходит вопрос, сколько их в день.
 * UC не читает. Пришёл командой из «Помощи» — кнопки «Назад» беседы нет,
 * поэтому выход в главное меню свой.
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
    mainMenu: {
      label: '↩️ Главное меню',
      description: 'Возврат в главное меню.',
    },
  },
  exits: {
    mainMenu: {
      label: 'В главное меню',
      description: 'Открываю главное меню.',
      note: false,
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
