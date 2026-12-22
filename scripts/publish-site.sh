#!/bin/sh
# Publishes the committed site/ folder to the gh-pages branch that GitHub Pages serves.
# Usage: sh scripts/publish-site.sh ["commit message"]
set -e
cd "$(git rev-parse --show-toplevel)"
git fetch -q origin gh-pages
tree=$(git rev-parse HEAD:site)
if [ "$tree" = "$(git rev-parse 'origin/gh-pages^{tree}')" ]; then
  echo "Site is already up to date."
  exit 0
fi
message=${1:-"Publish site from $(git rev-parse --short HEAD)"}
commit=$(git commit-tree "$tree" -p origin/gh-pages -m "$message")
git push origin "$commit:refs/heads/gh-pages"
