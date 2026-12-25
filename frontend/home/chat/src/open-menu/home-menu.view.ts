import { HomeMenuScreenDef } from '@o-scl/ui';
import { ScreenPresenter, TextBuilder } from 'dmg-ui/chat-ui';

const GREETING = 'Здесь — школа, курсы и учёба. Выбери раздел.';

/** Просьба вписать имя: имя временное, дверь «👤 Профиль» — в меню. */
const NAME_MISSING = 'Имя не указано — открой «👤 Профиль» и впиши своё.';

/**
 * Подпись кнопки справки беседы — подпись продукта: нажатие — как `/help`,
 * Def о кнопке не знает (D-UI-196).
 */
const HELP = '❓ Помощь';

/**
 * «Главное меню» в беседе: приветствие (с именем или без), строка «что
 * здесь», при временном имени — просьба вписать его.
 * Двери — кнопками под сообщением: подписей и подсказок в блоке нет. Число
 * задач — в подписи кнопки: «📋 Мои задачи (N)». Последняя кнопка «❓ Помощь»
 * — справка беседы пакета, как `/help`.
 */
export const HomeMenuView = ScreenPresenter.of(HomeMenuScreenDef, {
  render: ({ data }, kit) => {
    if (data === undefined) return kit.message(HomeMenuScreenDef.label);
    const text = new TextBuilder()
      .bold(data.name === '' ? '👋 Привет!' : `👋 Привет, ${data.name}!`)
      .paragraph()
      .text(GREETING);
    if (data.nameMissing) text.paragraph().text(NAME_MISSING);
    const options = kit.options.map((option) =>
      option.kind === 'action' &&
      option.name === 'tasks' &&
      data.tasksCount !== undefined
        ? { ...option, label: `${option.label} (${data.tasksCount})` }
        : option,
    );
    return kit.message(text.build(), [
      ...options,
      { kind: 'help', label: HELP },
    ]);
  },
});
