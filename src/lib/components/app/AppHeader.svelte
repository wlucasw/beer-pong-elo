<script lang="ts">
	import Beer from '@lucide/svelte/icons/beer';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Sun from '@lucide/svelte/icons/sun';
	import Moon from '@lucide/svelte/icons/moon';
	import { mode, toggleMode } from 'mode-watcher';
	import { goTo, route } from '$lib/router';
	import { cn } from '$lib/utils';
	import { Button } from '$lib/components/ui/button';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import ThemeToggle from './ThemeToggle.svelte';
	import { MAIN_NAV, MORE_NAV, isNavActive } from './nav';

	function go(event: MouseEvent, href: string) {
		event.preventDefault();
		goTo(href);
	}
</script>

<!-- Top bar (style guide §9.8): full navigation on desktop, logo + « Plus » menu on phone -->
<header class="sticky top-0 z-40 border-b border-border bg-card">
	<div class="mx-auto flex h-14 max-w-5xl items-center gap-2 px-4">
		<a
			href="/"
			onclick={(e) => go(e, '/')}
			class="flex items-center gap-2 rounded-lg font-display text-xl font-bold tracking-wide uppercase"
		>
			<Beer class="size-6 text-primary" aria-hidden="true" />
			Beer Pong Tracker
		</a>

		<nav class="ml-auto hidden items-center gap-1 md:flex" aria-label="Navigation principale">
			{#each [...MAIN_NAV, ...MORE_NAV] as item (item.href)}
				{@const active = isNavActive(item, route.pathname)}
				<a
					href={item.href}
					onclick={(e) => go(e, item.href)}
					aria-current={active ? 'page' : undefined}
					class={cn(
						'flex h-11 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors duration-150',
						active
							? 'border-primary text-foreground'
							: 'border-transparent text-muted-foreground hover:text-foreground'
					)}
				>
					<item.icon class="size-5" aria-hidden="true" />
					{item.label}
				</a>
			{/each}
			<ThemeToggle />
		</nav>

		<div class="ml-auto md:hidden">
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button {...props} variant="ghost" size="icon" aria-label="Plus">
							<Ellipsis class="size-6" />
						</Button>
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="end" class="w-56">
					{#each MORE_NAV as item (item.href)}
						<DropdownMenu.Item class="h-11 text-base" onSelect={() => goTo(item.href)}>
							<item.icon class="size-5" />
							{item.label}
						</DropdownMenu.Item>
					{/each}
					<DropdownMenu.Separator />
					<DropdownMenu.Item class="h-11 text-base" onSelect={toggleMode}>
						{#if mode.current === 'dark'}
							<Sun class="size-5" /> Thème clair
						{:else}
							<Moon class="size-5" /> Thème sombre
						{/if}
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</div>
	</div>
</header>
