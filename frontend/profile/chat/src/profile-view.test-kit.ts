import { mock } from 'bun:test';
import {
  PlainText,
  TextBuilder,
  type ViewKit,
  type ViewMessage,
  type ViewOption,
} from 'dmg-ui/chat-ui';
import { MemoryMessenger } from 'dmg-ui/chat-ui/testing';

// Прогон вида профиля без канала: набор показа подставной, зона места —
// Уральск (UTC+5), пределы канала — подставного мессенджера.

/** Вид, у которого есть `render`: любой `ScreenPresenter` модуля. */
type Rendering = { readonly render: (input: never, kit: never) => unknown };

/** Кнопка-действие с именем: как её отдаёт набор вариантов экрана. */
export const action = (name: string): ViewOption => ({
  kind: 'action',
  name,
  label: name,
});

/** Сообщение вида по данным; `options` — варианты экрана, которые вид получает в `kit.options`. */
export const messageOf = (
  view: Rendering,
  data: unknown,
  options: readonly ViewOption[] = [],
): ViewMessage => {
  const message = mock<ViewKit['message']>((text, shown = []) => ({
    kind: 'text',
    text: typeof text === 'string' ? TextBuilder.of(text) : text,
    options: shown,
  }));
  return view.render(
    { data, actions: [], context: { timeZone: 'Asia/Oral' } } as never,
    {
      ...{ message, options },
      capabilities: MemoryMessenger.editing().capabilities,
    } as never,
  ) as ViewMessage;
};

/** Непустые строки текста вида: места пустых строк решает вид. */
export const linesOf = (
  view: Rendering,
  data: unknown,
  options: readonly ViewOption[] = [],
): string[] =>
  PlainText.of(messageOf(view, data, options).text)
    .split('\n')
    .filter((line) => line.trim() !== '');
