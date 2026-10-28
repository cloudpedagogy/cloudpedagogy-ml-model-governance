import './style.css';
import { store } from './store';
import { generateMarkdown } from './markdown';
import {
  escapeHtmlAttr,
  escapeHtmlText,
  safeFormatDate,
  sanitizeFilename,
} from './security';
import { isPassportPopulated } from './validation';
import type { GovernancePassport, StoreEvent } from './types';

// Track collapsible state across full re-renders
let notesSectionOpen = false;
let bannerTimeout: ReturnType<typeof setTimeout> | null = null;

export function showBanner(
  message: string,
  type: 'info' | 'warning' | 'error' | 'success' = 'info',
  persistent = false
): void {
  const statusBanner = document.getElementById('status-banner');
  if (!statusBanner) return;

  if (bannerTimeout) {
    clearTimeout(bannerTimeout);
    bannerTimeout = null;
  }

  statusBanner.setAttribute('role', 'status');
  statusBanner.setAttribute('aria-live', 'polite');
  statusBanner.className = `status-banner ${type}`;
  statusBanner.innerHTML = `
    <span>${escapeHtmlText(message)}</span>
    <button type="button" id="dismiss-banner" aria-label="Dismiss message">Dismiss</button>
  `;
  statusBanner.classList.remove('hidden');

  document.getElementById('dismiss-banner')?.addEventListener('click', () => {
    statusBanner.classList.add('hidden');
  });

  if (!persistent) {
    bannerTimeout = setTimeout(() => {
      statusBanner.classList.add('hidden');
    }, 5000);
  }
}

export function updateBackupButtonVisibility(): void {
  const restoreBackupBtn = document.getElementById('restore-backup') as HTMLButtonElement | null;
  if (restoreBackupBtn) {
    if (store.hasBackup()) {
      restoreBackupBtn.classList.remove('hidden');
    } else {
      restoreBackupBtn.classList.add('hidden');
    }
  }
}

function renderField(
  section: string | null,
  field: string,
  label: string,
  value: string,
  isTextarea = false,
  type = 'text'
): string {
  const dataSection = section ? `data-section="${escapeHtmlAttr(section)}"` : '';
  const id = `field-${section || 'root'}-${field}`;
  const safeVal = value || '';

  const inputHtml = isTextarea
    ? `<textarea id="${id}" ${dataSection} data-field="${escapeHtmlAttr(field)}">${escapeHtmlText(safeVal)}</textarea>`
    : `<input id="${id}" type="${escapeHtmlAttr(type)}" ${dataSection} data-field="${escapeHtmlAttr(field)}" value="${escapeHtmlAttr(safeVal)}" />`;

  return `
    <div class="field-group">
      <label for="${id}">${escapeHtmlText(label)}</label>
      ${inputHtml}
    </div>
  `;
}

