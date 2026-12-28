/** Настройки users: кто рассказывает о человеке. Новое приложение — ещё одна строка. */
import CodeXml from '@lucide/svelte/icons/code-xml';
import GraduationCap from '@lucide/svelte/icons/graduation-cap';
import Landmark from '@lucide/svelte/icons/landmark';
import type { AppId } from './place.types.ts';

export type AppInfo = {
  readonly id: AppId;
  readonly name: string;
  readonly icon: typeof CodeXml;
  /** Что стоит вместо карточки, когда приложение молчит. */
  readonly silent: string;
};

export const apps: readonly AppInfo[] = [
  {
    id: 'school',
    name: 'Школа',
    icon: GraduationCap,
    silent: 'Школа сейчас недоступна',
  },
  { id: 'polis', name: 'polis', icon: Landmark, silent: 'polis сейчас недоступен' },
  { id: 'dev', name: 'dev', icon: CodeXml, silent: 'dev сейчас недоступен' },
];
