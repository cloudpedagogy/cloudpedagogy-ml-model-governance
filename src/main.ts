import './style.css';
import { store } from './store';
import { generateMarkdown } from './markdown';
import {
  escapeHtmlAttr,
  escapeHtmlText,
  safeFormatDate,
  sanitizeFilename,
  sanitizeUrl,
} from './security';
import { isPassportPopulated, assessApprovalReadiness } from './validation';
import {
  RISK_SEVERITIES,
  RISK_LIKELIHOODS,
  RISK_DISPOSITIONS,
  EVALUATION_OUTCOMES,
  EVIDENCE_TYPES,
  APPROVAL_STATUSES,
  type GovernancePassport,
  type StoreEvent,
} from './types';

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

export function renderSystemSelector(): void {
  const selector = document.getElementById('system-selector') as HTMLSelectElement | null;
  if (!selector) return;

  const passports = store.getPassports();
  const activeId = store.getActiveId();

  selector.innerHTML = passports
    .map(p => {
      const name = p.identity?.systemName?.trim() || 'Untitled AI System';
      const shortId = p.id.slice(0, 8);
      const isSelected = p.id === activeId ? 'selected' : '';
      return `<option value="${escapeHtmlAttr(p.id)}" ${isSelected}>${escapeHtmlText(name)} (${escapeHtmlText(shortId)})</option>`;
    })
    .join('');
}

function renderField(
  section: string | null,
  field: string,
  label: string,
  value: string,
  isTextarea = false,
  type = 'text',
  subSection?: string
): string {
  const dataSection = section ? `data-section="${escapeHtmlAttr(section)}"` : '';
  const dataSub = subSection ? `data-sub="${escapeHtmlAttr(subSection)}"` : '';
  const idPrefix = subSection ? `field-${section}-${subSection}-${field}` : `field-${section || 'root'}-${field}`;
  const safeVal = value || '';

  const inputHtml = isTextarea
    ? `<textarea id="${idPrefix}" ${dataSection} ${dataSub} data-field="${escapeHtmlAttr(field)}">${escapeHtmlText(safeVal)}</textarea>`
    : `<input id="${idPrefix}" type="${escapeHtmlAttr(type)}" ${dataSection} ${dataSub} data-field="${escapeHtmlAttr(field)}" value="${escapeHtmlAttr(safeVal)}" />`;

  return `
    <div class="field-group">
      <label for="${idPrefix}">${escapeHtmlText(label)}</label>
      ${inputHtml}
    </div>
  `;
}

