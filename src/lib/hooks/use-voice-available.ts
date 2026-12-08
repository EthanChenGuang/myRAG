'use client';

import { useEffect, useState } from 'react';

let cached: boolean | null = null;
let inflight: Promise<boolean> | null = null;

/** Reads /api/livekit/availability once per page load; a failed check keeps the voice entry as it is today. */
export function fetchVoiceAvailable(): Promise<boolean> {
  if (cached !== null) return Promise.resolve(cached);
  if (!inflight) {
    inflight = fetch('/api/livekit/availability', { credentials: 'same-origin' })
      .then(async (res) => {
        if (!res.ok) return true;
        const body = (await res.json()) as { available?: unknown };
        return body.available !== false;
      })
      .catch(() => true)
      .then((value) => {
        cached = value;
        return value;
      });
  }
  return inflight;
}

export function useVoiceAvailable(): boolean {
  const [available, setAvailable] = useState<boolean>(cached ?? true);
  useEffect(() => {
    let active = true;
    void fetchVoiceAvailable().then((value) => {
      if (active) setAvailable(value);
    });
    return () => {
      active = false;
    };
  }, []);
  return available;
}
