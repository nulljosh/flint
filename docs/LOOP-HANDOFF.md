# Flint loop handoff (2027-01-01, night)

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

- Repo: main at 6df9336 (PR 205 on top of the repo tidy, PR 184). Home is flint.jaybulb.com, live publicly, deployed twice tonight.
- Merged tonight: 203 (web sign-in with GitHub finishes on flint.jaybulb.com, and an expired sign-in asks again), 204 (README demo gif from `docs/demo.gif`, and `.github/workflows/retry-runner.yml`, which reruns only when GitHub never gives the Mac job a runner; it has not had a real case yet), 189 and 191 (Top instead of Trending, store name files say Flint Ideas), 184 (repo tidy: site files in `web/`, docs in `docs/`), 205 (Logout clears the login cookie on the server, `POST /api/auth/logout`). Closed 183 and 188 as duplicates of 203.
- Red runs seen tonight had no broken test. GitHub never gave the Mac job a runner.
- Tested signed in on the live site with throwaway accounts, all deleted afterwards: sign up, sign in, wrong password, post, vote, comment, Build it (17 seconds), Change it, Open app after reload, expired sign-in, Logout.
- Not tested: a real GitHub login, and saving a PDF from a built app on the live site.
- Flint 4.0 is draft PR 195 on branch v4, with main merged in on 2027-01-02. Web: New Idea and Brainstorm sit in a toolbar above the feed. iPhone and Mac: built apps remember their data, save PDFs, and have Change it and Undo. Run on the Mac only, never on a real iPhone.
- Nothing was sent to Apple. No version was bumped. The iPhone and Mac versions are not submitted.
- Not done: about 108 older wordy AI ideas in the feed are not rewritten. The built "Project Folder Pack" app says its download is ready, but the preview cannot download files.
- Old remote branches, do not delete: `store`, `apache-ideas`, and nine `tripwire/issue-*` branches.
- Issues: 169 is retitled to match `docs/roadmap.md` ("Build it on flint.jaybulb.com: GitHub login and saving a PDF"). The roadmap mirror dry run found nothing new to open or close.

## Next, in order

1. Test a real GitHub login on flint.jaybulb.com, then save a PDF from a built app on the live site. Tick issue 169 only after both pass.
2. Try a built app from v4 (PR 195) on a real iPhone: photos from the camera, Save the PDF, Change it, Undo. Do not merge it to main without Joshua's yes.
3. Check that flint.jaybulb.com resolves on this Mac (issue 173). If it does not, flush the DNS cache and recheck.
4. Fix the Project Folder Pack download so the preview can save the file.
5. Rewrite the ~108 older wordy AI ideas in the feed, a few per tick.
6. Prepare the iPhone and Mac versions for submission. Do not send them without Joshua's yes.
7. Work `docs/roadmap.md` top down.

## Restart prompt

```
/loop in the flint repo, read docs/LOOP-HANDOFF.md first, then work its Next list top down. Open flint.jaybulb.com in Safari only (never an old host name) to check anything live. Send nothing to Apple or Stripe without Joshua's yes.
```
