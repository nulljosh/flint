<img src="icon.svg" width="80" height="80" alt="Flint icon">

![version](https://img.shields.io/badge/version-3.4-blue) [![tests](https://github.com/nulljosh/flint/actions/workflows/test.yml/badge.svg)](https://github.com/nulljosh/flint/actions/workflows/test.yml) ![license](https://img.shields.io/badge/license-Apache--2.0-green)

Drop an idea in. Watch it ripple.

A feed of ideas that people post, vote on and argue about. New ones show up on their own every day, with a build spec and a plan already written.

**[flint.jaybulb.com →](https://flint.jaybulb.com)**

<img src="docs/demo.gif" width="600" alt="Scrolling the Flint feed, opening the Tip Pool Split idea and using the app built from it">

## Features

- A feed of ideas, sorted by New or Trending and filtered by tag or category
- Post your own idea. Sign in to post, vote and comment
- Upvote or downvote. The good ideas rise
- Comment threads on every idea, and a Markdown export of each one
- Five AI ideas a day, every three hours from 09:00 to 21:00 UTC, written so a ten-year-old gets them. Several models pitch, a judge picks one
- Build it: one button makes a working version and shows it in an iPhone, iPad or Mac frame
- A build spec and a step-by-step plan for every idea, written on Cloudflare Workers AI
- App Store matches in each brief: the closest apps already out there
- Idea Bases: clusters of ideas around one topic
- iPhone, Mac and Apple Watch apps, with Face ID or Touch ID on iPhone
- Dark and light themes
- Flint Pro on the web: $1.99 a month or $14.99 a year, 3 days free, for 20 brainstorms a day, a 24-hour pin and one-click licensing of what you build

## Development

```bash
npm install
npm run dev        # build, then serve dist/ with wrangler
npm test           # vitest
npm run deploy     # build, then deploy dist/ to the sparkjar Pages project
npx wrangler deploy --config worker/wrangler.jsonc   # the cron Worker
```

The Pages project still has the old name, `sparkjar`. The native apps are generated with `xcodegen generate` from each platform folder.

## Docs

- [Whitepaper](WHITEPAPER.md): how an idea is written, judged and planned
- [API](docs/API.md): every route, and the WebMCP tools
- [Architecture](docs/ARCHITECTURE.md): what each folder does
- [Roadmap](roadmap.md)
- [Contributing](CONTRIBUTING.md) and [Security](SECURITY.md)

<img src="architecture.svg" width="600" alt="Architecture">

## License

Apache 2.0, copyright 2026 Joshua Trommel. See [LICENSE](LICENSE). Every idea on Flint is Apache 2.0 too, from the moment it is posted.
