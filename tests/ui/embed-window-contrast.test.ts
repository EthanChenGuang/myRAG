import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../..');
const src = readFileSync(path.join(root, 'src/app/embed/window/page.tsx'), 'utf8');

// The embed window is a light surface inside the app layout, whose <html> carries the visitor's app theme
// (dark by default). Text and the input must not inherit the dark theme's near-white colours.
describe('embed window colours', () => {
  const main = src.slice(src.indexOf('// Main chat interface'));

  it('sets dark text and a light colour scheme on the chat surface', () => {
    expect(main).toMatch(/<div className="flex flex-col h-screen bg-gray-50 text-gray-900 \[color-scheme:light\]">/);
  });

  it('gives the message input its own light background and dark text', () => {
    const input = main.slice(main.indexOf('<input'), main.indexOf('/>', main.indexOf('<input')));
    expect(input).toMatch(/bg-white/);
    expect(input).toMatch(/text-gray-900/);
    expect(input).toMatch(/placeholder-gray-500/);
  });

  it('sets dark text on the loading and error screens', () => {
    expect(src.match(/h-screen bg-gray-100 text-gray-900 \[color-scheme:light\]/g)?.length).toBe(2);
  });

  it('sets dark text and light form controls on the embed demo page', () => {
    const demo = readFileSync(path.join(root, 'src/app/embed/demo/page.tsx'), 'utf8');
    expect(demo.match(/text-gray-900 \[color-scheme:light\] \[&_input\]:bg-white/g)?.length).toBe(2);
  });
});
