# `bytes-react` package

## Icons

See details in the [`/icons/README.md`](../bytes-core/icons/README.md)

## Visual regression testing

Playwright captures a screenshot of every Storybook story and compares it against a committed baseline. Stories are discovered automatically from `storybook-static/index.json`. See [VISUAL-TESTING.md](../../VISUAL-TESTING.md) at the repo root for the shared Docker workflow, approving baselines from a PR comment (`/vrt-approve bytes-react`), and CI report hosting.

```bash
# Run visual regression tests (Docker — required for stable baselines)
pnpm --filter @repo/bytes-react test:visual

# Update baseline snapshots (Docker)
pnpm --filter @repo/bytes-react test:visual:update

# Playwright UI in Docker — open http://localhost:9324
pnpm --filter @repo/bytes-react test:visual:ui
```

Renaming, retitling, or moving a story leaves its old baseline PNG stale — `--update-snapshots` never deletes it. Run `pnpm prune-screenshots --bytes-react` from the repo root to find and stage deletion of these; see [VISUAL-TESTING.md](../../VISUAL-TESTING.md#pruning-stale-baselines) for details.
