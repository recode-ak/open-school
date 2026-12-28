/** Сколько места на экране: от этого зависит, где стоит подробное. */
import { MediaQuery } from 'svelte/reactivity';

/** Компьютер: слева — места и потоки. */
export const desk = new MediaQuery('width >= 64rem');
/** Хватает и на третью колонку. */
export const wide = new MediaQuery('width >= 80rem');
/** Человек просил меньше движения. */
export const calm = new MediaQuery('prefers-reduced-motion: reduce');
