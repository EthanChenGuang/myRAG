# Static and public pages

Pricing (`/pricing`, `/pricing-stripe`), `/source-unavailable`, `/shared/<unknown id>`, `/embed/demo`, the 404 page.

## Sub-features

- `<route>@desktop|mobile` HTTP status as expected, no page error, no horizontal scroll at 390 px, screenshot saved.
- `shared-unknown` an unknown share id shows a friendly state, not a raw error page.
- `not-found` an unknown URL answers 404 with a not-found message.

## How to get to it (user POV)

- Direct links; pricing from the header or upgrade prompts; shared links from a chat's share dialog.

## Driving it with Playwright (scripts/pages.cjs)

Preconditions:

- Local launch build, or a deployed URL with `VERIFY_READONLY=1` (nothing is submitted).

- **Visit.** `goto(route)`, wait for network idle, measure `scrollWidth - innerWidth`, screenshot `page-<id>.png`.

## Gotchas

- Pricing checkout buttons are not clicked here (they create Stripe/Polar sessions); see signed-in-data.md.
