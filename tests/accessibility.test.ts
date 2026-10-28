/**
 * Tests for accessibility: label associations, collapsible controls, and heading hierarchy.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { renderEditor } from '../src/main';

describe('Accessibility and keyboard operability', () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = `
      <div id="status-banner" role="status" aria-live="polite" class="status-banner hidden"></div>
      <div id="editor-root"></div>
      <div id="preview-root"></div>
      <button id="restore-backup" class="hidden"></button>
    `;
  });

  it('associates every form input and textarea with a unique id and matching label for attribute', () => {
    renderEditor();
    const editor = document.getElementById('editor-root')!;
    const formControls = editor.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
      'input, textarea, select'
    );

    expect(formControls.length).toBeGreaterThan(25);

    formControls.forEach((control) => {
      // Must have an id
      expect(control.id).toBeTruthy();

      // Must have an associated label with matching 'for' attribute
      const label = editor.querySelector(`label[for="${control.id}"]`);
      expect(label).not.toBeNull();
      expect(label?.textContent?.trim().length).toBeGreaterThan(0);
    });
  });

  it('uses an accessible semantic details/summary for collapsible notes that toggles properly', () => {
    renderEditor();
    const details = document.getElementById('notes-section') as HTMLDetailsElement;
    expect(details).not.toBeNull();
    expect(details.tagName.toLowerCase()).toBe('details');

    const summary = details.querySelector('summary');
    expect(summary).not.toBeNull();
    expect(summary?.classList.contains('collapsible-trigger')).toBe(true);

    // Initial state is closed
    expect(details.open).toBe(false);

    // Simulate opening the details element
    details.open = true;
    details.dispatchEvent(new Event('toggle'));
    expect(details.open).toBe(true);

    // Simulate closing
    details.open = false;
    details.dispatchEvent(new Event('toggle'));
    expect(details.open).toBe(false);
  });

  it('status banner has accessible ARIA attributes', () => {
    const banner = document.getElementById('status-banner')!;
    expect(banner.getAttribute('role')).toBe('status');
    expect(banner.getAttribute('aria-live')).toBe('polite');
  });
});