export function renderEditor(target?: HTMLElement | null): void {
  const editorRoot = target || document.getElementById('editor-root');
  if (!editorRoot) return;

  const passport = store.getPassport();

  editorRoot.innerHTML = `
    <div class="section-card">
      <h2>System Identity</h2>
      ${renderField('identity', 'systemName', 'System Name', passport.identity.systemName)}
      ${renderField('identity', 'owner', 'Owner', passport.identity.owner)}
      ${renderField('identity', 'purpose', 'Purpose', passport.identity.purpose, true)}
      ${renderField('identity', 'intendedUsers', 'Intended Users', passport.identity.intendedUsers)}
      ${renderField('identity', 'allowedUse', 'Allowed Use', passport.identity.allowedUse, true)}
      ${renderField('identity', 'disallowedUse', 'Disallowed Use', passport.identity.disallowedUse, true)}
    </div>

    <div class="section-card">
      <h2>Model Details / Model Card</h2>
      ${renderField('model', 'modelType', 'Model Type', passport.model.modelType)}
      ${renderField('model', 'provider', 'Provider', passport.model.provider)}
      ${renderField('model', 'version', 'Version', passport.model.version)}
      ${renderField('model', 'performanceNotes', 'Performance Notes', passport.model.performanceNotes, true)}
      ${renderField('model', 'limitations', 'Limitations', passport.model.limitations, true)}
      ${renderField('model', 'safetyNotes', 'Safety Notes', passport.model.safetyNotes, true)}
      ${renderField('model', 'transparencyNotes', 'Transparency Notes', passport.model.transparencyNotes, true)}
    </div>

    <div class="section-card">
      <h2>Data Context / Data Card</h2>
      ${renderField('data', 'sources', 'Data Sources', passport.data.sources, true)}
      ${renderField('data', 'sensitivity', 'Sensitivity', passport.data.sensitivity)}
      ${renderField('data', 'provenance', 'Provenance', passport.data.provenance, true)}
      ${renderField('data', 'biasRisks', 'Bias Risks', passport.data.biasRisks, true)}
      ${renderField('data', 'dataQualityNotes', 'Data Quality Notes', passport.data.dataQualityNotes, true)}
      ${renderField('data', 'privacyNotes', 'Privacy Notes', passport.data.privacyNotes, true)}
    </div>

    <div class="section-card">
      <h2>Risk and Impact</h2>
      ${renderField('risk', 'biasFairness', 'Bias and Fairness', passport.risk.biasFairness, true)}
      ${renderField('risk', 'privacy', 'Privacy', passport.risk.privacy, true)}
      ${renderField('risk', 'safety', 'Safety', passport.risk.safety, true)}
      ${renderField('risk', 'misuse', 'Misuse', passport.risk.misuse, true)}
      ${renderField('risk', 'overReliance', 'Over-reliance', passport.risk.overReliance, true)}
      ${renderField('risk', 'systemDrift', 'System Drift', passport.risk.systemDrift, true)}
      ${renderField('risk', 'impactedGroups', 'Impacted Groups', passport.risk.impactedGroups, true)}
      ${renderField('risk', 'mitigations', 'Mitigations', passport.risk.mitigations, true)}
    </div>

    <div class="section-card">
      <h2>Governance and Oversight</h2>
      ${renderField('governance', 'humanOversight', 'Human Oversight', passport.governance.humanOversight, true)}
      ${renderField('governance', 'decisionBoundaries', 'Decision Boundaries', passport.governance.decisionBoundaries, true)}
      ${renderField('governance', 'escalationRules', 'Escalation Rules', passport.governance.escalationRules, true)}
      ${renderField('governance', 'accountabilityOwner', 'Accountability Owner', passport.governance.accountabilityOwner)}
      <div class="field-group">
        <label for="field-governance-approvalStatus">Approval Status</label>
        <select id="field-governance-approvalStatus" data-section="governance" data-field="approvalStatus">
          <option value="Draft" ${passport.governance.approvalStatus === 'Draft' ? 'selected' : ''}>Draft</option>
          <option value="Under Review" ${passport.governance.approvalStatus === 'Under Review' ? 'selected' : ''}>Under Review</option>
          <option value="Approved" ${passport.governance.approvalStatus === 'Approved' ? 'selected' : ''}>Approved</option>
          <option value="Needs Revision" ${passport.governance.approvalStatus === 'Needs Revision' ? 'selected' : ''}>Needs Revision</option>
          <option value="Retired" ${passport.governance.approvalStatus === 'Retired' ? 'selected' : ''}>Retired</option>
        </select>
      </div>
      ${renderField('governance', 'reviewFrequency', 'Review Frequency', passport.governance.reviewFrequency)}
    </div>

    <div class="section-card">
      <h2>Lifecycle and Review</h2>
      ${renderField('lifecycle', 'lastReviewDate', 'Last Review Date', passport.lifecycle.lastReviewDate, false, 'date')}
      ${renderField('lifecycle', 'nextReviewDate', 'Next Review Date', passport.lifecycle.nextReviewDate, false, 'date')}
      ${renderField('lifecycle', 'changes', 'Changes', passport.lifecycle.changes, true)}
      ${renderField('lifecycle', 'incidents', 'Incidents', passport.lifecycle.incidents, true)}
      ${renderField('lifecycle', 'retirementPlan', 'Retirement Plan', passport.lifecycle.retirementPlan, true)}
    </div>

    <details class="section-card" id="notes-section" ${notesSectionOpen ? 'open' : ''}>
      <summary class="collapsible-trigger">
        <h2>Capability & Governance Notes (Optional)</h2>
      </summary>
      <div class="collapsible-content">
        ${renderField(null, 'capabilityNotes', 'Capability Notes', passport.capabilityNotes || '', true)}
        ${renderField(null, 'governanceNotes', 'Governance Notes', passport.governanceNotes || '', true)}
      </div>
    </details>
  `;

  // Track details open/close state
  const notesDetails = editorRoot.querySelector('#notes-section') as HTMLDetailsElement | null;
  notesDetails?.addEventListener('toggle', () => {
    notesSectionOpen = notesDetails.open;
  });

  // Attach input listeners
  editorRoot.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
    'input, textarea, select'
  ).forEach(el => {
    el.addEventListener('input', (e) => {
      const target = e.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
      const section = (target.dataset.section as keyof GovernancePassport) || null;
      const field = target.dataset.field!;
      const value = target.value;

      store.updateField(section, field, value);
    });
  });
}

