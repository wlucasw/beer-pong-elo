import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [tailwindcss(), sveltekit()],
	test: {
		// Unit tests of pure functions only (no database)
		include: ['src/**/*.test.ts'],
		environment: 'node'
	}
});
