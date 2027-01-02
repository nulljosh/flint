# Flint roadmap

Only what is still open. History lives in git and `docs/CHANGELOG.md`. The plan by version is at the bottom.

## 4.0, in progress (branch `v4`, PR 195)
- [ ] Finish the test pass on the test iPhone: Save the PDF, Change it, Undo last change, then the new sign-in screen in light and dark. Done so far (2027-01-02): Build it, the app coming back after a restart, a photo from the library.
- [ ] Build the Mac app with the new shared sign-in screen (`ios/Views/AuthSheet.swift`) and look at it.
- [ ] Google sign-in, the whole way once: on the web, on iPhone and on Mac, with a real Google account. The server side is on branch `google-sign-in`, tested with made-up tokens only.
- [ ] Upload a new 4.0 build to TestFlight. The one there now (202701021242) has four bugs that are fixed on the branch.
- [ ] iPhone: take a photo with the camera inside an app you built. The simulator has no camera, so this needs a real phone.
- [ ] QA every web screen again, light and dark, desktop and phone.
- [ ] Launch colour: the simulator shows a white launch frame before the splash although `UILaunchScreen` names `LaunchBackground`. Check on a phone.
- [ ] Send the new iPhone and Mac versions to Apple (Joshua's yes first).

## Sign-in and mail
- [ ] GitHub sign-in and forgot-password on iPhone and Mac. Both work on the web.
- [ ] Sign in with Apple has never had a real round trip on a physical device. Needs a phone in hand.
- [ ] Sign in with Apple on the web. Code is done; the button stays hidden until `APPLE_SERVICES_ID` is set. Needs a Services ID (steps in `wrangler.toml`).
- [ ] Confirm a password-reset email lands in a real inbox. `/api/health/mail` says the Resend key is alive, not that mail arrives.
- [ ] Build it on flint.jaybulb.com: GitHub login and saving a PDF. Everything else was tested signed in on 2027-01-01 with throwaway accounts, all deleted.

## The feed
- [ ] Rewrite the ~108 older wordy AI ideas in the feed. The code is in: the cron shortens one in each hour that writes no new idea. Tick this when the cron log stops saying any were wordy.
- [ ] Turn on five simple ideas a day, each built into a small app. The code is in; deploy the site with `npm run deploy`, then the cron with `npx wrangler deploy --config worker/wrangler.jsonc`.
- [ ] Project Folder Pack: the built app says its download is ready, but the preview cannot download files. Fix the download.
- [ ] A model of our own for ideas. Today it is gpt-oss-120b on Workers AI. `node scripts/training-data.mjs > ideas.jsonl` gathers the voted-up ideas to train on. Once one is on Workers AI, put its name in `SPARK_AI_MODEL` in `wrangler.toml` and deploy.

## Store and launch
- [ ] Store listing: the live listing still says Thinkpond. Flint Ideas goes out with the next version. Retake the screenshots on that build (`screenshots/ios/3.1/01-feed.jpg` still shows the old name).
- [ ] Mac Brainstorm store shot: the input-source badge from Create's text editor lands in the capture. Shoot it from a cold launch that never opens Write.
- [ ] Product Hunt: nothing is posted. The steps in `launch/checklist.md` are all unticked and the gallery shots are stale. Retake them first. Posting is Joshua's call.

## Cleanup
- [ ] Delete the 42 junk posts. Backed up in `_attic/thinkpond-junk-posts-2026-10-19.json`, delete is `_attic/thinkpond-delete-junk.sql` (Joshua runs it).
- [ ] Two probe accounts from August: `probe1786367989`, `probe1786367990b`. Needs Joshua's yes before deleting.

## The plan by version

Where Flint is going (Joshua, 2027-01-02): an idea feed that turns into an app builder. You find or post an idea, press Make, and Flint builds the app for you. Our other apps help: Davey draws the screens. Each step below is one release. Nothing here is started unless it is also in a list above.

- **4.0 Built apps you can keep.** Apps remember what you typed, take photos, save PDFs, and change when you ask. A sign-in screen worth looking at, with Apple and Google.
- **4.1 Sign in any way.** GitHub and forgot-password in the apps. Apple and Google on the web.
- **5.0 Make it.** A Make button on every idea. Flint builds it and puts it on a shelf called My apps, on every device you sign in on.
- **6.0 Pay to make.** Browsing and a first build stay free. Making an app yours costs a small fee: it is saved for good, you get the source, and a record of who made it and when. Before this is sold, write down in plain words what the fee covers and what it does not. It is not legal advice, and nobody should think it is.
- **7.0 Take it with you.** One tap for the Xcode and Android projects of your app, with a short guide to putting it on your own phone and in the stores.
- **8.0 Design with Davey.** Describe how a screen should look and pick from a few drawings before Flint builds it.
- **10.0 More than one screen.** Apps with a few screens and a way between them. Still simple.
- **12.0 Apps with your data everywhere.** What you type in a made app follows your account across devices.
- **15.0 Apps for two.** Share a made app with one other person and use it together.
- **20.0 The shelf goes public.** A gallery of apps people made from ideas. Vote, open, copy and change.
- **25.0 Ideas that answer back.** Ask for an app in your own words and the feed finds the closest idea, or writes one.
- **30.0 Our own model.** Ideas and apps written by a model trained on what people voted up and kept.
- **40.0 Makers get paid.** Sell an app you made. Flint takes a small cut.
- **50.0 Every platform.** Made apps as real Android, Windows and watch apps, not only web pages in a shell.
- **60.0 Apps with a server.** Sign-in, shared lists and reminders inside a made app.
- **75.0 Apps that look after themselves.** A bug report on a made app turns into a fix, checked before it goes out.
- **100.0 Idea to store in one sitting.** Flint builds the app, tests it, draws the icon and pictures, writes the listing, and sends it to the stores when its owner says yes.
