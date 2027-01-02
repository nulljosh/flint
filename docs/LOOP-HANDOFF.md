# Flint loop handoff (2027-01-02, afternoon)

## What the loop is

The loop works the Flint roadmap one small slice per tick. Each slice is built on the web first, then iOS and Mac, then checked by eye on a screenshot. A slice ends with tests green, a commit by exact path, a push, and CI checked.

Each tick, in order: `asc versions list --app 6785162492` (a rejection jumps the queue), `gh run list --limit 3` (a red run on main jumps the queue), `git status` (anything unexpected in the tree is somebody else's work until proven otherwise), then the next item below.

Rules that bite:

- Test it yourself. Run the whole flow in the simulator or on the live site with a throwaway account before telling Joshua anything is ready. Never make "you try it" the next step.
- Stage by exact path. Never `git add -A` here, and never stash or revert files you did not touch. `node_modules` and `macos/SparkMac.xcodeproj/xcuserdata/` stay untracked.
- Nothing is sent to Apple for review, to Stripe or as a store reply without Joshua's yes. A TestFlight upload for himself is fine (he said yes on 2027-01-02).
- Web deploys are `npm run deploy`. A push deploys nothing.
- Use only flint.jaybulb.com in any link or text. Never the old names or hosts.
- Ideas stay radically simple. Every feature has to earn its place on a card that is only title, pitch and votes.
- Long commands (tests, xcodebuild, fastlane) run in the background, never a wait loop.
- Xcode builds and simulator taps go through the Xcode MCP tools, not `xcodebuild` in the shell. `xcodegen generate` drops an open device session: end it and start a new one.
- Build it allows two builds a minute per address. Two quick test calls lock the app out for a minute.

## Where things stand

- Main is at 7b3c54e, live on flint.jaybulb.com. Nothing new is deployed today.
- Flint 4.0 is draft PR 195 on branch `v4`. Main was merged into it on 2027-01-02 and every check passed on that commit. The iPhone project is at version 4.0.
- TestFlight has 4.0 build 202701021242, for the Internal group only (Joshua). Not sent for review. It has the four bugs below, so it needs replacing.
- A test pass on an iPhone 17 Pro simulator ("Flint QA", iOS 27.3) found four bugs. All are fixed on `v4`:
  1. The sheet said "New in Flint 3.4". It now says 4.0 with three lines about built apps. Seen fixed.
  2. Build it with a sign-in that has run out said "Authentication required" and stopped. It now opens the sign-in sheet and says why. Seen fixed.
  3. On iPhone a built app filled only 60% of its frame. Seen fixed.
  4. Build it could fail with "The request timed out" after the idea had been open a while: it reused a dead connection. Each build now opens a new one. Not seen failing since, but it is a rare case.
- Passed on the simulator with a throwaway account: sign in, Build it (about 20 seconds), the built app coming back after the app restarts, adding a photo from the library.
- Not yet tried: Save the PDF, Change it, Undo last change, the camera (needs a real phone).
- New sign-in screen, one file for both apps: `ios/Views/AuthSheet.swift`. The Flint mark, icons in the fields, show password, Apple and Google buttons, Face ID, one link to switch between sign in and join. It compiles for iPhone. Nobody has looked at it yet, and the Mac app has not been built with it.
- Google sign-in:
  - Server: branch `google-sign-in` (off main) adds `POST /api/auth/google`, which takes Google's signed token. Accounts are found by the email Google proved. 149 tests pass. Not merged, not deployed.
  - iPhone and Mac: `GoogleSignIn` in `AuthSheet.swift` opens Google in the system browser with the shared client (the one Comfrey uses). Google accepts that client and return address (checked). Never run end to end.
  - Web: not written yet. The plan is the same frame Elah uses: Atlin PR 63 lets flint.jaybulb.com frame `atlin.jaybulb.com/google`. That PR is open, its checks were passing, and it is not merged or deployed.
- Throwaway account `qa1798920493` and its post "Test Job Report" (post-1798920495209-fn5jaz) are still on the live site. Delete both when testing ends. The password is in the session scratchpad, not in the repo.
- Nothing was sent to Apple for review. Old remote branches, do not delete: `store`, `apache-ideas`, and nine `tripwire/issue-*` branches.

## Next, in order

1. Finish the simulator pass: Save the PDF, Change it, Undo last change. Then look at the new sign-in screen in light and dark, and fix what looks off.
2. Build the Mac app and look at the sign-in screen there.
3. Web: add the Google button to the sign-in box in `web/app.html` (frame, nonce, then `POST /api/auth/google`), and give that box the same care: mark, icons, one style. Merge Atlin PR 63 and deploy Atlin. Merge `google-sign-in`, `npm run deploy`, and test on the live site.
4. Merge main into `v4` again, run the tests, push, and wait for the checks.
5. Upload the fixed 4.0 to TestFlight (Internal group only), with a new build number in `ios/project.yml`.
6. Delete the throwaway account and its post. Remove the "Flint QA" simulator.
7. Update `docs/CHANGELOG.md` and `docs/API.md` for Google sign-in and the new screen.
8. Then `docs/roadmap.md` top down. The big one after 4.0 is Make it (5.0).

## Restart prompt

```
/loop in the flint repo (folder melete), read docs/LOOP-HANDOFF.md on branch v4 first, then work its Next list top down. Test everything yourself in the simulator or on the live site with a throwaway account before saying it is ready. Open flint.jaybulb.com only (never an old host name). Send nothing to Apple for review or to Stripe without Joshua's yes.
```
