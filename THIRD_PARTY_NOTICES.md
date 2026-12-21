# Game Night resources and attribution

## Existing platform resources retained

- React / React DOM (MIT), Vite (MIT), TypeScript (Apache-2.0), Tailwind CSS (MIT): existing project dependencies. Exact resolved versions and package licenses are in package-lock.json and installed package LICENSE files.
- qrcode-generator (MIT), Kazuhiko Arase: existing QR renderer reused via src/components/QrCode.tsx.
- Cloudflare Workers / Durable Objects: existing hosting and multiplayer infrastructure, not replaced with a third-party game backend.

## Candidate evaluation

The repository metadata audit is recorded in docs/game-night-license-audit.json. Metadata is a screening check, not permission to copy arbitrary assets. Exact license texts and source revisions must accompany any imported resource.

- DiceBear core: MIT; avatar styles have separate licenses. Structured original portraits are currently generated from the same attributes used by Who Is It? questions, avoiding mismatched appearances and answers or unverified style assets.
- ultimate-ttt/ultimate-ttt, kenrick95/c4, caleb531/connect-four: MIT. Their full apps/UI or opponent strategies add more code than the small original rules reducers needed here. No source copied.
- goldfire/pokersolver: MIT; evaluate separately for hand evaluation only, never treat it as a complete betting engine.
- mitch-b/typedeck: MIT; shared deck operations are small enough to implement without a runtime dependency.
- AustinGabriel/Public-Domain-and-CC0-Playing-Cards: CC0 metadata; no art imported. Card faces use text and original CSS.
- PaoloConteDev/OpenCodenames: MIT; arsterliu/imposter-game-generator: Apache-2.0; tannerkrewson/spyfall: MIT. Their full game/backends differ from this plan's original scoring and existing Cloudflare architecture. No source copied.
- zapulam/ClueCrew: no license detected. Do not copy.
- codefoxut/revelry, boardgameio/boardgame.io: MIT. No code imported; preserve existing authoritative Cloudflare backend.
- Open Trivia Database: candidate only; no questions imported. Any later import must verify CC BY-SA attribution/share-alike requirements and receive content review.
- Kenney: candidate only; no pack imported. Individual pack license must be verified before importing. Game Night sounds are synthesized locally using the browser audio API.

## Original implementation

New Game Night rules, original fixture prompts, UI and visual elements are authored for this repository unless a more specific notice below says otherwise. Candidate evaluation does not mean a library was installed or its assets copied.

## Development-only testing

- playwright-core 1.66.1 (Apache-2.0), Microsoft: scripted browser verification only. Uses an installed Chromium; not shipped in the client application.
