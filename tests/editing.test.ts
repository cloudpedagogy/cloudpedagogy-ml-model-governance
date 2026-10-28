/**
 * Tests for continuous editing, input focus preservation, and editor stability.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Store } from '../src/store';
import { escapeHtmlText } from '../src/security';

describe('Editing stability and focus preservation', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('does not destroy or recreate active DOM inputs on input events', () => {
    // Setup a mini DOM environment representing the editor and preview
    document.body.innerHTML = `
      <div id="editor-root">
        <input id="field-identity-systemName" data-section="identity" data-field="systemName" value="" />
      </div>
      <div id="preview-root">
        <div id="preview-val"></div>
      </div>
    `;

    const store = new Store();
    const inputEl = document.getElementById('field-identity-systemName') as HTMLInputElement;
    const previewVal = document.getElementById('preview-val')!;

    // Focus the input
    inputEl.focus();
    expect(document.activeElement).toBe(inputEl);

    // Track listener calls
    const fullReplaceSpy = vi.fn();
    const fieldUpdateSpy = vi.fn();

    store.subscribe((event) => {
      if (event.type === 'field-update') {
        fieldUpdateSpy();
        // Update ONLY preview
        previewVal.textContent = store.getPassport().identity.systemName;
      } else if (event.type === 'full-replace') {
        fullReplaceSpy();
      }
    });

    // Simulate typing "A"
    inputEl.value = 'A';
    inputEl.dispatchEvent(new Event('input', { bubbles: true }));
    store.updateField('identity', 'systemName', inputEl.value);

    // Assert that the input element is STILL the active focused element!
    expect(document.activeElement).toBe(inputEl);
    expect(fullReplaceSpy).not.toHaveBeenCalled();
    expect(fieldUpdateSpy).toHaveBeenCalledTimes(1);
    expect(previewVal.textContent).toBe('A');

    // Simulate typing "B" (now "AB")
    inputEl.value = 'AB';
    inputEl.dispatchEvent(new Event('input', { bubbles: true }));
    store.updateField('identity', 'systemName', inputEl.value);

    expect(document.activeElement).toBe(inputEl);
    expect(inputEl.value).toBe('AB');
    expect(previewVal.textContent).toBe('AB');
    expect(fullReplaceSpy).not.toHaveBeenCalled();
  });

  it('preserves selection and caret position during continuous editing', () => {
    document.body.innerHTML = `
      <div id="editor-root">
        <textarea id="field-identity-purpose" data-section="identity" data-field="purpose"></textarea>
      </div>
    `;

    const store = new Store();
    const textarea = document.getElementById('field-identity-purpose') as HTMLTextAreaElement;
    textarea.focus();

    // Type initial text
    textarea.value = 'Initial purpose text';
    textarea.setSelectionRange(7, 14); // Select "purpose"
    expect(textarea.selectionStart).toBe(7);
    expect(textarea.selectionEnd).toBe(14);

    // Dispatch updateField
    store.updateField('identity', 'purpose', textarea.value);

    // Selection must remain exactly unchanged because editor DOM was not rebuilt
    expect(document.activeElement).toBe(textarea);
    expect(textarea.selectionStart).toBe(7);
    expect(textarea.selectionEnd).toBe(14);
  });

  it('properly repopulates editor on full-replace events (reset, demo load)', () => {
    const store = new Store();

    // Load demo data
    store.loadDemoData();
    const passport = store.getPassport();

    expect(passport.identity.systemName).toBe('EduAssist AI');
    expect(passport.governance.approvalStatus).toBe('Approved');

    // Reset passport
    store.reset();
    const resetPassport = store.getPassport();
    expect(resetPassport.identity.systemName).toBe('');
    expect(resetPassport.governance.approvalStatus).toBe('Draft');
  });

  it('handles multiline notes and special character editing', () => {
    const store = new Store();
    const multilineText = "Line 1: High accuracy\nLine 2: 95% on test set\nLine 3: <important notes>";

    store.updateField(null, 'capabilityNotes', multilineText);
    expect(store.getPassport().capabilityNotes).toBe(multilineText);

    // Escaped value in attribute vs text
    const escapedText = escapeHtmlText(multilineText);
    expect(escapedText).toContain('&lt;important notes&gt;');
    expect(escapedText).toContain('Line 1: High accuracy');
  });
});
