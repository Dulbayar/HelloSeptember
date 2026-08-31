import adapter from '@sveltejs/adapter-vercel';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			// Deployed to Vercel. The app is not prerenderable — `/` has a form
			// action and `/api/employees` hits Supabase — so every route runs as a
			// Node serverless function. `runtime` must match the Node.js version
			// set in the Vercel project settings.
			// See https://svelte.dev/docs/kit/adapter-vercel for per-route config.
			adapter: adapter({
				runtime: 'nodejs22.x'
			})
		})
	]
});
