/**
 * Tests for local storage persistence, corrupted data recovery, quota handling, and safe backups.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Store, STORAGE_KEY, BACKUP_KEY, CORRUPTED_KEY } from '../src/store';
import { showBanner } from '../src/main';

describe('Storage persistence and corruption recovery', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    document.body.innerHTML = `
      <div id="status-banner" role="status" aria-live="polite" class="status-banner hidden"></div>
      <div id="editor-root"></div>
      <div id="preview-root"></div>
      <button id="restore-backup" class="hidden"></button>
    `;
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
    localStorage.setItem(STORAGE_KEY, 'null');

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

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      const err = new Error('Quota exceeded');
      err.name = 'QuotaExceededError';
      throw err;
    });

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
    const result = store.loadDemoData();
    expect(result.success).toBe(true);
    expect(result.backedUp).toBe(true);

    expect(store.hasBackup()).toBe(true);
    const rawBackup = store.getBackupRaw();
    expect(rawBackup).toContain('User Important System');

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

    const result = store.reset();
    expect(result.success).toBe(true);
    expect(result.backedUp).toBe(true);

    expect(store.getPassport().identity.systemName).toBe('');
    expect(store.hasBackup()).toBe(true);
    expect(store.getBackupRaw()).toContain('Custom AI');
  });

  it('blocks destructive loadDemoData when backup creation fails (e.g. quota exceeded) and preserves existing data', () => {
    const store = new Store();
    store.updateField('identity', 'systemName', 'Precious Model Governance Record');
    store.updateField('identity', 'owner', 'Risk & Compliance Lead');

    // Mock localStorage.setItem to fail when attempting to write BACKUP_KEY
    const originalSetItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key: string, val: string) => {
      if (key === BACKUP_KEY) {
        const err = new Error('Quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      }
      return originalSetItem.call(localStorage, key, val);
    });

    const result = store.loadDemoData();

    // Must be blocked!
    expect(result.success).toBe(false);
    expect(result.backedUp).toBe(false);
    expect(result.error).toContain('Safety backup failed');
    expect(result.error).toContain('export');

    // Existing data must remain completely intact!
    expect(store.getPassport().identity.systemName).toBe('Precious Model Governance Record');
    expect(store.getPassport().identity.owner).toBe('Risk & Compliance Lead');
  });

  it('blocks destructive reset when backup creation fails and preserves existing data', () => {
    const store = new Store();
    store.updateField('identity', 'systemName', 'Irreplaceable Enterprise Governance Record');

    const originalSetItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key: string, val: string) => {
      if (key === BACKUP_KEY) {
        const err = new Error('Storage write failed');
        err.name = 'SecurityError';
        throw err;
      }
      return originalSetItem.call(localStorage, key, val);
    });

    const result = store.reset();

    expect(result.success).toBe(false);
    expect(result.backedUp).toBe(false);
    expect(result.error).toContain('Safety backup failed');

    // Data must not have been reset
    expect(store.getPassport().identity.systemName).toBe('Irreplaceable Enterprise Governance Record');
  });

  it('blocks destructive importJSON when backup creation fails and preserves existing data', () => {
    const store = new Store();
    store.updateField('identity', 'systemName', 'Active Mission-Critical System');

    const validNewJson = JSON.stringify({
      id: 'new-system-1',
      identity: { systemName: 'Incoming Imported System' },
    });

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key: string) => {
      if (key === BACKUP_KEY) {
        const err = new Error('Quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      }
    });

    const result = store.importJSON(validNewJson);

    expect(result.success).toBe(false);
    expect(result.backedUp).toBe(false);
    expect(result.errors[0]).toContain('Safety backup failed');

    // Existing record must NOT have been replaced
    expect(store.getPassport().identity.systemName).toBe('Active Mission-Critical System');
  });

  it('handles preserveCorruptedData cleanly even if recovery storage write throws an exception', () => {
    // Mock setItem to fail on corrupted key write
    const originalSetItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key: string, val: string) => {
      if (key === CORRUPTED_KEY) {
        const err = new Error('Quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      }
      return originalSetItem.call(localStorage, key, val);
    });

    localStorage.setItem(STORAGE_KEY, 'corrupted{json');
    const store = new Store();

    const notice = store.getCorruptedNotice();
    expect(notice).not.toBeNull();
    // Must accurately indicate that recovery write failed and data is in memory, not falsely claiming it was saved
    expect(notice?.message).toContain('Recovery storage write failed');
    expect(notice?.rawCorruptedData).toBe('corrupted{json');
  });

  it('banner displays error and does not falsely claim success when backup fails', () => {
    showBanner('Safety backup failed (storage full). Demo data was not loaded.', 'error', true);

    const banner = document.getElementById('status-banner')!;
    expect(banner.classList.contains('error')).toBe(true);
    expect(banner.classList.contains('success')).toBe(false);
    expect(banner.textContent).toContain('Safety backup failed');
    expect(banner.textContent).not.toContain('Previous passport was backed up');
  });
});
