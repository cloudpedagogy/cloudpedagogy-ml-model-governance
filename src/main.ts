import './style.css';
import { store } from './store';
import { generateMarkdown } from './markdown';
import type { GovernancePassport } from './types';

// Governance Passport system
// Local-first, inspectable, lifecycle-based AI governance record

const editorRoot = document.getElementById('editor-root')!;
const previewRoot = document.getElementById('preview-root')!;
const fileInput = document.getElementById('file-input') as HTMLInputElement;

function renderEditor() {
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
        <label>Approval Status</label>
        <select data-section="governance" data-field="approvalStatus">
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

    <div class="section-card collapsible collapsed" id="notes-section">
      <div class="collapsible-trigger" onclick="document.getElementById('notes-section').classList.toggle('collapsed')">
        <h2>Capability & Governance Notes (Optional)</h2>
      </div>
      <div class="collapsible-content">
        ${renderField(null, 'capabilityNotes', 'Capability Notes', passport.capabilityNotes || '', true)}
        ${renderField(null, 'governanceNotes', 'Governance Notes', passport.governanceNotes || '', true)}
      </div>
    </div>
  `;

  // Attach listeners
  editorRoot.querySelectorAll('input, textarea, select').forEach(el => {
    el.addEventListener('input', (e) => {
      const target = e.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
      const section = target.dataset.section as keyof GovernancePassport | null;
      const field = target.dataset.field!;
      const value = target.value;

      if (section) {
        store.updateSection(section, { [field]: value });
      } else {
        store.updatePassport({ [field]: value });
      }
    });
  });
}

function renderField(section: string | null, field: string, label: string, value: string, isTextarea = false, type = 'text') {
  const dataSection = section ? `data-section="${section}"` : '';
  const input = isTextarea 
    ? `<textarea ${dataSection} data-field="${field}">${value}</textarea>`
    : `<input type="${type}" ${dataSection} data-field="${field}" value="${value}" />`;
  
  return `
    <div class="field-group">
      <label>${label}</label>
      ${input}
    </div>
  `;
}

function renderPreview() {
  const passport = store.getPassport();
  
  previewRoot.innerHTML = `
    <div class="preview-header">
      <h1>AI System Governance Passport</h1>
      <div class="preview-meta">
        ID: ${passport.id} | Created: ${new Date(passport.createdAt).toLocaleDateString()} | Updated: ${new Date(passport.updatedAt).toLocaleDateString()}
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
      { label: 'Last Review Date', value: passport.lifecycle.lastReviewDate },
      { label: 'Next Review Date', value: passport.lifecycle.nextReviewDate },
      { label: 'Changes', value: passport.lifecycle.changes },
      { label: 'Incidents', value: passport.lifecycle.incidents },
      { label: 'Retirement Plan', value: passport.lifecycle.retirementPlan },
    ])}

    ${(passport.capabilityNotes || passport.governanceNotes) ? `
      <div class="preview-section">
        <h3>Capability & Governance Notes</h3>
        ${passport.capabilityNotes ? `
          <div class="preview-item">
            <div class="preview-label">Capability Notes</div>
            <div class="preview-value">${passport.capabilityNotes}</div>
          </div>
        ` : ''}
        ${passport.governanceNotes ? `
          <div class="preview-item">
            <div class="preview-label">Governance Notes</div>
            <div class="preview-value">${passport.governanceNotes}</div>
          </div>
        ` : ''}
      </div>
    ` : ''}
  `;
}

function renderPreviewSection(title: string, fields: { label: string, value: string }[]) {
  const content = fields.map(f => `
    <div class="preview-item">
      <div class="preview-label">${f.label}</div>
      <div class="preview-value">${f.value || '—'}</div>
    </div>
  `).join('');
  
  return `
    <div class="preview-section">
      <h3>${title}</h3>
      <div class="preview-grid">
        ${content}
      </div>
    </div>
  `;
}

// Initial Render
store.subscribe(() => {
  renderEditor();
  renderPreview();
});

renderEditor();
renderPreview();

// Event Listeners for Header Actions
document.getElementById('load-demo')!.onclick = () => store.loadDemoData();
document.getElementById('reset-passport')!.onclick = () => {
  if (confirm('Are you sure you want to reset the passport? All unsaved data will be lost.')) {
    store.reset();
  }
};

document.getElementById('export-json')!.onclick = () => {
  const passport = store.getPassport();
  const blob = new Blob([JSON.stringify(passport, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `governance-passport-${passport.identity.systemName.toLowerCase().replace(/\s+/g, '-') || 'export'}.json`;
  a.click();
};

document.getElementById('export-markdown')!.onclick = () => {
  const passport = store.getPassport();
  const md = generateMarkdown(passport);
  const blob = new Blob([md], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `governance-passport-${passport.identity.systemName.toLowerCase().replace(/\s+/g, '-') || 'export'}.md`;
  a.click();
};

document.getElementById('import-json')!.onclick = () => fileInput.click();

fileInput.onchange = (e) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = (re) => {
      const content = re.target?.result as string;
      store.importJSON(content);
    };
    reader.readAsText(file);
  }
};
