import { describe, expect, it } from 'vitest';
import { isPaletteShortcut, moveSelection, SEARCH_HIT_LABELS } from './command-palette-keys';

describe('moveSelection', () => {
  it('goes down and up, wrapping at both ends', () => {
    expect(moveSelection(0, 1, 3)).toBe(1);
    expect(moveSelection(2, 1, 3)).toBe(0);
    expect(moveSelection(0, -1, 3)).toBe(2);
  });

  it('stays at 0 without results', () => {
    expect(moveSelection(0, 1, 0)).toBe(0);
  });
});

describe('isPaletteShortcut', () => {
  it('opens with Cmd+K on a Mac and Ctrl+K elsewhere', () => {
    expect(isPaletteShortcut({ key: 'k', metaKey: true, ctrlKey: false })).toBe(true);
    expect(isPaletteShortcut({ key: 'K', metaKey: false, ctrlKey: true })).toBe(true);
    expect(isPaletteShortcut({ key: 'k', metaKey: false, ctrlKey: false })).toBe(false);
  });
});

describe('SEARCH_HIT_LABELS', () => {
  it('names every type of result', () => {
    expect(Object.keys(SEARCH_HIT_LABELS).sort()).toEqual(['browser-session', 'end-user', 'error-group', 'log', 'request', 'service', 'trace']);
  });
});
