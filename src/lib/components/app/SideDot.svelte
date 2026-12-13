<script lang="ts">
	import { cn } from '$lib/utils';
	import { SIDE_CLASSES, type Side } from '$lib/sides';

	let { side, class: className = '' }: { side: Side; class?: string } = $props();
</script>

<span
	class={cn('inline-block size-2.5 shrink-0 rounded-full', SIDE_CLASSES[side].fill, className)}
	aria-hidden="true"
></span>
