# Cleaning shift planner – demo

A browser-only proof of concept that plans 3-week shift schedules for a house-cleaning team.

## Run locally

Requires Node.js 22.12+.

```bash
npm install
npm run dev
```

## Scripts

| Script              | Purpose                          |
| ------------------- | -------------------------------- |
| `npm run dev`       | Start the dev server             |
| `npm run build`     | Build the static site to `dist/` |
| `npm run typecheck` | Svelte + TypeScript type check   |
| `npm run lint`      | ESLint + Prettier check          |
| `npm run format`    | Format all files with Prettier   |
| `npm test`          | Run unit tests (Vitest)          |
| `npm run deploy`    | Build and deploy to Cloudflare   |
