#!/bin/bash
set -e
pnpm install --frozen-lockfile
# NOTE: deliberately NOT running `drizzle-kit push` here. Push wanted to DROP
# tables that hold real data (prefabs, armor_data, consumable_data, ...) and
# hung on its interactive destructive-confirmation prompt (stdin is closed
# post-merge), failing every merge. Schema changes must be applied explicitly,
# never auto-dropped during reconciliation.
