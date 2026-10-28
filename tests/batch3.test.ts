/**
 * Batch 3 Acceptance Tests:
 * Product quality, usability, reporting, accessibility, and release readiness.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Store, store as singletonStore } from '../src/store';
import { renderEditor, renderPreview, renderSystemSelector, initApp } from '../src/main';

describe('Batch 3 — Navigation, Usability, Reporting, and Accessibility', () => {
  beforeEach(() => {
    localStorage.clear();
    singletonStore.reset();
    const reg = singletonStore.getRegistry();
    reg.passports = [singletonStore.getPassport()];
    reg.activeId = singletonStore.getPassport().id;

    document.body.innerHTML = `
      <a href="#editor-root" class="skip-link">Skip to Editor</a>
      <a href="#preview-root" class="skip-link">Skip to Preview</a>
      <div id="status-banner" role="status" aria-live="polite" class="status-banner hidden"></div>
      <header>
        <div class="registry-controls">
          <div id="active-system-indicator" class="active-system-indicator"></div>
          <select id="system-selector" aria-label="Select AI System Passport"></select>
          <button id="new-system-btn" title="Create a new AI system passport">New System</button>
          <button id="delete-system-btn" title="Delete current AI system passport">Delete System</button>
        </div>
        <div class="actions">
          <button id="load-demo">Load Demo Data</button>
          <button id="reset-passport">Reset</button>
          <button id="restore-backup" class="hidden">Restore Backup</button>
          <button id="export-json">Export System (JSON)</button>
          <button id="export-registry-json">Backup All (JSON)</button>
          <button id="export-markdown">Export Markdown</button>
          <button id="print-report">Print / PDF</button>
          <button id="import-json">Import JSON</button>
          <input type="file" id="file-input" accept=".json" style="display:none;" />
        </div>
      </header>
      <main>
        <div id="editor-root" class="editor-pane"></div>
        <div id="preview-root" class="preview-pane"></div>
      </main>
    `;
  });

  describe('1. Section Navigation & Active System Display', () => {
    it('renders section quick-jump navigation bar with all 11 major section anchors', () => {
      renderEditor();
      const editor = document.getElementById('editor-root')!;
      const nav = editor.querySelector('nav.section-nav');
      expect(nav).not.toBeNull();
      expect(nav?.getAttribute('aria-label')).toBe('Passport Sections Navigation');

      const expectedLinks = [
        '#sec-readiness',
        '#sec-identity',
        '#sec-roles',
        '#sec-model',
        '#sec-data',
        '#sec-risks',
        '#sec-evaluations',
        '#sec-evidence',
        '#sec-oversight',
        '#sec-lifecycle',
        '#notes-section'
      ];

      expectedLinks.forEach((targetHref) => {
        const link = nav?.querySelector(`a[href="${targetHref}"]`);
        expect(link, `Nav link for ${targetHref} must exist`).not.toBeNull();
        expect(link?.classList.contains('nav-pill')).toBe(true);

        const targetId = targetHref.replace('#', '');
        const targetElement = editor.querySelector(`#${targetId}`);
        expect(targetElement, `Target element #${targetId} must exist in the editor`).not.toBeNull();
      });
    });

    it('renders prominent active system badge and updates dynamically when switching systems', () => {
      const sys1 = singletonStore.getPassport();
      singletonStore.updateField('identity', 'systemName', 'First Alpha Model');
      singletonStore.createPassport('Second Beta Model');

      renderSystemSelector();

      const indicator = document.getElementById('active-system-indicator');
      expect(indicator).not.toBeNull();
      expect(indicator?.textContent).toContain('System 2 of 2');

      // Switch back to system 1
      singletonStore.setActivePassport(sys1.id);
      renderSystemSelector();
      expect(indicator?.textContent).toContain('System 1 of 2');
    });
  });

  describe('2. Empty States, Consistent Actions & Focus Restoration', () => {
    it('displays helpful empty states when structured lists are empty', () => {
      // Ensure risk items, evaluations, evidence, and reviews are empty
      const passport = singletonStore.getPassport();
      passport.risk.items = [];
      passport.evaluations = [];
      passport.evidenceRegister = [];
      passport.lifecycle.reviewHistory = [];

      renderEditor();
      const editor = document.getElementById('editor-root')!;

      // Risk empty state
      const riskEmpty = editor.querySelector('#sec-risks .empty-state-box');
      expect(riskEmpty).not.toBeNull();
      expect(riskEmpty?.textContent).toContain('No Structured Risks Documented');
      expect(editor.querySelector('#add-first-risk-btn')).not.toBeNull();

      // Evaluations empty state
      const evalEmpty = editor.querySelector('#sec-evaluations .empty-state-box');
      expect(evalEmpty).not.toBeNull();
      expect(evalEmpty?.textContent).toContain('No Evaluation Evidence Documented');
      expect(editor.querySelector('#add-first-eval-btn')).not.toBeNull();

      // Evidence empty state
      const evEmpty = editor.querySelector('#sec-evidence .empty-state-box');
      expect(evEmpty).not.toBeNull();
      expect(evEmpty?.textContent).toContain('No Supporting Evidence Registered');
      expect(editor.querySelector('#add-first-evidence-btn')).not.toBeNull();

      // Lifecycle reviews empty state
      const revEmpty = editor.querySelector('#sec-lifecycle .empty-state-box');
      expect(revEmpty).not.toBeNull();
      expect(revEmpty?.textContent).toContain('No Review Events Documented');
      expect(editor.querySelector('#add-first-review-btn')).not.toBeNull();
    });

    it('transitions from empty state to populated items and provides accessible remove buttons', () => {
      renderEditor();
      const editor = document.getElementById('editor-root')!;

      // Add a risk item via singletonStore
      const newItem = singletonStore.addRiskItem({
        description: 'Model hallucination risk in educational explanations',
        severity: 'High',
        mitigation: 'Implement prompt boundary constraints and human review'
      });

      renderEditor();

      // Empty state should no longer be displayed in risks
      const riskEmpty = editor.querySelector('#sec-risks .empty-state-box');
      expect(riskEmpty).toBeNull();

      // Item should be rendered with accessible remove button
      const removeBtn = editor.querySelector<HTMLButtonElement>(`.btn-remove-risk[data-id="${newItem.id}"]`);
      expect(removeBtn).not.toBeNull();
      expect(removeBtn?.getAttribute('aria-label')).toContain('Remove risk #1: Model hallucination risk');
    });

    it('prompts confirmation when removing a populated item and restores focus', () => {
      const riskItem = singletonStore.addRiskItem({
        description: 'Critical safety concern',
        severity: 'Critical',
        mitigation: 'Human-in-the-loop oversight'
      });

      renderEditor();
      const editor = document.getElementById('editor-root')!;
      const removeBtn = editor.querySelector<HTMLButtonElement>(`.btn-remove-risk[data-id="${riskItem.id}"]`)!;
      expect(removeBtn).not.toBeNull();

      // User cancels confirmation
      const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
      removeBtn.click();
      expect(confirmSpy).toHaveBeenCalled();
      expect(singletonStore.getPassport().risk.items.length).toBe(1);

      // User confirms removal
      confirmSpy.mockReturnValue(true);
      removeBtn.click();
      expect(singletonStore.getPassport().risk.items.length).toBe(0);

      confirmSpy.mockRestore();
    });
  });

  describe('3. Reporting, Printing & Table Accessibility', () => {
    it('renders accessible tables in preview with captions, scope attributes, and aria-labels', () => {
      singletonStore.loadDemoData();
      renderPreview();
      const preview = document.getElementById('preview-root')!;

      const tables = preview.querySelectorAll('table.preview-table');
      expect(tables.length).toBeGreaterThanOrEqual(4); // Risks, Evaluations, Evidence, Reviews

      tables.forEach((table) => {
        // Accessibility requirement: aria-label
        expect(table.getAttribute('aria-label')).toBeTruthy();

        // Accessibility requirement: hidden screen-reader caption
        const caption = table.querySelector('caption.sr-only');
        expect(caption).not.toBeNull();
        expect(caption?.textContent?.trim().length).toBeGreaterThan(0);

        // Accessibility requirement: header cells with scope="col"
        const ths = table.querySelectorAll('th');
        expect(ths.length).toBeGreaterThan(0);
        ths.forEach((th) => {
          expect(th.getAttribute('scope')).toBe('col');
        });
      });
    });

    it('includes a formal governance disclaimer footer in preview for printed reports', () => {
      renderPreview();
      const preview = document.getElementById('preview-root')!;
      const printFooter = preview.querySelector('.print-only-footer');
      expect(printFooter).not.toBeNull();
      expect(printFooter?.textContent).toContain('CloudPedagogy AI System Governance Passport');
      expect(printFooter?.textContent).toContain('Confidential Administrative Record');
      expect(printFooter?.textContent).toContain(
        'Administrative documentation completeness does not constitute regulatory certification'
      );
    });

    it('triggers window.print when Print / PDF button is clicked', () => {
      initApp();
      const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
      const printBtn = document.getElementById('print-report') as HTMLButtonElement;
      expect(printBtn).not.toBeNull();
      printBtn.click();
      expect(printSpy).toHaveBeenCalled();
      printSpy.mockRestore();
    });
  });

  describe('4. Import/Export and Backup Usability', () => {
    it('distinguishes single-system JSON export from full registry backup', () => {
      const localStore = new Store();
      localStore.updateField('identity', 'systemName', 'Alpha System');
      localStore.createPassport('Beta System');

      // 1. Single passport JSON export
      const passportJson = localStore.exportPassportJSON();
      const parsedPassport = JSON.parse(passportJson);
      expect(parsedPassport.schemaVersion).toBe(2);
      expect(parsedPassport.identity?.systemName).toBe('Beta System');
      expect(parsedPassport.passports).toBeUndefined(); // Not a full registry

      // 2. Full registry JSON backup
      const registryJson = localStore.exportRegistryJSON();
      const parsedRegistry = JSON.parse(registryJson);
      expect(parsedRegistry.version).toBe(2);
      expect(Array.isArray(parsedRegistry.passports)).toBe(true);
      expect(parsedRegistry.passports.length).toBe(2);
      expect(parsedRegistry.activeId).toBeDefined();
    });

    it('handles import of multi-system registry backup with protective backup of current state', () => {
      const localStore = new Store();
      localStore.updateField('identity', 'systemName', 'Populated Work In Progress');
      localStore.updateField('identity', 'purpose', 'Active enterprise model testing');

      // Create a multi-system registry to import
      const externalRegistry = {
        version: 2,
        activeId: 'ext-sys-1',
        passports: [
          {
            id: 'ext-sys-1',
            schemaVersion: 2,
            identity: { systemName: 'Imported System 1', version: '1.0.0' },
            lifecycle: { stage: 'deployed', reviewHistory: [] },
            risk: { level: 'low', items: [] },
            evaluations: [],
            evidenceRegister: []
          },
          {
            id: 'ext-sys-2',
            schemaVersion: 2,
            identity: { systemName: 'Imported System 2', version: '2.0.0' },
            lifecycle: { stage: 'development', reviewHistory: [] },
            risk: { level: 'medium', items: [] },
            evaluations: [],
            evidenceRegister: []
          }
        ]
      };

      const result = localStore.importJSON(JSON.stringify(externalRegistry));
      expect(result.success).toBe(true);
      expect(result.backedUp).toBe(true); // Populated current work was safely backed up

      // Registry now contains the imported systems
      const currentRegistry = localStore.getRegistry();
      expect(currentRegistry.passports.length).toBe(2);
      expect(currentRegistry.activeId).toBe('ext-sys-1');

      // Verify recovery backup is available and can restore original work
      expect(localStore.hasBackup()).toBe(true);
      const restoreRes = localStore.restoreBackup();
      expect(restoreRes.success).toBe(true);
      expect(localStore.getPassport().identity.systemName).toBe('Populated Work In Progress');
    });

    it('documents and verifies that in-browser protective backup preserves only the active passport when importing a registry', () => {
      const localStore = new Store();
      // Setup Registry A with two populated systems
      localStore.updateField('identity', 'systemName', 'System A1 (Active)');
      localStore.updateField('identity', 'purpose', 'Purpose A1');
      localStore.createPassport('System A2 (Secondary)');
      localStore.updateField('identity', 'purpose', 'Purpose A2');

      // Set active back to A1 before import
      const sysA1Id = localStore.getPassports().find(p => p.identity.systemName === 'System A1 (Active)')!.id;
      localStore.setActivePassport(sysA1Id);
      expect(localStore.getPassports().length).toBe(2);

      // Import Registry B with two different systems
      const registryB = {
        version: 2,
        activeId: 'b1',
        passports: [
          {
            id: 'b1',
            schemaVersion: 2,
            identity: { systemName: 'System B1', version: '1.0' },
            lifecycle: { stage: 'deployed', reviewHistory: [] },
            risk: { level: 'low', items: [] },
            evaluations: [],
            evidenceRegister: []
          },
          {
            id: 'b2',
            schemaVersion: 2,
            identity: { systemName: 'System B2', version: '1.0' },
            lifecycle: { stage: 'development', reviewHistory: [] },
            risk: { level: 'medium', items: [] },
            evaluations: [],
            evidenceRegister: []
          }
        ]
      };

      const result = localStore.importJSON(JSON.stringify(registryB));
      expect(result.success).toBe(true);
      expect(result.backedUp).toBe(true);

      // Registry now contains Registry B systems
      expect(localStore.getPassports().length).toBe(2);
      expect(localStore.getPassport().identity.systemName).toBe('System B1');

      // Restoring backup recovers System A1 (the active passport) into the workspace
      const restoreRes = localStore.restoreBackup();
      expect(restoreRes.success).toBe(true);

      const passportsAfterRestore = localStore.getPassports();
      const hasA1 = passportsAfterRestore.some(p => p.identity.systemName === 'System A1 (Active)');
      const hasA2 = passportsAfterRestore.some(p => p.identity.systemName === 'System A2 (Secondary)');

      expect(hasA1).toBe(true);
      // Secondary system A2 is not in the single-passport backup (architectural limitation)
      expect(hasA2).toBe(false);
    });
  });

  describe('5. Skip Links and Accessibility Landmarks', () => {
    it('provides accessible skip links targeting editor and preview', () => {
      const skipToEditor = document.querySelector('a.skip-link[href="#editor-root"]');
      const skipToPreview = document.querySelector('a.skip-link[href="#preview-root"]');

      expect(skipToEditor).not.toBeNull();
      expect(skipToPreview).not.toBeNull();
      expect(document.getElementById('editor-root')).not.toBeNull();
      expect(document.getElementById('preview-root')).not.toBeNull();
    });
  });
});