export function renderEditor(target?: HTMLElement | null): void {
  const editorRoot = target || document.getElementById('editor-root');
  if (!editorRoot) return;

  const passport = store.getPassport();
  const readiness = assessApprovalReadiness(passport);

  // Render Risk Cards
  const riskItemsHtml = (passport.risk?.items || [])
    .map((item, idx) => {
      const idPrefix = `risk-${idx}-${item.id}`;
      return `
      <div class="item-card" data-item-id="${escapeHtmlAttr(item.id)}">
        <div class="item-card-header">
          <span class="item-card-title">Risk #${idx + 1}: ${item.description ? escapeHtmlText(item.description.slice(0, 40)) : 'New Risk'}</span>
          <button type="button" class="btn-danger btn-remove-risk" data-id="${escapeHtmlAttr(item.id)}">Remove</button>
        </div>
        <div class="field-group">
          <label for="${idPrefix}-desc">Risk / Failure Mode Description</label>
          <textarea id="${idPrefix}-desc" data-list="risk-item" data-id="${escapeHtmlAttr(item.id)}" data-field="description">${escapeHtmlText(item.description)}</textarea>
        </div>
        <div class="grid-3">
          <div class="field-group">
            <label for="${idPrefix}-severity">Impact Severity</label>
            <select id="${idPrefix}-severity" data-list="risk-item" data-id="${escapeHtmlAttr(item.id)}" data-field="severity">
              ${RISK_SEVERITIES.map(s => `<option value="${escapeHtmlAttr(s)}" ${item.severity === s ? 'selected' : ''}>${escapeHtmlText(s)}</option>`).join('')}
            </select>
          </div>
          <div class="field-group">
            <label for="${idPrefix}-likelihood">Likelihood</label>
            <select id="${idPrefix}-likelihood" data-list="risk-item" data-id="${escapeHtmlAttr(item.id)}" data-field="likelihood">
              ${RISK_LIKELIHOODS.map(l => `<option value="${escapeHtmlAttr(l)}" ${item.likelihood === l ? 'selected' : ''}>${escapeHtmlText(l)}</option>`).join('')}
            </select>
          </div>
          <div class="field-group">
            <label for="${idPrefix}-residual">Residual Risk</label>
            <select id="${idPrefix}-residual" data-list="risk-item" data-id="${escapeHtmlAttr(item.id)}" data-field="residualRisk">
              ${RISK_DISPOSITIONS.map(d => `<option value="${escapeHtmlAttr(d)}" ${item.residualRisk === d ? 'selected' : ''}>${escapeHtmlText(d)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="field-group">
          <label for="${idPrefix}-mitigation">Mitigation / Safeguard Control</label>
          <textarea id="${idPrefix}-mitigation" data-list="risk-item" data-id="${escapeHtmlAttr(item.id)}" data-field="mitigation">${escapeHtmlText(item.mitigation)}</textarea>
        </div>
        <div class="field-group">
          <label for="${idPrefix}-ref">Separate Risk Assessment Ref (Optional)</label>
          <input id="${idPrefix}-ref" type="text" data-list="risk-item" data-id="${escapeHtmlAttr(item.id)}" data-field="riskAssessmentRef" value="${escapeHtmlAttr(item.riskAssessmentRef || '')}" placeholder="e.g. RISK-SCAN-2024-03 or document ID" />
        </div>
      </div>
    `;
    })
    .join('');

  // Render Evaluation Cards
  const evalItemsHtml = (passport.evaluations || [])
    .map((ev, idx) => {
      const idPrefix = `eval-${idx}-${ev.id}`;
      return `
      <div class="item-card" data-item-id="${escapeHtmlAttr(ev.id)}">
        <div class="item-card-header">
          <span class="item-card-title">Evaluation #${idx + 1}: ${ev.metricName ? escapeHtmlText(ev.metricName) : 'New Evaluation'}</span>
          <button type="button" class="btn-danger btn-remove-eval" data-id="${escapeHtmlAttr(ev.id)}">Remove</button>
        </div>
        <div class="grid-2">
          <div class="field-group">
            <label for="${idPrefix}-name">Evaluation or Metric Name</label>
            <input id="${idPrefix}-name" type="text" data-list="eval-item" data-id="${escapeHtmlAttr(ev.id)}" data-field="metricName" value="${escapeHtmlAttr(ev.metricName)}" />
          </div>
          <div class="field-group">
            <label for="${idPrefix}-context">Context or Dataset</label>
            <input id="${idPrefix}-context" type="text" data-list="eval-item" data-id="${escapeHtmlAttr(ev.id)}" data-field="datasetOrContext" value="${escapeHtmlAttr(ev.datasetOrContext)}" />
          </div>
        </div>
        <div class="grid-2">
          <div class="field-group">
            <label for="${idPrefix}-observed">Observed Result (Quantitative or Qualitative)</label>
            <input id="${idPrefix}-observed" type="text" data-list="eval-item" data-id="${escapeHtmlAttr(ev.id)}" data-field="observedResult" value="${escapeHtmlAttr(ev.observedResult)}" />
          </div>
          <div class="field-group">
            <label for="${idPrefix}-target">Target or Acceptance Criterion</label>
            <input id="${idPrefix}-target" type="text" data-list="eval-item" data-id="${escapeHtmlAttr(ev.id)}" data-field="targetCriterion" value="${escapeHtmlAttr(ev.targetCriterion)}" />
          </div>
        </div>
        <div class="grid-2">
          <div class="field-group">
            <label for="${idPrefix}-date">Evaluation Date</label>
            <input id="${idPrefix}-date" type="date" data-list="eval-item" data-id="${escapeHtmlAttr(ev.id)}" data-field="evaluationDate" value="${escapeHtmlAttr(ev.evaluationDate)}" />
          </div>
          <div class="field-group">
            <label for="${idPrefix}-outcome">Outcome / Interpretation</label>
            <select id="${idPrefix}-outcome" data-list="eval-item" data-id="${escapeHtmlAttr(ev.id)}" data-field="outcome">
              ${EVALUATION_OUTCOMES.map(o => `<option value="${escapeHtmlAttr(o)}" ${ev.outcome === o ? 'selected' : ''}>${escapeHtmlText(o)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="field-group">
          <label for="${idPrefix}-ref">Supporting Reference / Report</label>
          <input id="${idPrefix}-ref" type="text" data-list="eval-item" data-id="${escapeHtmlAttr(ev.id)}" data-field="supportingReference" value="${escapeHtmlAttr(ev.supportingReference)}" placeholder="URL or Doc ID" />
        </div>
      </div>
    `;
    })
    .join('');

  // Render Evidence Cards
  const evidenceItemsHtml = (passport.evidenceRegister || [])
    .map((item, idx) => {
      const idPrefix = `ev-${idx}-${item.id}`;
      return `
      <div class="item-card" data-item-id="${escapeHtmlAttr(item.id)}">
        <div class="item-card-header">
          <span class="item-card-title">Evidence #${idx + 1}: ${item.title ? escapeHtmlText(item.title) : 'New Evidence'}</span>
          <button type="button" class="btn-danger btn-remove-evidence" data-id="${escapeHtmlAttr(item.id)}">Remove</button>
        </div>
        <div class="grid-2">
          <div class="field-group">
            <label for="${idPrefix}-title">Evidence Title</label>
            <input id="${idPrefix}-title" type="text" data-list="ev-item" data-id="${escapeHtmlAttr(item.id)}" data-field="title" value="${escapeHtmlAttr(item.title)}" />
          </div>
          <div class="field-group">
            <label for="${idPrefix}-type">Evidence Type</label>
            <select id="${idPrefix}-type" data-list="ev-item" data-id="${escapeHtmlAttr(item.id)}" data-field="evidenceType">
              ${EVIDENCE_TYPES.map(t => `<option value="${escapeHtmlAttr(t)}" ${item.evidenceType === t ? 'selected' : ''}>${escapeHtmlText(t)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="grid-2">
          <div class="field-group">
            <label for="${idPrefix}-loc">Reference / Location (Safe URL or Doc Identifier)</label>
            <input id="${idPrefix}-loc" type="text" data-list="ev-item" data-id="${escapeHtmlAttr(item.id)}" data-field="referenceLocation" value="${escapeHtmlAttr(item.referenceLocation)}" placeholder="https://... or DOC-402" />
          </div>
          <div class="field-group">
            <label for="${idPrefix}-date">Date / Review Information</label>
            <input id="${idPrefix}-date" type="text" data-list="ev-item" data-id="${escapeHtmlAttr(item.id)}" data-field="dateOrReviewInfo" value="${escapeHtmlAttr(item.dateOrReviewInfo)}" />
          </div>
        </div>
        <div class="field-group">
          <label for="${idPrefix}-notes">Notes (Optional)</label>
          <textarea id="${idPrefix}-notes" data-list="ev-item" data-id="${escapeHtmlAttr(item.id)}" data-field="notes">${escapeHtmlText(item.notes || '')}</textarea>
        </div>
      </div>
    `;
    })
    .join('');

  // Render Review History Cards
  const reviewHistoryHtml = (passport.lifecycle?.reviewHistory || [])
    .map((rev, idx) => {
      const idPrefix = `rev-${idx}-${rev.id}`;
      return `
      <div class="item-card" data-item-id="${escapeHtmlAttr(rev.id)}">
        <div class="item-card-header">
          <span class="item-card-title">Event #${idx + 1}: ${rev.eventType ? escapeHtmlText(rev.eventType) : 'Review Event'} (${escapeHtmlText(safeFormatDate(rev.date))})</span>
          <button type="button" class="btn-danger btn-remove-review" data-id="${escapeHtmlAttr(rev.id)}">Remove</button>
        </div>
        <div class="grid-2">
          <div class="field-group">
            <label for="${idPrefix}-date">Review Date</label>
            <input id="${idPrefix}-date" type="date" data-list="rev-item" data-id="${escapeHtmlAttr(rev.id)}" data-field="date" value="${escapeHtmlAttr(rev.date)}" />
          </div>
          <div class="field-group">
            <label for="${idPrefix}-type">Event Type</label>
            <input id="${idPrefix}-type" type="text" data-list="rev-item" data-id="${escapeHtmlAttr(rev.id)}" data-field="eventType" value="${escapeHtmlAttr(rev.eventType)}" placeholder="e.g. Annual Review, Post-Incident" />
          </div>
        </div>
        <div class="field-group">
          <label for="${idPrefix}-reviewers">Reviewers / Responsible Parties</label>
          <input id="${idPrefix}-reviewers" type="text" data-list="rev-item" data-id="${escapeHtmlAttr(rev.id)}" data-field="reviewers" value="${escapeHtmlAttr(rev.reviewers)}" />
        </div>
        <div class="field-group">
          <label for="${idPrefix}-changes">Change Summary</label>
          <textarea id="${idPrefix}-changes" data-list="rev-item" data-id="${escapeHtmlAttr(rev.id)}" data-field="changeSummary">${escapeHtmlText(rev.changeSummary)}</textarea>
        </div>
        <div class="field-group">
          <label for="${idPrefix}-decision">Decision and Rationale</label>
          <textarea id="${idPrefix}-decision" data-list="rev-item" data-id="${escapeHtmlAttr(rev.id)}" data-field="decisionAndRationale">${escapeHtmlText(rev.decisionAndRationale)}</textarea>
        </div>
      </div>
    `;
    })
    .join('');

  editorRoot.innerHTML = `
    <!-- Approval Readiness Assessment Card -->
    <div class="readiness-container" id="readiness-summary-card">
      <div class="readiness-header">
        <h2 style="border:none; margin:0; padding:0; font-size: 0.9375rem;">Approval Readiness Assessment</h2>
        <span class="readiness-score">${readiness.passedCount} of ${readiness.totalCount} Checks Passed</span>
      </div>
      <div class="readiness-list">
        ${readiness.checks
          .map(
            c => `
          <div class="readiness-item">
            <span class="readiness-icon ${c.passed ? 'passed' : 'incomplete'}">${c.passed ? '✓' : '⚠️'}</span>
            <div>
              <strong>${escapeHtmlText(c.label)}:</strong> 
              <span>${c.passed ? 'Documented' : escapeHtmlText(c.guidance)}</span>
            </div>
          </div>
        `
          )
          .join('')}
      </div>
      ${
        readiness.warnings.length > 0
          ? `
        <div class="readiness-warning-box">
          <strong>Readiness Warnings:</strong>
          <ul style="margin: 0.25rem 0 0 1.25rem; padding: 0;">
            ${readiness.warnings.map(w => `<li>${escapeHtmlText(w)}</li>`).join('')}
          </ul>
        </div>
      `
          : ''
      }
      <div class="safeguard-box">
        <strong>Governance Safeguard Notice:</strong> Completing this checklist confirms administrative documentation completeness only. It does not constitute legal compliance, system safety certification, or automated approval. Formal approval requires accountable human decision-making.
      </div>
    </div>

    <!-- Section 1: System Identity -->
    <div class="section-card">
      <h2>System Identity</h2>
      ${renderField('identity', 'systemName', 'System Name', passport.identity.systemName)}
      ${renderField('identity', 'owner', 'Legacy Owner (Preserved)', passport.identity.owner)}
      ${renderField('identity', 'purpose', 'Purpose', passport.identity.purpose, true)}
      ${renderField('identity', 'intendedUsers', 'Intended Users', passport.identity.intendedUsers)}
      ${renderField('identity', 'allowedUse', 'Allowed Use', passport.identity.allowedUse, true)}
      ${renderField('identity', 'disallowedUse', 'Disallowed Use', passport.identity.disallowedUse, true)}
    </div>

    <!-- Section 2: Structured Human Accountability -->
    <div class="section-card">
      <h2>Structured Human Accountability</h2>
      <p class="section-desc">Designated governance roles. Assignments are flexible; individuals may fulfill multiple roles where appropriate.</p>
      ${renderField('governance', 'systemOwner', 'System Owner (Operational / Business)', passport.governance?.roles?.systemOwner || '', false, 'text', 'roles')}
      ${renderField('governance', 'technicalOwner', 'Technical Owner (Engineering / Model Lead)', passport.governance?.roles?.technicalOwner || '', false, 'text', 'roles')}
      ${renderField('governance', 'governanceLead', 'Governance & Oversight Lead (Ethics / Risk / Compliance)', passport.governance?.roles?.governanceLead || '', false, 'text', 'roles')}
      ${renderField('governance', 'authorisingDecisionMaker', 'Authorising Decision-Maker (Approval / Sign-off Authority)', passport.governance?.roles?.authorisingDecisionMaker || '', false, 'text', 'roles')}
    </div>

    <!-- Section 3: Model Details -->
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

    <!-- Section 4: Data Context -->
    <div class="section-card">
      <h2>Data Context / Data Card</h2>
      ${renderField('data', 'sources', 'Data Sources', passport.data.sources, true)}
      ${renderField('data', 'sensitivity', 'Sensitivity', passport.data.sensitivity)}
      ${renderField('data', 'provenance', 'Provenance', passport.data.provenance, true)}
      ${renderField('data', 'biasRisks', 'Bias Risks', passport.data.biasRisks, true)}
      ${renderField('data', 'dataQualityNotes', 'Data Quality Notes', passport.data.dataQualityNotes, true)}
      ${renderField('data', 'privacyNotes', 'Privacy Notes', passport.data.privacyNotes, true)}
    </div>

    <!-- Section 5: Risk and Impact -->
    <div class="section-card">
      <h2>Risk and Impact Overview</h2>
      ${renderField('risk', 'biasFairness', 'Bias and Fairness', passport.risk.biasFairness, true)}
      ${renderField('risk', 'privacy', 'Privacy', passport.risk.privacy, true)}
      ${renderField('risk', 'safety', 'Safety', passport.risk.safety, true)}
      ${renderField('risk', 'misuse', 'Misuse', passport.risk.misuse, true)}
      ${renderField('risk', 'overReliance', 'Over-reliance', passport.risk.overReliance, true)}
      ${renderField('risk', 'systemDrift', 'System Drift', passport.risk.systemDrift, true)}
      ${renderField('risk', 'impactedGroups', 'Impacted Groups', passport.risk.impactedGroups, true)}
      ${renderField('risk', 'mitigations', 'General Mitigations', passport.risk.mitigations, true)}

      <h2 style="margin-top: 1.5rem;">Structured Risk Summaries</h2>
      <p class="section-desc">Key governance risks, assessable controls, and residual dispositions. Numerical risk scores are deliberately omitted to prevent false precision.</p>
      <div id="risk-items-container">
        ${riskItemsHtml}
      </div>
      <button type="button" class="btn-add" id="add-risk-btn">+ Add Risk Item</button>
    </div>

    <!-- Section 6: Evaluation & Performance Evidence -->
    <div class="section-card">
      <h2>System Evaluation & Performance Evidence</h2>
      <p class="section-desc">Qualitative and quantitative evidence of evaluation. Benchmarks provide governance context but do not automate compliance decisions.</p>
      <div id="eval-items-container">
        ${evalItemsHtml}
      </div>
      <button type="button" class="btn-add" id="add-eval-btn">+ Add Evaluation Record</button>
    </div>

    <!-- Section 7: Supporting Evidence Register -->
    <div class="section-card">
      <h2>Supporting Evidence Register</h2>
      <p class="section-desc">Reference repository for model cards, data cards, impact assessments, and audits. Safe external URLs and internal identifiers are supported without file uploads.</p>
      <div id="evidence-items-container">
        ${evidenceItemsHtml}
      </div>
      <button type="button" class="btn-add" id="add-evidence-btn">+ Add Evidence Item</button>
    </div>

    <!-- Section 8: Governance and Oversight -->
    <div class="section-card">
      <h2>Governance and Oversight</h2>
      ${renderField('governance', 'humanOversight', 'Human Oversight', passport.governance.humanOversight, true)}
      ${renderField('governance', 'decisionBoundaries', 'Decision Boundaries', passport.governance.decisionBoundaries, true)}
      ${renderField('governance', 'escalationRules', 'Escalation Rules', passport.governance.escalationRules, true)}
      ${renderField('governance', 'accountabilityOwner', 'Legacy Accountability Owner', passport.governance.accountabilityOwner)}
      <div class="field-group">
        <label for="field-governance-approvalStatus">Approval Status</label>
        <select id="field-governance-approvalStatus" data-section="governance" data-field="approvalStatus">
          ${APPROVAL_STATUSES.map(st => `<option value="${escapeHtmlAttr(st)}" ${passport.governance.approvalStatus === st ? 'selected' : ''}>${escapeHtmlText(st)}</option>`).join('')}
        </select>
      </div>
      ${renderField('governance', 'reviewFrequency', 'Review Frequency', passport.governance.reviewFrequency)}
    </div>

    <!-- Section 9: Lifecycle and Review -->
    <div class="section-card">
      <h2>Lifecycle and Review</h2>
      ${renderField('lifecycle', 'lastReviewDate', 'Last Review Date', passport.lifecycle.lastReviewDate, false, 'date')}
      ${renderField('lifecycle', 'nextReviewDate', 'Next Review Date', passport.lifecycle.nextReviewDate, false, 'date')}
      ${renderField('lifecycle', 'changes', 'Changes Overview', passport.lifecycle.changes, true)}
      ${renderField('lifecycle', 'incidents', 'Incidents Overview', passport.lifecycle.incidents, true)}
      ${renderField('lifecycle', 'retirementPlan', 'Retirement Plan', passport.lifecycle.retirementPlan, true)}

      <h2 style="margin-top: 1.5rem;">Review History</h2>
      <p class="section-desc">Append-oriented record of governance reviews and decisions. Locally stored history is an administrative record, not a cryptographically verified tamper-proof audit log.</p>
      <div id="review-history-container">
        ${reviewHistoryHtml}
      </div>
      <button type="button" class="btn-add" id="add-review-btn">+ Add Review Event</button>

      <h2 style="margin-top: 1.5rem;">Decommissioning & Retirement</h2>
      <div class="field-group">
        <label for="field-lifecycle-retirement-isRetired">
          <input type="checkbox" id="field-lifecycle-retirement-isRetired" data-section="lifecycle" data-sub="retirement" data-field="isRetired" ${passport.lifecycle?.retirement?.isRetired ? 'checked' : ''} style="width:auto; margin-right: 0.5rem;" />
          System is Retired or Decommissioned
        </label>
      </div>
      ${renderField('lifecycle', 'retirementDate', 'Retirement Date', passport.lifecycle?.retirement?.retirementDate || '', false, 'date', 'retirement')}
      ${renderField('lifecycle', 'rationale', 'Retirement Rationale', passport.lifecycle?.retirement?.rationale || '', true, 'text', 'retirement')}
      ${renderField('lifecycle', 'decommissioningNotes', 'Decommissioning Notes', passport.lifecycle?.retirement?.decommissioningNotes || '', true, 'text', 'retirement')}
    </div>

    <!-- Optional Notes -->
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

  // Attach input listeners (fine-grained updates without rebuilding active input)
  editorRoot.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
    'input, textarea, select'
  ).forEach(el => {
    el.addEventListener('input', (e) => {
      const target = e.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
      const listType = target.dataset.list;
      const subSection = target.dataset.sub;
      const section = (target.dataset.section as keyof GovernancePassport) || null;
      const field = target.dataset.field!;
      const value = target.type === 'checkbox' ? (target as HTMLInputElement).checked : target.value;

      if (listType === 'risk-item') {
        const id = target.dataset.id!;
        store.updateRiskItem(id, { [field]: value });
      } else if (listType === 'eval-item') {
        const id = target.dataset.id!;
        store.updateEvaluationItem(id, { [field]: value });
      } else if (listType === 'ev-item') {
        const id = target.dataset.id!;
        store.updateEvidenceItem(id, { [field]: value });
      } else if (listType === 'rev-item') {
        const id = target.dataset.id!;
        store.updateReviewEvent(id, { [field]: value });
      } else if (subSection && section) {
        store.updateSubField(section, subSection, field, value);
      } else {
        store.updateField(section, field, value);
      }
    });
  });

  // Add / Remove buttons event listeners
  editorRoot.querySelector('#add-risk-btn')?.addEventListener('click', () => {
    store.addRiskItem();
  });
  editorRoot.querySelectorAll<HTMLButtonElement>('.btn-remove-risk').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id!;
      store.removeRiskItem(id);
    });
  });

  editorRoot.querySelector('#add-eval-btn')?.addEventListener('click', () => {
    store.addEvaluationItem();
  });
  editorRoot.querySelectorAll<HTMLButtonElement>('.btn-remove-eval').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id!;
      store.removeEvaluationItem(id);
    });
  });

  editorRoot.querySelector('#add-evidence-btn')?.addEventListener('click', () => {
    store.addEvidenceItem();
  });
  editorRoot.querySelectorAll<HTMLButtonElement>('.btn-remove-evidence').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id!;
      store.removeEvidenceItem(id);
    });
  });

  editorRoot.querySelector('#add-review-btn')?.addEventListener('click', () => {
    store.addReviewEvent();
  });
  editorRoot.querySelectorAll<HTMLButtonElement>('.btn-remove-review').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id!;
      store.removeReviewEvent(id);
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
  const readiness = assessApprovalReadiness(passport);

  // Overdue calculation
  let isOverdue = false;
  if (passport.lifecycle?.nextReviewDate) {
    const nextDate = new Date(passport.lifecycle.nextReviewDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (!isNaN(nextDate.getTime()) && nextDate < today && passport.governance?.approvalStatus !== 'Retired') {
      isOverdue = true;
    }
  }

  // Structured Risk Table in Preview
  const riskTableHtml = (passport.risk?.items && passport.risk.items.length > 0)
    ? `
      <table class="preview-table">
        <thead>
          <tr>
            <th>Risk / Failure Mode</th>
            <th>Severity</th>
            <th>Likelihood</th>
            <th>Mitigation / Control</th>
            <th>Residual</th>
            <th>Ref</th>
          </tr>
        </thead>
        <tbody>
          ${passport.risk.items.map(r => `
            <tr>
              <td><strong>${escapeHtmlText(r.description || '—')}</strong></td>
              <td>${escapeHtmlText(r.severity || 'Unassessed')}</td>
              <td>${escapeHtmlText(r.likelihood || 'Unassessed')}</td>
              <td>${escapeHtmlText(r.mitigation || '—')}</td>
              <td>${escapeHtmlText(r.residualRisk || 'Unassessed')}</td>
              <td>${escapeHtmlText(r.riskAssessmentRef || '—')}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `
    : '<p style="font-size:0.8125rem; color:var(--text-secondary);">No structured risk summaries recorded.</p>';

  // Evaluation Table in Preview
  const evalTableHtml = (passport.evaluations && passport.evaluations.length > 0)
    ? `
      <table class="preview-table">
        <thead>
          <tr>
            <th>Metric / Name</th>
            <th>Context / Dataset</th>
            <th>Observed Result</th>
            <th>Acceptance Target</th>
            <th>Date</th>
            <th>Outcome</th>
            <th>Ref</th>
          </tr>
        </thead>
        <tbody>
          ${passport.evaluations.map(ev => {
            const safeRef = sanitizeUrl(ev.supportingReference);
            const refHtml = safeRef
              ? `<a href="${escapeHtmlAttr(safeRef)}" target="_blank" rel="noopener noreferrer" class="preview-link">${escapeHtmlText(ev.supportingReference)}</a>`
              : escapeHtmlText(ev.supportingReference || '—');
            return `
            <tr>
              <td><strong>${escapeHtmlText(ev.metricName || '—')}</strong></td>
              <td>${escapeHtmlText(ev.datasetOrContext || '—')}</td>
              <td>${escapeHtmlText(ev.observedResult || '—')}</td>
              <td>${escapeHtmlText(ev.targetCriterion || '—')}</td>
              <td>${escapeHtmlText(safeFormatDate(ev.evaluationDate))}</td>
              <td>${escapeHtmlText(ev.outcome || 'Unassessed')}</td>
              <td>${refHtml}</td>
            </tr>
          `;
          }).join('')}
        </tbody>
      </table>
    `
    : '<p style="font-size:0.8125rem; color:var(--text-secondary);">No evaluation or performance evidence recorded.</p>';

  // Evidence Register Table in Preview
  const evidenceTableHtml = (passport.evidenceRegister && passport.evidenceRegister.length > 0)
    ? `
      <table class="preview-table">
        <thead>
          <tr>
            <th>Title</th>
            <th>Type</th>
            <th>Location / Ref</th>
            <th>Date / Review</th>
            <th>Notes</th>
          </tr>
        </thead>
        <tbody>
          ${passport.evidenceRegister.map(item => {
            const safeRef = sanitizeUrl(item.referenceLocation);
            const refHtml = safeRef
              ? `<a href="${escapeHtmlAttr(safeRef)}" target="_blank" rel="noopener noreferrer" class="preview-link">${escapeHtmlText(item.referenceLocation)}</a>`
              : escapeHtmlText(item.referenceLocation || '—');
            return `
            <tr>
              <td><strong>${escapeHtmlText(item.title || '—')}</strong></td>
              <td>${escapeHtmlText(item.evidenceType || 'Other')}</td>
              <td>${refHtml}</td>
              <td>${escapeHtmlText(item.dateOrReviewInfo || '—')}</td>
              <td>${escapeHtmlText(item.notes || '—')}</td>
            </tr>
          `;
          }).join('')}
        </tbody>
      </table>
    `
    : '<p style="font-size:0.8125rem; color:var(--text-secondary);">No supporting evidence items recorded.</p>';

  // Review History Table in Preview
  const reviewHistoryTableHtml = (passport.lifecycle?.reviewHistory && passport.lifecycle.reviewHistory.length > 0)
    ? `
      <table class="preview-table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Event Type</th>
            <th>Reviewers</th>
            <th>Change Summary</th>
            <th>Decision & Rationale</th>
          </tr>
        </thead>
        <tbody>
          ${passport.lifecycle.reviewHistory.map(rev => `
            <tr>
              <td>${escapeHtmlText(safeFormatDate(rev.date))}</td>
              <td><strong>${escapeHtmlText(rev.eventType || 'Review')}</strong></td>
              <td>${escapeHtmlText(rev.reviewers || '—')}</td>
              <td>${escapeHtmlText(rev.changeSummary || '—')}</td>
              <td>${escapeHtmlText(rev.decisionAndRationale || '—')}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `
    : '<p style="font-size:0.8125rem; color:var(--text-secondary);">No review events recorded.</p>';

  previewRoot.innerHTML = `
    <div class="preview-header">
      <h1>AI System Governance Passport</h1>
      <div class="preview-meta">
        ID: ${escapeHtmlText(passport.id)} | Created: ${escapeHtmlText(safeFormatDate(passport.createdAt))} | Updated: ${escapeHtmlText(safeFormatDate(passport.updatedAt))}
        ${isOverdue ? '<span class="badge badge-overdue">⚠️ Review Overdue</span>' : ''}
        ${passport.governance.approvalStatus === 'Approved' ? '<span class="badge badge-approved">Approved</span>' : ''}
      </div>
    </div>

    <!-- Governance Readiness Card in Preview -->
    <div class="readiness-container" style="background:#ffffff; border-left: 4px solid ${readiness.readyForReview ? '#166534' : '#d97706'};">
      <div class="readiness-header">
        <h3 style="margin:0; border:none; padding:0; font-size: 0.875rem;">Approval Readiness: ${readiness.passedCount} / ${readiness.totalCount} Checks Met</h3>
      </div>
      <div style="font-size: 0.75rem; color: var(--text-secondary); margin-top: 0.25rem;">
        ${readiness.warnings.length > 0 ? readiness.warnings.map(w => `<div>⚠️ ${escapeHtmlText(w)}</div>`).join('') : 'All essential administrative governance criteria are documented.'}
      </div>
      <div class="safeguard-box" style="margin-top: 0.5rem; font-size: 0.6875rem;">
        *Notice: Completing administrative governance fields does not constitute legal compliance, system safety certification, or automatic approval. Human authorization remains required.*
      </div>
    </div>

    ${renderPreviewSection('System Identity', [
      { label: 'System Name', value: passport.identity.systemName },
      { label: 'Legacy Owner', value: passport.identity.owner },
      { label: 'Purpose', value: passport.identity.purpose },
      { label: 'Intended Users', value: passport.identity.intendedUsers },
      { label: 'Allowed Use', value: passport.identity.allowedUse },
      { label: 'Disallowed Use', value: passport.identity.disallowedUse },
    ])}

    ${renderPreviewSection('Human Accountability & Governance Roles', [
      { label: 'System Owner (Operational / Business)', value: passport.governance?.roles?.systemOwner || passport.identity?.owner || '' },
      { label: 'Technical Owner (Engineering / ML)', value: passport.governance?.roles?.technicalOwner || '' },
      { label: 'Governance & Oversight Lead (Ethics / Risk)', value: passport.governance?.roles?.governanceLead || passport.governance?.accountabilityOwner || '' },
      { label: 'Authorising Decision-Maker (Approval Authority)', value: passport.governance?.roles?.authorisingDecisionMaker || '' },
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

    <div class="preview-section">
      <h3>Risk and Impact</h3>
      ${renderPreviewSection('Risk Overview', [
        { label: 'Bias and Fairness', value: passport.risk.biasFairness },
        { label: 'Privacy', value: passport.risk.privacy },
        { label: 'Safety', value: passport.risk.safety },
        { label: 'Misuse', value: passport.risk.misuse },
        { label: 'Over-reliance', value: passport.risk.overReliance },
        { label: 'System Drift', value: passport.risk.systemDrift },
        { label: 'Impacted Groups', value: passport.risk.impactedGroups },
        { label: 'Mitigations', value: passport.risk.mitigations },
      ])}
      <h4 style="font-size:0.8125rem; text-transform:uppercase; color:var(--text-secondary); margin-top:1rem; margin-bottom:0.25rem;">Structured Risk Summaries</h4>
      ${riskTableHtml}
    </div>

    <div class="preview-section">
      <h3>System Evaluation & Performance Evidence</h3>
      ${evalTableHtml}
    </div>

    <div class="preview-section">
      <h3>Supporting Evidence Register</h3>
      ${evidenceTableHtml}
    </div>

    ${renderPreviewSection('Governance and Oversight', [
      { label: 'Human Oversight', value: passport.governance.humanOversight },
      { label: 'Decision Boundaries', value: passport.governance.decisionBoundaries },
      { label: 'Escalation Rules', value: passport.governance.escalationRules },
      { label: 'Accountability Owner', value: passport.governance.accountabilityOwner },
      { label: 'Approval Status', value: passport.governance.approvalStatus },
      { label: 'Review Frequency', value: passport.governance.reviewFrequency },
    ])}

    <div class="preview-section">
      <h3>Lifecycle and Review</h3>
      ${renderPreviewSection('Review Schedule', [
        { label: 'Last Review Date', value: safeFormatDate(passport.lifecycle.lastReviewDate) },
        { label: 'Next Review Date', value: safeFormatDate(passport.lifecycle.nextReviewDate) + (isOverdue ? ' (OVERDUE)' : '') },
        { label: 'Changes', value: passport.lifecycle.changes },
        { label: 'Incidents', value: passport.lifecycle.incidents },
        { label: 'Retirement Plan', value: passport.lifecycle.retirementPlan },
      ])}
      <h4 style="font-size:0.8125rem; text-transform:uppercase; color:var(--text-secondary); margin-top:1rem; margin-bottom:0.25rem;">Review History</h4>
      <p style="font-size: 0.6875rem; color: var(--text-secondary); margin-top: 0;">*Notice: Locally recorded lifecycle history is an administrative record; it is not a tamper-proof cryptographic audit log.*</p>
      ${reviewHistoryTableHtml}
      ${
        passport.lifecycle?.retirement?.isRetired || passport.governance?.approvalStatus === 'Retired'
          ? `
        <h4 style="font-size:0.8125rem; text-transform:uppercase; color:var(--error-text); margin-top:1rem; margin-bottom:0.25rem;">Decommissioning & Retirement</h4>
        ${renderPreviewSection('Retirement Details', [
          { label: 'Retirement Date', value: safeFormatDate(passport.lifecycle?.retirement?.retirementDate) },
          { label: 'Rationale', value: passport.lifecycle?.retirement?.rationale || '' },
          { label: 'Decommissioning Notes', value: passport.lifecycle?.retirement?.decommissioningNotes || '' },
        ])}
      `
          : ''
      }
    </div>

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
  const systemSelector = document.getElementById('system-selector') as HTMLSelectElement | null;
  const newSystemBtn = document.getElementById('new-system-btn');
  const deleteSystemBtn = document.getElementById('delete-system-btn');

  // Subscribe to store updates
  store.subscribe((event: StoreEvent) => {
    if (event.type === 'field-update') {
      // Only update preview when user is typing! Active input is untouched!
      renderPreview();
    } else if (event.type === 'full-replace' || event.type === 'registry-switched') {
      // Re-render editor, preview, and system selector on system switch or structural full replace
      renderSystemSelector();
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
  renderSystemSelector();
  renderEditor();
  renderPreview();
  updateBackupButtonVisibility();

  // Check for startup notices (e.g. corrupted storage recovery or migration errors)
  const corruptedNotice = store.getCorruptedNotice();
  const startupStorageError = store.getLastStorageError();
  if (corruptedNotice) {
    showBanner(corruptedNotice.message, 'warning', true);
  } else if (startupStorageError) {
    showBanner(startupStorageError, 'warning', true);
  } else if (store.isMigrationCompleted()) {
    showBanner('Successfully migrated legacy passport into multi-system registry. Original data preserved.', 'info');
  }

  // Registry Controls Listeners
  systemSelector?.addEventListener('change', (e) => {
    const targetId = (e.target as HTMLSelectElement).value;
    if (targetId) {
      store.setActivePassport(targetId);
    }
  });

  newSystemBtn?.addEventListener('click', () => {
    const created = store.createPassport();
    showBanner(`Created new AI System Passport (${created.id.slice(0, 8)}).`, 'success');
  });

  deleteSystemBtn?.addEventListener('click', () => {
    const current = store.getPassport();
    const systemName = current.identity?.systemName?.trim() || 'Untitled AI System';
    const isPopulated = isPassportPopulated(current);
    const hasPrior = store.hasBackup();

    let confirmMsg = `Are you sure you want to delete "${systemName}"?`;
    if (isPopulated) {
      confirmMsg += hasPrior
        ? ' Note: This will replace your previous recovery backup. Only the most recently deleted passport is recoverable.'
        : ' A recovery backup of this passport will be preserved in local storage.';
    }

    const ok = window.confirm(confirmMsg);
    if (!ok) return;

    const result = store.deletePassport(current.id);
    if (result.success) {
      showBanner(result.message, 'info');
    } else {
      showBanner(result.message, 'error', true);
    }
  });

  // Event Listeners for Header Actions
  document.getElementById('load-demo')?.addEventListener('click', () => {
    const current = store.getPassport();
    if (isPassportPopulated(current)) {
      const ok = window.confirm(
        'Loading demo data will replace the current active passport. Your current passport will be saved to a local backup. Continue?'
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
        'Are you sure you want to reset the current passport? A backup will be preserved.'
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
          'Importing this file will replace or add to your local systems. Your current passport will be saved to a local backup. Continue?'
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
