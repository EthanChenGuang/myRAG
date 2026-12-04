import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { computeKeyboardInset, keyboardChromeClearance } from '@/lib/hooks/use-chat-viewport';

/*
 * Viewport simulation of the composer dock with the iOS keyboard open (CSS px, 390x844 iPhone, web view from y=48).
 * The dock's bottom edge sits on the bottom of the reported visual viewport; the card ends 8px + clearance above it
 * (chat-shell.css), and the send button 11px above the card's bottom edge. `overstatement` is how far below the
 * real top of the browser's docked bar the reported visual viewport ends (0 in Safari).
 */
interface Case {
  name: string;
  ua: string;
  innerHeight: number;
  visualHeight: number;
  visualOffsetTop: number;
  overstatement: number;
}

const DOCK_PADDING_PX = 8;
const SEND_ABOVE_CARD_PX = 11;

const ua = (token: string) =>
  `Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${token} Mobile/15E148 Safari/604.1`;

function place(c: Case) {
  const inset = computeKeyboardInset(c);
  const reportedBottom = c.innerHeight - inset;
  const cardBottom = reportedBottom - DOCK_PADDING_PX - keyboardChromeClearance(c.ua, true);
  const barTop = reportedBottom - c.overstatement;
  return { inset, gap: barTop - cardBottom, sendClear: barTop - (cardBottom - SEND_ABOVE_CARD_PX) };
}

const safari: Case = { name: 'Safari', ua: ua('Version/18.5'), innerHeight: 661, visualHeight: 309, visualOffsetTop: 0, overstatement: 0 };
// Owner screenshots 2026-12-04 (Edge + Wispr Flow): the compact URL strip is ~20px tall and the reported viewport
// ended 10-31px below its top edge (empty and typed composer).
const edgeStrip: Case[] = [10, 20, 31].map((o) => ({
  name: `Edge, compact strip, ${o}px hidden`,
  ua: ua('EdgiOS/131.0.2903.92'),
  innerHeight: 661,
  visualHeight: 329,
  visualOffsetTop: 0,
  overstatement: o,
}));
const edgePanned: Case = { ...edgeStrip[2], name: 'Edge, compact strip, panned', visualOffsetTop: 120, visualHeight: 209 };
const firefoxTall: Case = { name: 'Firefox, tall docked bar', ua: ua('FxiOS/140.0'), innerHeight: 661, visualHeight: 329, visualOffsetTop: 0, overstatement: 56 };

describe('composer placement above the iOS keyboard', () => {
  it('Safari: the card sits 8px above the keyboard, no extra clearance', () => {
    const p = place(safari);
    expect(p.inset).toBeGreaterThan(0);
    expect(p.gap).toBe(DOCK_PADDING_PX);
  });

  it.each([...edgeStrip, edgePanned])('$name: the card clears the strip with only a small margin', (c) => {
    const p = place(c);
    expect(p.gap).toBeGreaterThanOrEqual(4);
    expect(p.gap).toBeLessThanOrEqual(40);
  });

  it('Firefox with a tall docked bar: the toolbar row stays above the bar without a large gap', () => {
    const p = place(firefoxTall);
    expect(p.sendClear).toBeGreaterThan(0);
    expect(p.gap).toBeGreaterThanOrEqual(4);
    expect(p.gap).toBeLessThanOrEqual(24);
  });

  it('re-measures after the keyboard settles, since late keyboard and bar changes can arrive without an event', () => {
    const src = readFileSync(path.resolve(__dirname, '../../src/lib/hooks/use-chat-viewport.ts'), 'utf8');
    expect(src).toMatch(/SETTLE_REMEASURE_MS = \[150, 450\]/);
    expect(src).toMatch(/document\.addEventListener\('focusin', settle\)/);
    expect(src).toMatch(/vv\?\.addEventListener\('resize', settle\)/);
    expect(src).toMatch(/settleTimers\.forEach\(\(t\) => window\.clearTimeout\(t\)\);\n      vv\?\.removeEventListener/);
  });
});
