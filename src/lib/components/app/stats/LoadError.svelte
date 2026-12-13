<script lang="ts">
	import * as Card from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';

	// Failed request: say what happened and offer a retry (style guide §9.7)
	let { what, onRetry }: { what: string; onRetry: () => void } = $props();
</script>

<Card.Root>
	<Card.Content class="flex flex-col items-start gap-3">
		<p>Impossible de charger {what}. Vérifie ta connexion et réessaie.</p>
		<Button variant="secondary" onclick={onRetry}>Réessayer</Button>
	</Card.Content>
</Card.Root>
