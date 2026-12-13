import Play from '@lucide/svelte/icons/play';
import Trophy from '@lucide/svelte/icons/trophy';
import History from '@lucide/svelte/icons/history';
import Award from '@lucide/svelte/icons/award';
import ListChecks from '@lucide/svelte/icons/list-checks';

export type NavItem = {
	href: string;
	label: string;
	icon: typeof Play;
	/** Other path prefixes that make this item active. */
	matches?: string[];
};

/** Main entries: bottom tab bar on phone, top bar on desktop (style guide §9.8). */
export const MAIN_NAV: NavItem[] = [
	{ href: '/match/setup', label: 'Jouer', icon: Play, matches: ['/match/'] },
	{ href: '/players', label: 'Classement', icon: Trophy, matches: ['/player/'] },
	{ href: '/history', label: 'Historique', icon: History },
	{ href: '/hall-of-fame', label: 'Hall of Fame', icon: Award }
];

/** Secondary entries: « Plus » menu on phone, top bar on desktop. */
export const MORE_NAV: NavItem[] = [
	{ href: '/whitelist', label: 'Liste de soirée', icon: ListChecks }
];

export function isNavActive(item: NavItem, pathname: string): boolean {
	if (pathname === item.href) return true;
	return (item.matches ?? []).some((prefix) => pathname.startsWith(prefix));
}
