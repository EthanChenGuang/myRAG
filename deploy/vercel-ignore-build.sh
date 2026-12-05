#!/usr/bin/env bash
# Vercel "Ignored Build Step" for site release branches (vercel.json ignoreCommand).
# Exit 1 = build, exit 0 = skip. Inputs are project environment variables plus Vercel's system variables.
#   SITE_RELEASE_BRANCH    unset or empty: always build (behaviour before release branches).
#                          set: build only this branch, plus previews allowed below.
#   SITE_PREVIEW_ALLOW=1   preview builds of any branch (scope it to a git branch in the Preview environment).
#   SITE_PREVIEW_BRANCHES  space- or comma-separated branch globs whose preview builds are allowed.
# A production build (VERCEL_ENV=production) runs only from SITE_RELEASE_BRANCH; the preview rules never allow one.

release="${SITE_RELEASE_BRANCH:-}"
ref="${VERCEL_GIT_COMMIT_REF:-}"
target="${VERCEL_ENV:-}"

decide() {
  echo "[Vercel Ignore] ref=${ref:-<none>} env=${target:-<none>} release=${release:-<unset>} -> $2"
  exit "$1"
}

if [ -z "$release" ]; then
  decide 1 "build (no release branch configured)"
fi

if [ -n "$ref" ] && [ "$ref" = "$release" ]; then
  decide 1 "build (release branch)"
fi

if [ "$target" = "production" ]; then
  decide 0 "skip (production builds only from the release branch)"
fi

if [ -z "$ref" ]; then
  decide 0 "skip (no git ref)"
fi

if [ "${SITE_PREVIEW_ALLOW:-}" = "1" ]; then
  decide 1 "build (preview allowed by SITE_PREVIEW_ALLOW)"
fi

patterns="${SITE_PREVIEW_BRANCHES:-}"
patterns="${patterns//,/ }"
set -f
for pattern in $patterns; do
  # shellcheck disable=SC2053
  if [[ "$ref" == $pattern ]]; then
    set +f
    decide 1 "build (preview branch matches ${pattern})"
  fi
done
set +f

decide 0 "skip (not the release branch)"
