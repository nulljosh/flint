# Flint loop handoff (2027-01-02, afternoon)

## What the loop is

The loop works the Flint roadmap one small slice per tick. Each slice is built on the web first, then iOS and Mac, then checked by eye on a screenshot. A slice ends with tests green, a commit by exact path, a push, and CI checked.

Each tick, in order: `asc versions list --app 6785162492` (a rejection jumps the queue), `gh run list --limit 3` (a red run on main jumps the queue), `git status` (anything unexpected in the tree is somebody else's work until proven otherwise), then the next item below.

Rules that bite:

- Test it yourself. Run the whole flow on the real iPhone (iPhone Mirroring) or on the live site with a throwaway account before telling Joshua anything is ready. Never make "you try it" the next step.
- Stage by exact path. Never `git add -A` here, and never stash or revert files you did not touch. `node_modules` and `macos/Flint.xcodeproj/xcuserdata/` stay untracked.
- Nothing is sent to Apple for review, to Stripe or as a store reply without Joshua's yes. A TestFlight upload for himself is fine (he said yes on 2027-01-02).
- Web deploys are `npm run deploy`. A push deploys nothing.
- Use only flint.jaybulb.com in any link or text. Never the old names or hosts.
- Ideas stay radically simple. Every feature has to earn its place on a card that is only title, pitch and votes.
- Long commands (tests, xcodebuild, fastlane) run in the background, never a wait loop.
- Xcode builds and simulator taps go through the Xcode MCP tools, not `xcodebuild` in the shell. `xcodegen generate` drops an open device session: end it and start a new one.
- Build it allows two builds a minute per address. Two quick test calls lock the app out for a minute.

## Where things stand

- Main has PR 206 and the privacy wording after it, live on flint.jaybulb.com: Google sign-in and the new sign-in box. Checked live: password sign-in works, the Google button opens Google, a bad token is refused. Nobody has signed in with a real Google account yet.
- The web button is a frame from `atlin.jaybulb.com/google` (`public/google.html` in the atlin repo, PR 63, live). Don't remove that page.
- Deploy from a checkout on `main`. From any other state Cloudflare makes a preview and the live site stays old. `npx wrangler pages deploy dist --project-name sparkjar --branch main` is the safe form.
- Flint 4.0 is draft PR 195 on branch `v4`, with main merged in.
- The whole built-app flow passed on a simulator: sign in, Build it, add a photo, Save the PDF, Change it, Undo last change, and the app coming back after a restart. The new sign-in screen was looked at in light and dark, and its Google button opens Google and cancels cleanly.
- iPhone system prompts said "Spark". They say Flint now (`CFBundleName`). The Xcode projects, schemes, targets and code are Flint too. What is left is the bundle id, app group, signing profiles, storage keys and purchase ids. Leave those: installed apps depend on them.
- TestFlight: build 202701021333 of 4.0 (the fixed one), Internal group only (Joshua). Not sent for review.
- The throwaway account, its post and the "Flint QA" simulator are deleted.
- Testing moves to the real iPhone through iPhone Mirroring. Joshua enters the passcode once, then leaves the phone alone.
- Mac: the bottom bar is a centred glass pill (not yet in a TestFlight build). Work headless: Xcode previews render the Mac screens without taking over the desktop.
- Sign in with Apple on the web is still off. It needs a Services ID (steps in `wrangler.toml`).
- Old remote branches, do not delete: `store`, `apache-ideas`, and nine `tripwire/issue-*` branches.

## Next, in order

1. Report, block and filter, server and web first, then iPhone and Mac. Without them 4.0 is likely to be turned down.
2. The rest of "Before it goes to Apple" in `docs/roadmap.md`: app list with universal links, age rating, review notes, the Flint Ideas name and new screenshots.
3. New TestFlight build, then the real iPhone: camera in a built app, sign-in screen, widgets.
4. Mac: press Continue with Google in the running app (needs screen control; everything else can be checked headless).
5. 4.1 sign-in, then 5.0 Make it. Stop before 6.0: it takes money, and needs Joshua's yes.

## Restart prompt

```
/loop in the flint repo, on branch v4 (worktree melete-v4), read docs/LOOP-HANDOFF.md first, then work its Next list top down toward version 5.0. Check everything yourself before saying it is ready: previews and tests headless, the live site with a throwaway account, the real iPhone through iPhone Mirroring. Open flint.jaybulb.com only (never an old host name). Send nothing to Apple for review or to Stripe without Joshua's yes, and stop before 6.0.
```
