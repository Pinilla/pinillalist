# Issue tracker: the owner's private notes

This repo doesn't use GitHub Issues. Ideas and bugs live in the owner's private notes on their home server, outside this repo: `~/homelab/ideas.md` for open work, and `~/homelab/apps/pinillalist/` for the former GitHub issues, one file each. Agents on that server read and edit those files directly.

## When a skill says "publish to the issue tracker"

Add an entry to `~/homelab/ideas.md` under `## pinillalist`, using the `ideas` skill.

## When a skill says "fetch the relevant ticket"

Read the entry in `~/homelab/ideas.md`, or the matching file in `~/homelab/apps/pinillalist/issues/`. Old references like `#25` match the file named `025-*.md`.
