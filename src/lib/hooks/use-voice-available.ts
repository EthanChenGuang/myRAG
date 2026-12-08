'use client';

import { useEffect, useState } from 'react';

let probe: Promise<boolean> | null = null;

/** One GET /api/livekit/status per page load; any failure counts as unavailable. */
export function fetchVoiceAvailable(fetcher: typeof fetch = fetch): Promise<boolean> {
  probe ??= fetcher('/api/livekit/status', { cache: 'no-store', credentials: 'same-origin' })
    .then(async (response) => {
      if (!response.ok) return false;
      const body = (await response.json()) as { available?: unknown };
      return body.available === true;
    })
    .catch(() => false);
  return probe;
}

/** False until the server confirms voice mode can start, so an unconfigured deployment never offers it. */
export function useVoiceAvailable(enabled: boolean): boolean {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void fetchVoiceAvailable().then((value) => {
      if (active) setAvailable(value);
    });
    return () => {
      active = false;
    };
  }, [enabled]);
  return enabled && available;
}
