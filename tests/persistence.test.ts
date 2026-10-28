/**
 * Tests for local storage persistence, corrupted data recovery, and quota handling.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Store, STORAGE_KEY, CORRUPTED_KEY } from '../src/store';

describe('Storage persistence and corruption recovery', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('initializes with a valid default passport when storage is empty', () => {
    const store = new Store();
    const passport = store.getPassport();

    expect(passport).toBeDefined();
    expect(passport.id).toBeDefined();
    expect(passport.identity.systemName).toBe('');
    expect(passport.governance.approvalStatus).toBe('Draft');
    expect(store.getCorruptedNotice()).toBeNull();
  });

  it('safely recovers when storage contains the string "null"', () => {
    // When localStorage contains "null"
    localStorage.setItem(STORAGE_KEY, 'null');

    // Creating Store must not crash or throw TypeError!
    expect(() => new Store()).not.toThrow();

    const store = new Store();
    const passport = store.getPassport();
    expect(passport).toBeDefined();
    expect(passport.identity.systemName).toBe('');
    expect(store.getCorruptedNotice()).not.toBeNull();
  });

  it('safely recovers when storage contains unparseable syntax errors and preserves raw data', () => {
    const brokenJson = '{ "id": "123", "identity": { "systemName": ';
    localStorage.setItem(STORAGE_KEY, brokenJson);

    const store = new Store();
    expect(store.getPassport()).toBeDefined();

    const notice = store.getCorruptedNotice();
    expect(notice).not.toBeNull();
    expect(notice?.rawCorruptedData).toBe(brokenJson);

    // Assert that corrupted raw data was preserved in the corrupted key
    expect(localStorage.getItem(CORRUPTED_KEY)).toBe(brokenJson);
  });

  it('safely recovers when storage contains a non-passport JSON object', () => {
    const unrelatedJson = JSON.stringify({ randomKey: 'randomValue', count: 42 });
    localStorage.setItem(STORAGE_KEY, unrelatedJson);

    const store = new Store();
    expect(store.getPassport()).toBeDefined();
    expect(store.getCorruptedNotice()).not.toBeNull();
    expect(localStorage.getItem(CORRUPTED_KEY)).toBe(unrelatedJson);
  });

  it('handles QuotaExceededError without crashing and notifies listeners', () => {
    const store = new Store();
    const storageErrorSpy = vi.fn();

    store.subscribe((event) => {
      if (event.type === 'storage-error') {
        storageErrorSpy(event.message);
      }
    });

    // Mock localStorage.setItem to throw QuotaExceededError
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      const err = new Error('Quota exceeded');
      err.name = 'QuotaExceededError';
      throw err;
    });

    // Updating field attempts to save
    store.updateField('identity', 'systemName', 'New System Name');

    expect(storageErrorSpy).toHaveBeenCalled();
    expect(storageErrorSpy.mock.calls[0][0]).toContain('quota');
    expect(store.getLastStorageError()).toContain('quota');
  });

  it('creates automatic backup before loading demo data when user data exists', () => {
    const store = new Store();
    store.updateField('identity', 'systemName', 'User Important System');
    store.updateField('identity', 'owner', 'User Team');

    expect(store.hasBackup()).toBe(false);

    // Load demo data
    store.loadDemoData();

    // Must have created a backup
    expect(store.hasBackup()).toBe(true);
    const rawBackup = store.getBackupRaw();
    expect(rawBackup).toContain('User Important System');

    // And active passport is now demo
    expect(store.getPassport().identity.systemName).toBe('EduAssist AI');

    // Restore backup
    const restoreResult = store.restoreBackup();
    expect(restoreResult.success).toBe(true);
    expect(store.getPassport().identity.systemName).toBe('User Important System');
  });

  it('creates automatic backup before reset when user data exists', () => {
    const store = new Store();
    store.updateField('identity', 'systemName', 'Custom AI');
    store.updateField('identity', 'purpose', 'Custom purpose');

    store.reset();

    expect(store.getPassport().identity.systemName).toBe('');
    expect(store.hasBackup()).toBe(true);
    expect(store.getBackupRaw()).toContain('Custom AI');
  });
});
