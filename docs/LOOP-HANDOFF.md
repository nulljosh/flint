# Flint loop handoff (2026-12-28, evening)

## What the loop is

The loop works the Flint roadmap one small slice per tick. Each slice is built on the web first, then iOS and Mac, then checked by eye on a screenshot. A slice ends with tests green, a commit by exact path, a push, and CI checked.

Each tick, in order: `asc versions list --app 6785162492` (a rejection jumps the queue), `gh run list --limit 3` (a red run on main jumps the queue), `git status` (anything unexpected in the tree is somebody else's work until proven otherwise), then the next item below.

Rules that bite:

- Stage by exact path. Never `git add -A` here, and never stash or revert files you did not touch. `node_modules` and `macos/SparkMac.xcodeproj/xcuserdata/` stay untracked.
- Nothing is sent to Apple, Stripe or a store reply without Joshua's yes. Apple replies are drafts.
- Web deploys are `npm run deploy`. A push deploys nothing.
- Use only flint.jaybulb.com in any link or text. Never the old names or hosts.
- Ideas stay radically simple. Every feature has to earn its place on a card that is only title, pitch and votes.
- Long commands (tests, xcodebuild, fastlane) run in the background, never a wait loop.

## Where things stand

- Repo: branch swarm, pushed to main. Home is flint.jaybulb.com, live publicly. Old hosts forward pages there and keep serving /api for installed apps.
- Web: New and Top lists for ideas. Build it turns an idea into a small working web app in about 15 seconds, and every built app is saved with a share link. Browsing needs no account; voting, posting and building do. Landing has the headline and a smaller live demo in the hero, Log in and Sign up top right, and a footer that ripples when touched.
- Brand (2026-12-30): pine green with gold buttons, values in `brand/tokens.css`. The orange, navy and a colour per card went because Joshua disliked them. Black with yellow read as a hazard sign, so dark mode stays clearly green.
- Trailer: `film/trailer.mp4` on the landing page, cut by `launch/film/` (see its README). `node launch/film/film.mjs --gallery` retakes og.png and launch/gallery.
- Mac: bottom bar (Feed, Create, Profile). Create and Brainstorm are one simple column, and builder notes fold away. Graded A from Xcode renders only.
- Verified: web tests 121 passed, 6 skipped; Mac and iPhone apps build; footer and share page checked in a real browser on the live site.
- Not done: Build it has not been tested signed in on the live site. The new iPhone and Mac versions are not submitted to Apple. About 108 older wordy AI ideas in the feed are not rewritten. The built "Project Folder Pack" app says its download is ready, but the preview cannot download files. flint.jaybulb.com had not loaded on this Mac yet because of a cached DNS miss.
- Issues: mirrored from roadmap.md on 2026-12-28 (8 opened).

## Next, in order

1. Test Build it signed in on flint.jaybulb.com, start to finish, and fix what breaks.
2. Fix the Project Folder Pack download so the preview can save the file.
3. Check that flint.jaybulb.com resolves on this Mac. If it does not, flush the DNS cache and recheck.
4. Rewrite the ~108 older wordy AI ideas in the feed, a few per tick.
5. Grade the Mac app again from fresh Xcode renders until it is A+.
6. Prepare the iPhone and Mac versions for submission. Do not send them without Joshua's yes.
7. Work `roadmap.md` top down.

## Restart prompt

```
/loop open the flint landing page at flint.jaybulb.com in safari (never an old host name), qa it, and grade the mac app until A+
```
