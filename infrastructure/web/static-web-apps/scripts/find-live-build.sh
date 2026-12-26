#!/usr/bin/env bash
# Finds the build that is live, for the scheduled refresh of the public Panchang pages (web.yml): the Web run on main
# whose production deployment finished last, by whatever route (merge, manual run, rollback or re-run).
# Writes run-id and sha to $GITHUB_OUTPUT. Any failed lookup stops the refresh, so it never acts on a partial list.
#
# Needs GH_TOKEN (actions: read), GITHUB_REPOSITORY and GITHUB_OUTPUT.
set -euo pipefail

api="repos/$GITHUB_REPOSITORY/actions"
runs=""
for event in push workflow_dispatch; do
  runs+=$(gh api "$api/workflows/web.yml/runs?branch=main&event=$event&per_page=50" \
    --jq '.workflow_runs[] | "\(.id) \(.head_sha)"')$'\n'
done

live_at="" live_id="" live_sha=""
while read -r id sha; do
  [[ -n "$id" ]] || continue
  # filter=all: a re-run in progress must not hide the attempt that deployed.
  at=$(gh api "$api/runs/$id/jobs?filter=all&per_page=100" \
    --jq '[.jobs[] | select(.name == "Deploy to production" and .conclusion == "success") | .completed_at] | max // ""')
  if [[ -n "$at" && "$at" > "$live_at" ]]; then live_at="$at" live_id="$id" live_sha="$sha"; fi
done <<< "$runs"

if [[ -z "$live_id" ]]; then
  echo "::error title=Refresh::No deployed build found."
  exit 1
fi
kept=$(gh api "$api/runs/$live_id/artifacts?name=web-dist" --jq '[.artifacts[] | select(.expired | not)] | length')
if [[ "$kept" == 0 ]]; then
  echo "::error title=Refresh::The build of run $live_id is no longer kept. Run the Web workflow once to build again."
  exit 1
fi
{ echo "run-id=$live_id"; echo "sha=$live_sha"; } >> "$GITHUB_OUTPUT"
echo "Live build: run $live_id ($live_sha), deployed $live_at"
