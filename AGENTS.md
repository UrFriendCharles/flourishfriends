# Flourish Friends agent entry point

Before changing this repository, read [docs/GAME_NIGHT_HANDOFF.md](docs/GAME_NIGHT_HANDOFF.md). It indexes the architecture, shipped release, tests, deployment workflow and remaining roadmap.

- Preserve Flag Game, Three Cities, 0.5% Club and all 15 Game Night games. Reuse the existing Cloudflare infrastructure and visual identity.
- Read [docs/GAME_NIGHT_ROADMAP.md](docs/GAME_NIGHT_ROADMAP.md) before starting post-release work. Proposed items are distinguished from completed work; do not silently expand scope.
- The owner has accepted device testing as non-blocking. Do not restart or delay roadmap work for physical-device QA unless a specific bug warrants it. Do not claim physical tests were performed.
- Keep server authority and private projections intact. Bots, if added, must consume player-visible state and submit ordinary validated actions.
- Preserve Durable Object bindings, previous migrations, persisted data and schema compatibility. Never log private hands, roles or reconnect/host credentials.
- Use normal branches, PRs and required checks. Never force-push, bypass protection, expose credentials, purchase services or change DNS. Follow the current user's authorization for any new scope.
- Update GAME_NIGHT_PROGRESS.md and the roadmap with completed work, exact test results, commit/deployment references, limitations and the next actionable task. Leave a usable checkpoint before a handoff.
