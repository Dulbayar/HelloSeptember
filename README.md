# sv

Everything you need to build a Svelte project, powered by [`sv`](https://github.com/sveltejs/cli).

## Creating a project

If you're seeing this, you've probably already done this step. Congrats!

```sh
# create a new project
npx sv create my-app
```

To recreate this project with the same configuration:

```sh
# recreate this project
pnpm dlx sv@0.17.0 create --template minimal --types ts --install pnpm HelloSeptember
```

## Developing

Once you've created a project and installed dependencies with `npm install` (or `pnpm install` or `yarn`), start a development server:

```sh
npm run dev

# or start the server and open the app in a new browser tab
npm run dev -- --open
```

## Building

To create a production version of your app:

```sh
npm run build
```

You can preview the production build with `npm run preview`.

## Deploying to Vercel

This project uses [`@sveltejs/adapter-vercel`](https://svelte.dev/docs/kit/adapter-vercel),
configured in `vite.config.ts`. Vercel detects SvelteKit and pnpm from the repo,
so no `vercel.json` is needed — `pnpm build` writes the Build Output API
directory (`.vercel/output`) that Vercel serves directly.

### One-time project setup

1. Import the repository at [vercel.com/new](https://vercel.com/new). Leave the
   framework preset on **SvelteKit** and the build/install commands on their
   defaults.
2. Under **Settings → General → Node.js Version**, select **22.x**. This has to
   match the `runtime` passed to the adapter in `vite.config.ts`; change both
   together if you move to another version.
3. Under **Settings → Environment Variables**, add the variables from
   `.env.example` for every environment you deploy (Production, Preview, and
   Development if you use `vercel dev`):

   | Variable | Notes |
   | --- | --- |
   | `PUBLIC_SUPABASE_URL` | Supabase project URL. |
   | `PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Anon/publishable key, safe to expose. |
   | `SUPABASE_SECRET_KEY` | Service-role key. Server-only — never expose it. |
   | `SUPABASE_DB_URL` | Direct Postgres connection string. |

   These are read through `$env/static/*`, which resolves at **build** time, so
   a deploy fails during the build if any of them is missing — they cannot be
   added after the fact without redeploying.

Every route runs as a Node serverless function: `/` has a form action and
`/api/employees` queries Supabase, so nothing here is prerendered.

### Deploying from the CLI

```sh
pnpm dlx vercel        # preview deployment
pnpm dlx vercel --prod # production deployment
```

To reproduce the deployed build locally, run `pnpm build` with the same
environment variables set; the output lands in `.vercel/output` (gitignored).
