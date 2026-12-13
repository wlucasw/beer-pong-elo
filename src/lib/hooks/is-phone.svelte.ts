import { MediaQuery } from 'svelte/reactivity';

/** True below 768px: bottom sheets, bottom tab bar (style guide §9.6, §9.8). */
export const isPhone = new MediaQuery('max-width: 767px', false);
