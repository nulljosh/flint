# Flint

Idea feed. Web, iPhone and Mac share one version. Brand: `brand/BRAND.md`. Open work: `docs/roadmap.md`. How it fits together: `docs/ARCHITECTURE.md`. In a loop, read `docs/LOOP-HANDOFF.md` first.

## Commands

- `npm run dev`, `npm test`
- `npm run deploy` deploys the web. A push deploys nothing.
- `npx wrangler deploy --config worker/wrangler.jsonc` deploys the cron Worker.
- Apps: `xcodegen generate` in each platform folder.
- Release: `asc workflow run ship-ios VERSION:x.y` and `ship-mac`. Both submit for review.

## Traps

- Old names stay on purpose: Pages project `sparkjar`, bundle id `com.heyitsmejosh.spark`, Xcode targets `Spark` and `SparkMac`, `spark_*` localStorage keys.
- `melete`, `thinkpond` and `hikko.jaybulb.com` forward pages to `flint.jaybulb.com` but keep serving `/api` for installed apps and GitHub OAuth. Never remove them.
- The release bump only edits the generated `.xcodeproj`. Copy version and build into `project.yml`, or the next `xcodegen generate` reverts them.
- `cd ios && fastlane snapshot` hangs after writing the files. Fallback: `ios/scripts/appstore-shots.sh <udid> <outdir> <Spark.app>`.
- The App Review demo account must be newer than 2026-12-18 19:33 UTC. Older ones have Pro free and never see the plans.
- No `apple-itunes-app` tag until the store name is Flint Ideas: Safari's banner prints the store name.
- `SPARK_DAEMON_SECRET` must match on Pages and the cron Worker.
- AI catalog models get retired. If a writer keeps failing, check `npx wrangler ai models`.

## Rules

- No emojis. No box shadows. Mobile first. Keep the UI minimal.
- No build step: `web/` is served as it is.
- Seed data fallback when D1 is empty or unreachable.
- Define every theme token in both `:root[data-theme]` blocks.
- The root holds no loose docs, images or web files. CI checks this.
