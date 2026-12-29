#!/bin/sh
# Builds the site and publishes dist/ on the gh-pages branch, which GitHub Pages serves as is.
set -eu

# Run from the repository root, wherever the script is called from.
root=$(cd "$(dirname "$0")/.." && pwd)
cd "$root"

# The upload comes first: the build asks the bucket for the size of each picture, and fails on a missing one.
sh scripts/sync-media.sh

# The build reads the project notes through PROJECTS_DIR in .env, so it must run here, not on GitHub.
pnpm build

# Without this file, GitHub Pages runs Jekyll, which drops folders starting with "_", such as _astro.
touch dist/.nojekyll

# A temporary worktree holds gh-pages, so the main working tree is never switched away from the source.
worktree=$(mktemp -d "${TMPDIR:-/tmp}/gh-pages.XXXXXX")
cleanup() {
  git -C "$root" worktree remove --force "$worktree" 2>/dev/null || true
  rm -rf "$worktree"
  git -C "$root" worktree prune
}
trap cleanup EXIT
trap 'exit 1' INT TERM

if git ls-remote --exit-code --heads origin gh-pages >/dev/null; then
  # Start from the published branch, so each deploy is one new commit on top of it.
  git fetch --quiet origin gh-pages:refs/remotes/origin/gh-pages
  git worktree add --quiet -B gh-pages "$worktree" origin/gh-pages
elif git show-ref --verify --quiet refs/heads/gh-pages; then
  # A local gh-pages exists from a deploy whose push failed.
  git worktree add --quiet "$worktree" gh-pages
else
  # First deploy: gh-pages starts as an empty branch with no shared history with the source.
  git worktree add --quiet --detach "$worktree"
  git -C "$worktree" checkout --quiet --orphan gh-pages
  git -C "$worktree" rm -rf --quiet .
fi

# Make the worktree an exact copy of dist/; the .git file links the worktree to the repository and must stay.
rsync -a --delete --exclude .git dist/ "$worktree/"

if [ -z "$(git -C "$worktree" status --porcelain)" ]; then
  echo "Nothing changed since the last deploy."
  exit 0
fi

# The commit message names the source commit, and says when the build included uncommitted changes.
message="Deploy $(git rev-parse --short HEAD)"
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  message="$message with uncommitted changes"
fi

git -C "$worktree" add -A
git -C "$worktree" commit --quiet -m "$message"
git -C "$worktree" push origin gh-pages