function renderPreviewSection(title: string, fields: { label: string; value: string }[]): string {
  const content = fields
    .map(
      f => `
    <div class="preview-item">
      <div class="preview-label">${escapeHtmlText(f.label)}</div>
      <div class="preview-value">${f.value ? escapeHtmlText(f.value) : '—'}</div>
    </div>
  `
    )
    .join('');

  return `
    <div class="preview-section">
      <h3>${escapeHtmlText(title)}</h3>
      <div class="preview-grid">
        ${content}
      </div>
    </div>
  `;
}

export function renderPreview(target?: HTMLElement | null): void {
  const previewRoot = target || document.getElementById('preview-root');
  if (!previewRoot) return;

  const passport = store.getPassport();

  previewRoot.innerHTML = `
    <div class="preview-header">
      <h1>AI System Governance Passport</h1>
      <div class="preview-meta">
        ID: ${escapeHtmlText(passport.id)} | Created: ${escapeHtmlText(safeFormatDate(passport.createdAt))} | Updated: ${escapeHtmlText(safeFormatDate(passport.updatedAt))}
      </div>
    </div>

    ${renderPreviewSection('System Identity', [
      { label: 'System Name', value: passport.identity.systemName },
      { label: 'Owner', value: passport.identity.owner },
      { label: 'Purpose', value: passport.identity.purpose },
      { label: 'Intended Users', value: passport.identity.intendedUsers },
      { label: 'Allowed Use', value: passport.identity.allowedUse },
      { label: 'Disallowed Use', value: passport.identity.disallowedUse },
    ])}

    ${renderPreviewSection('Model Details', [
      { label: 'Model Type', value: passport.model.modelType },
      { label: 'Provider', value: passport.model.provider },
      { label: 'Version', value: passport.model.version },
      { label: 'Performance Notes', value: passport.model.performanceNotes },
      { label: 'Limitations', value: passport.model.limitations },
      { label: 'Safety Notes', value: passport.model.safetyNotes },
      { label: 'Transparency Notes', value: passport.model.transparencyNotes },
    ])}

    ${renderPreviewSection('Data Context', [
      { label: 'Sources', value: passport.data.sources },
      { label: 'Sensitivity', value: passport.data.sensitivity },
      { label: 'Provenance', value: passport.data.provenance },
      { label: 'Bias Risks', value: passport.data.biasRisks },
      { label: 'Data Quality Notes', value: passport.data.dataQualityNotes },
      { label: 'Privacy Notes', value: passport.data.privacyNotes },
    ])}

    ${renderPreviewSection('Risk and Impact', [
      { label: 'Bias and Fairness', value: passport.risk.biasFairness },
      { label: 'Privacy', value: passport.risk.privacy },
      { label: 'Safety', value: passport.risk.safety },
      { label: 'Misuse', value: passport.risk.misuse },
      { label: 'Over-reliance', value: passport.risk.overReliance },
      { label: 'System Drift', value: passport.risk.systemDrift },
      { label: 'Impacted Groups', value: passport.risk.impactedGroups },
      { label: 'Mitigations', value: passport.risk.mitigations },
    ])}

    ${renderPreviewSection('Governance and Oversight', [
      { label: 'Human Oversight', value: passport.governance.humanOversight },
      { label: 'Decision Boundaries', value: passport.governance.decisionBoundaries },
      { label: 'Escalation Rules', value: passport.governance.escalationRules },
      { label: 'Accountability Owner', value: passport.governance.accountabilityOwner },
      { label: 'Approval Status', value: passport.governance.approvalStatus },
      { label: 'Review Frequency', value: passport.governance.reviewFrequency },
    ])}

    ${renderPreviewSection('Lifecycle and Review', [
      { label: 'Last Review Date', value: safeFormatDate(passport.lifecycle.lastReviewDate) },
      { label: 'Next Review Date', value: safeFormatDate(passport.lifecycle.nextReviewDate) },
      { label: 'Changes', value: passport.lifecycle.changes },
      { label: 'Incidents', value: passport.lifecycle.incidents },
      { label: 'Retirement Plan', value: passport.lifecycle.retirementPlan },
    ])}

    ${(passport.capabilityNotes || passport.governanceNotes)
      ? `
      <div class="preview-section">
        <h3>Capability & Governance Notes</h3>
        ${passport.capabilityNotes
          ? `
          <div class="preview-item">
            <div class="preview-label">Capability Notes</div>
            <div class="preview-value">${escapeHtmlText(passport.capabilityNotes)}</div>
          </div>
        `
          : ''}
        ${passport.governanceNotes
          ? `
          <div class="preview-item">
            <div class="preview-label">Governance Notes</div>
            <div class="preview-value">${escapeHtmlText(passport.governanceNotes)}</div>
          </div>
        `
          : ''}
      </div>
    `
      : ''}
  `;
}

