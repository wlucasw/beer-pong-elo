<script lang="ts">
	import { goTo, route } from '$lib/router';
	import { cn } from '$lib/utils';
	import { MAIN_NAV, isNavActive } from './nav';
</script>

<!-- Phone bottom tab bar (style guide §9.8): 64px + safe area, 4 items, active = amber -->
<nav
	class="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
	aria-label="Navigation principale"
>
	<ul class="grid h-16 grid-cols-4">
		{#each MAIN_NAV as item (item.href)}
			{@const active = isNavActive(item, route.pathname)}
			<li>
				<a
					href={item.href}
					onclick={(e) => {
						e.preventDefault();
						goTo(item.href);
					}}
					aria-current={active ? 'page' : undefined}
					class={cn(
						'flex h-full flex-col items-center justify-center gap-1 text-xs font-medium transition-colors duration-150',
						active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
					)}
				>
					<item.icon class="size-6" aria-hidden="true" />
					{item.label}
				</a>
			</li>
		{/each}
	</ul>
</nav>
