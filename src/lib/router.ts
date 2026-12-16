import { createRouter } from 'sv-router';

import HomePage from './pages/HomePage.svelte';
import MatchSetupPage from './pages/MatchSetupPage.svelte';
import MatchRecordPage from './pages/MatchRecordPage.svelte';
import MatchRecapPage from './pages/MatchRecapPage.svelte';
import SeriesPage from './pages/SeriesPage.svelte';

// Match and series screens load eagerly (used mid-game); stats pages, with the chart library, load on demand
export const routes = {
	'/': HomePage,
	'/players': () => import('./pages/PlayersPage.svelte'),
	'/player/:id': () => import('./pages/PlayerPage.svelte'),
	'/history': () => import('./pages/HistoryPage.svelte'),
	'/hall-of-fame': () => import('./pages/HallOfFamePage.svelte'),
	'/whitelist': () => import('./pages/WhitelistPage.svelte'),
	'/match/setup': MatchSetupPage,
	'/match/:id/record': MatchRecordPage,
	'/match/:id/recap': MatchRecapPage,
	'/series/:id': SeriesPage
};

export const { p, navigate, isActive, preload, route } = createRouter(routes);

/** Navigate to a path built at runtime (e.g. `/match/12/recap`), which the typed `navigate` rejects. */
export function goTo(path: string) {
	return (navigate as unknown as (path: string) => ReturnType<typeof navigate>)(path);
}
