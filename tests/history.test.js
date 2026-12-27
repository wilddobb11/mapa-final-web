// The stack of undo steps and its limit.
import { describe, it, expect } from 'vitest';
import { createHistory } from '../src/model/history.js';

describe('createHistory', () => {
  it('starts empty', () => {
    const h = createHistory();
    expect(h.canUndo()).toBe(false);
    expect(h.undo()).toBeNull();
  });

  it('returns snapshots newest first, then null', () => {
    const h = createHistory();
    h.record('a');
    h.record('b');
    expect(h.canUndo()).toBe(true);
    expect(h.undo()).toBe('b');
    expect(h.undo()).toBe('a');
    expect(h.undo()).toBeNull();
    expect(h.canUndo()).toBe(false);
  });

  it('keeps at most 60 snapshots by default, dropping the oldest', () => {
    const h = createHistory();
    for (let i = 0; i < 70; i++) h.record(i);
    const out = [];
    for (let s = h.undo(); s !== null; s = h.undo()) out.push(s);
    expect(out).toHaveLength(60);
    expect(out[0]).toBe(69);
    expect(out[59]).toBe(10);
  });

  it('honors a custom limit', () => {
    const h = createHistory(2);
    h.record(1);
    h.record(2);
    h.record(3);
    expect(h.undo()).toBe(3);
    expect(h.undo()).toBe(2);
    expect(h.undo()).toBeNull();
  });
});
