# Debug: first visit always dark; NEXT_PUBLIC_DEFAULT_THEME ignored (verify-default-theme)

status: resolved (decision: orchestrator 2026-12-06 11:53Z under the owner's standing authority)
found by: customer-site verification (embed contrast investigation: `<html class="dark">` with a light OS)

## Symptom
A first-time visitor with a light OS got the dark theme on every page; NEXT_PUBLIC_DEFAULT_THEME (default `system`)
had no effect. With a `system` preference the header toggle's first click did nothing on a light OS.

## Root cause
- `src/app/client-layout.tsx` boot script: `theme = localStorage || 'dark'` and stored `dark` on the first visit.
- `ThemeProvider` wrote the theme to localStorage on every mount (persisting defaults as if chosen), and its class
  effect ran once with the initial `resolvedTheme` state (`dark`) before the system resolution: a flash.
- Toggles flipped `theme` (the preference) instead of the theme on screen.

## Fix
`src/lib/theme-default.ts`: `initialThemePreference` (stored explicit choice > NEXT_PUBLIC_DEFAULT_THEME > system),
`resolveTheme`, `themeBootScript` (paints before React, never writes). The provider stores only explicit `setTheme`
calls, paints from the live media query, follows OS changes under `system`, and exposes the resolved theme as `theme`
so the ~20 components that style on `theme === 'dark'` keep working. Toggles flip `resolvedTheme`. The auth pages use
the same resolver.

## Test
`tests/ui/theme-default.test.ts` (RED commit: 7 failed); runs the boot script in a VM for each case.
Playwright on the preview build, desktop + Pixel 7 + iPhone 15 profile: see verify-myrag `shell.cjs theme-*`.
