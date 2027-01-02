# Flint

Idea feed. Web, iPhone and Mac share one version. Brand: `brand/BRAND.md`. Open work: `docs/roadmap.md`. How it fits together: `docs/ARCHITECTURE.md`. In a loop, read `docs/LOOP-HANDOFF.md` first.

## Commands

- `npm run dev`, `npm test`
- `npm run deploy` deploys the web. A push deploys nothing.
- `npx wrangler deploy --config worker/wrangler.jsonc` deploys the cron Worker.
- Apps: `xcodegen generate` in each platform folder.
- Release: `asc workflow run ship-ios VERSION:x.y` and `ship-mac`. Both submit for review.

## Traps

- Old names stay on purpose: Pages project `sparkjar`, bundle id `com.heyitsmejosh.spark`, app group `group.com.jt.spark`, the signing profile names, `spark_*` storage keys. The Xcode projects, schemes, targets and code are all Flint since 2027-01-02.
- `melete`, `thinkpond` and `hikko.jaybulb.com` forward pages to `flint.jaybulb.com` but keep serving `/api` for installed apps and GitHub OAuth. Never remove them.
- The release bump only edits the generated `.xcodeproj`. Copy version and build into `project.yml`, or the next `xcodegen generate` reverts them.
- `cd ios && fastlane snapshot` hangs after writing the files. Fallback: `ios/scripts/appstore-shots.sh <udid> <outdir> <Flint.app>`.
- The App Review demo account must be newer than 2026-12-18 19:33 UTC. Older ones have Pro free and never see the plans.
- No `apple-itunes-app` tag until the store name is Flint Ideas: Safari's banner prints the store name.
- `SPARK_DAEMON_SECRET` must match on Pages and the cron Worker.
- Built apps have a data and privacy contract (`keep`, `root`, the no-network guard). Read "Built apps" in `docs/ARCHITECTURE.md` before touching `api/ai.js`, `api/_lib/kit.js` or `web/built-app.js`.
- Restart `wrangler pages dev` after editing `api/`: it keeps serving the old code.
- AI catalog models get retired. If a writer keeps failing, check `npx wrangler ai models`.

## The loop

A loop is live on branch `v4`. The handoff is `docs/LOOP-HANDOFF.md`: read it first, then work its Next list. Nothing goes to Apple for review or to Stripe without Joshua's yes.

## Licence
Apache 2.0 since 2026-12-30, not the MIT the other repos use. Every idea is Apache 2.0 too: `IDEA_LICENSE` in `api/posts.js`, and section 3 of `tos.html`.

## Rules

- No emojis. No box shadows. Mobile first. Keep the UI minimal.
- No build step: `web/` is served as it is.
- Seed data fallback when D1 is empty or unreachable.
- Define every theme token in both `:root[data-theme]` blocks.
- The root holds no loose docs, images or web files. CI checks this.
