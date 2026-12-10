#!/usr/bin/env bash
# Vercel "Ignored Build Step" for site release branches (vercel.json ignoreCommand).
# Exit 1 = build, exit 0 = skip. Inputs are project environment variables plus Vercel's system variables.
#   SITE_RELEASE_BRANCH    the project's release branch. Unset or empty: taken from VERCEL_PROJECT_ID
#                          (map below); for an unknown project any site release branch builds.
#   SITE_PREVIEW_ALLOW=1   preview builds of any branch (scope it to a git branch in the Preview environment).
#   SITE_PREVIEW_BRANCHES  space- or comma-separated branch globs whose preview builds are allowed.
# owner-test/* previews always build. No git ref (CLI or API deploy): build.
# A production build (VERCEL_ENV=production) runs only from a release branch; the preview rules never allow one.

ref="${VERCEL_GIT_COMMIT_REF:-}"
target="${VERCEL_ENV:-}"
project="${VERCEL_PROJECT_ID:-}"
release="${SITE_RELEASE_BRANCH:-}"
source="SITE_RELEASE_BRANCH"

if [ -z "$release" ]; then
  source="project id"
  case "$project" in
    prj_3cwM4FgAY5E2iqf7EBicZ9vXTecQ) release="prod-site-release" ;;
    prj_IT8cHCr5fWy1BpxF0eHUlaUFAxL1) release="medical-site-release" ;;
    prj_AZnsLF0LGy83cIqWAv7lqfLVvsgw) release="legal-site-release" ;;
    prj_RGcXefUT6cybdAjoeWvzSAsJZys2) release="finance-site-release" ;;
    *) source="fallback" ;;
  esac
fi

decide() {
  echo "[Vercel Ignore] ref=${ref:-<none>} env=${target:-<none>} project=${project:-<none>} release=${release:-<any site release>} (${source}) -> $2"
  exit "$1"
}

if [ -z "$ref" ]; then
  decide 1 "build (no git ref: CLI or API deploy)"
fi

if [ -n "$release" ] && [ "$ref" = "$release" ]; then
  decide 1 "build (release branch)"
fi

if [ -z "$release" ]; then
  case "$ref" in
    prod-site-release | medical-site-release | legal-site-release | finance-site-release)
      decide 1 "build (a site release branch; project not identified)"
      ;;
  esac
fi

if [ "$target" = "production" ]; then
  decide 0 "skip (production builds only from the release branch)"
fi

case "$ref" in
  owner-test/*) decide 1 "build (owner-test preview)" ;;
esac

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
