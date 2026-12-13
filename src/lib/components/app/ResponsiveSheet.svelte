<script lang="ts">
	import type { Snippet } from 'svelte';
	import * as Dialog from '$lib/components/ui/dialog';
	import * as Drawer from '$lib/components/ui/drawer';
	import { isPhone } from '$lib/hooks/is-phone.svelte';

	// Bottom sheet on phone, dialog on desktop (style guide §9.6)
	let {
		open = $bindable(false),
		title,
		description,
		children,
		footer
	}: {
		open?: boolean;
		title: string;
		description?: string;
		children: Snippet;
		footer?: Snippet;
	} = $props();
</script>

{#if isPhone.current}
	<Drawer.Root bind:open>
		<Drawer.Content>
			<div class="mx-auto flex w-full max-w-md flex-col overflow-y-auto">
				<Drawer.Header class="text-left">
					<Drawer.Title>{title}</Drawer.Title>
					{#if description}<Drawer.Description>{description}</Drawer.Description>{/if}
				</Drawer.Header>
				<div class="px-4">{@render children()}</div>
				{#if footer}
					<Drawer.Footer class="pb-[max(1rem,env(safe-area-inset-bottom))]">
						{@render footer()}
					</Drawer.Footer>
				{/if}
			</div>
		</Drawer.Content>
	</Drawer.Root>
{:else}
	<Dialog.Root bind:open>
		<Dialog.Content class="gap-4 p-6 sm:max-w-md">
			<Dialog.Header>
				<Dialog.Title>{title}</Dialog.Title>
				{#if description}<Dialog.Description>{description}</Dialog.Description>{/if}
			</Dialog.Header>
			{@render children()}
			{#if footer}
				<Dialog.Footer class="flex-col gap-2 sm:flex-col">{@render footer()}</Dialog.Footer>
			{/if}
		</Dialog.Content>
	</Dialog.Root>
{/if}
