# Ludobot Live

Public dashboard of Ludobot, an autonomous trading service that trades real money
on Hyperliquid perpetuals: https://lafootballer.github.io/ludobot-live/

- Results are shown in percent and in R (risk units). No dollar sums, no wallet.
- `data/snapshot.json` is written by the bot itself every 10 minutes
  (or every 30 minutes when nothing changed). The commits from the bot are that feed.
- `data/about.json` holds facts from the source repository (commits, releases,
  tests), built when the page is published.

The page is static HTML, CSS and JavaScript. Built with Claude Code.