export function initApp(): void {
  const editorRoot = document.getElementById('editor-root');
  const previewRoot = document.getElementById('preview-root');
  if (!editorRoot || !previewRoot) return;

  const fileInput = document.getElementById('file-input') as HTMLInputElement | null;
  const restoreBackupBtn = document.getElementById('restore-backup') as HTMLButtonElement | null;

  // Subscribe to store updates
  store.subscribe((event: StoreEvent) => {
    if (event.type === 'field-update') {
      // Only update preview when user is typing! Active input is untouched!
      renderPreview();
    } else if (event.type === 'full-replace') {
      // Re-render both editor and preview on external full replace
      renderEditor();
      renderPreview();
      updateBackupButtonVisibility();
    } else if (event.type === 'storage-error') {
      if (event.message) {
        showBanner(event.message, 'warning', true);
      }
    } else if (event.type === 'backup-changed') {
      updateBackupButtonVisibility();
    }
  });

  // Initial Render
  renderEditor();
  renderPreview();
  updateBackupButtonVisibility();

  // Check for startup notices (e.g. corrupted storage recovery)
  const corruptedNotice = store.getCorruptedNotice();
  if (corruptedNotice) {
    showBanner(corruptedNotice.message, 'warning', true);
  }

  // Event Listeners for Header Actions
  document.getElementById('load-demo')?.addEventListener('click', () => {
    const current = store.getPassport();
    if (isPassportPopulated(current)) {
      const ok = window.confirm(
        'Loading demo data will replace the current passport. Your current passport will be saved to a local backup. Continue?'
      );
      if (!ok) return;
    }
    const result = store.loadDemoData();
    if (result.success) {
      const msg = result.backedUp
        ? 'Demo data loaded. Previous passport was backed up.'
        : 'Demo data loaded.';
      showBanner(msg, 'success');
    } else {
      showBanner(result.error || 'Failed to load demo data.', 'error', true);
    }
  });

  document.getElementById('reset-passport')?.addEventListener('click', () => {
    const current = store.getPassport();
    if (isPassportPopulated(current)) {
      const ok = window.confirm(
        'Are you sure you want to reset the passport? A backup of your current passport will be preserved.'
      );
      if (!ok) return;
    }
    const result = store.reset();
    if (result.success) {
      const msg = result.backedUp
        ? 'Passport reset to default. Previous passport was backed up.'
        : 'Passport reset to default.';
      showBanner(msg, 'info');
    } else {
      showBanner(result.error || 'Failed to reset passport.', 'error', true);
    }
  });

  restoreBackupBtn?.addEventListener('click', () => {
    const ok = window.confirm('Restore your previously backed-up passport? This will replace the active passport.');
    if (ok) {
      const res = store.restoreBackup();
      if (res.success) {
        showBanner(res.message, 'success');
      } else {
        showBanner(res.message, 'error');
      }
    }
  });

  document.getElementById('export-json')?.addEventListener('click', () => {
    const passport = store.getPassport();
    const rawJson = JSON.stringify(passport, null, 2);
    const blob = new Blob([rawJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = sanitizeFilename(passport.identity?.systemName || 'export', 'json');
    a.click();
    URL.revokeObjectURL(url);
    showBanner('Passport exported as JSON.', 'success');
  });

  document.getElementById('export-markdown')?.addEventListener('click', () => {
    const passport = store.getPassport();
    const md = generateMarkdown(passport);
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = sanitizeFilename(passport.identity?.systemName || 'export', 'md');
    a.click();
    URL.revokeObjectURL(url);
    showBanner('Passport exported as Markdown.', 'success');
  });

  document.getElementById('import-json')?.addEventListener('click', () => {
    if (fileInput) {
      fileInput.value = '';
      fileInput.click();
    }
  });

  fileInput?.addEventListener('change', (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (re) => {
      const content = re.target?.result as string;
      const current = store.getPassport();

      if (isPassportPopulated(current)) {
        const ok = window.confirm(
          'Importing this file will replace the current passport. Your current passport will be saved to a local backup. Continue?'
        );
        if (!ok) return;
      }

      const result = store.importJSON(content);
      if (result.success) {
        const backupNote = result.backedUp ? ' Previous passport was backed up.' : '';
        const msg = result.warnings.length > 0
          ? `Imported successfully with notes: ${result.warnings.join(' ')}${backupNote}`
          : `Passport JSON imported successfully.${backupNote}`;
        showBanner(msg, 'success');
      } else {
        showBanner(`Import failed: ${result.errors.join('; ')}`, 'error', true);
      }
    };
    reader.onerror = () => {
      showBanner('Failed to read the selected file.', 'error');
    };
    reader.readAsText(file);
  });
}

// Auto-initialize if DOM is ready
if (typeof document !== 'undefined' && document.getElementById('editor-root')) {
  initApp();
}
