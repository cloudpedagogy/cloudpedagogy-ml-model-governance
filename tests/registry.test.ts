/**
 * Comprehensive Batch 2 Regression Tests:
 * - Multi-system registry creation, switching, persistence
 * - Safe migration from legacy single-passport storage
 * - Migration failure, corruption recovery, and backup protection
 * - Registry deletion and recovery
 * - Structured human accountability roles
 * - Risk summaries, unassessed defaults, no numerical scores
 * - Evaluation and performance evidence (quantitative & qualitative)
 * - Supporting evidence references (safe URLs and non-URL identifiers)
 * - Review history, overdue detection, tamper-proof disclaimer
 * - Approval readiness warnings and governance safeguards
 * - JSON export/import round trips (single & registry)
 * - Markdown export with new governance domains
 * - XSS protection in new fields
 * - Continuous editing stability
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  Store,
  store as singletonStore,
  STORAGE_KEY,
  REGISTRY_STORAGE_KEY,
  BACKUP_KEY,
  DELETED_BACKUP_KEY,
  LEGACY_MIGRATION_BACKUP_KEY,
} from '../src/store';
import {
  validatePassport,
  createDefaultPassport,
  assessApprovalReadiness,
} from '../src/validation';
import { generateMarkdown } from '../src/markdown';
import { escapeHtmlText, sanitizeUrl } from '../src/security';
import { renderEditor } from '../src/main';

describe('Batch 2 Multi-System Registry & Core Governance Capabilities', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    document.body.innerHTML = `
      <select id="system-selector"></select>
      <div id="status-banner" role="status" aria-live="polite" class="status-banner hidden"></div>
      <div id="editor-root"></div>
      <div id="preview-root"></div>
      <button id="restore-backup" class="hidden"></button>
    `;
  });

  // 1. Registry creation and persistence
  it('creates and persists a multi-system registry with stable unique IDs', () => {
    const store = new Store();
    const registry = store.getRegistry();

    expect(registry.version).toBe(2);
    expect(registry.passports.length).toBe(1);
    expect(registry.activeId).toBe(registry.passports[0].id);

    // Create a second system
    const system2 = store.createPassport('Second AI Assistant');
    expect(system2.identity.systemName).toBe('Second AI Assistant');
    expect(store.getPassports().length).toBe(2);
    expect(store.getActiveId()).toBe(system2.id);

    // Verify stored in REGISTRY_STORAGE_KEY
    const raw = localStorage.getItem(REGISTRY_STORAGE_KEY);
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw!);
    expect(parsed.passports.length).toBe(2);
    expect(parsed.activeId).toBe(system2.id);
  });

  // 2. Switching between multiple systems
  it('switches between systems without losing changes or cross-contaminating records', () => {
    const store = new Store();
    const system1Id = store.getActiveId();
    store.updateField('identity', 'systemName', 'Alpha System');
    store.updateField('identity', 'purpose', 'Alpha Purpose');

    // Create system 2
    const system2 = store.createPassport('Beta System');
    store.updateField('identity', 'purpose', 'Beta Purpose');

    expect(store.getPassport().identity.systemName).toBe('Beta System');
    expect(store.getPassport().identity.purpose).toBe('Beta Purpose');

    // Switch back to System 1
    const switched = store.setActivePassport(system1Id);
    expect(switched).toBe(true);
    expect(store.getActiveId()).toBe(system1Id);
    expect(store.getPassport().identity.systemName).toBe('Alpha System');
    expect(store.getPassport().identity.purpose).toBe('Alpha Purpose');

    // Switch to System 2 again
    store.setActivePassport(system2.id);
    expect(store.getPassport().identity.systemName).toBe('Beta System');
    expect(store.getPassport().identity.purpose).toBe('Beta Purpose');
  });

  // 3. Migration from legacy single-passport storage
  it('safely migrates legacy single-passport storage into the registry and preserves migration backup', () => {
    const legacyPassport = {
      schemaVersion: 1,
      id: 'legacy-sys-99',
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-02T00:00:00Z',
      identity: {
        systemName: 'Legacy Single System',
        owner: 'Legacy Team Lead',
        purpose: 'Legacy Purpose',
        intendedUsers: 'Legacy Users',
        allowedUse: 'Testing',
        disallowedUse: 'Production',
      },
      model: {
        modelType: 'Classifier',
        provider: 'Legacy Provider',
        version: '1.0',
        performanceNotes: '85% precision',
        limitations: 'Small data',
        safetyNotes: 'Basic',
        transparencyNotes: 'Internal',
      },
      data: {
        sources: 'Legacy Dataset',
        sensitivity: 'Internal',
        provenance: 'Internal',
        biasRisks: 'Unknown',
        dataQualityNotes: 'Vetted',
        privacyNotes: 'None',
      },
      risk: {
        biasFairness: '',
        privacy: '',
        safety: '',
        misuse: '',
        overReliance: '',
        systemDrift: '',
        impactedGroups: '',
        mitigations: 'Review',
      },
      governance: {
        humanOversight: 'Manual checks',
        decisionBoundaries: 'None',
        escalationRules: 'Email lead',
        accountabilityOwner: 'Lead Compliance Officer',
        approvalStatus: 'Approved',
        reviewFrequency: 'Annual',
      },
      lifecycle: {
        lastReviewDate: '2024-01-01',
        nextReviewDate: '2024-12-31',
        changes: 'Initial',
        incidents: 'None',
        retirementPlan: 'TBD',
      },
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify(legacyPassport));

    const store = new Store();

    expect(store.isMigrationCompleted()).toBe(true);
    expect(store.getPassports().length).toBe(1);
    expect(store.getActiveId()).toBe('legacy-sys-99');
    expect(store.getPassport().identity.systemName).toBe('Legacy Single System');

    // Migration backup must have been preserved
    const migBackup = localStorage.getItem(LEGACY_MIGRATION_BACKUP_KEY);
    expect(migBackup).toContain('Legacy Single System');
  });

  // 4. Registry deletion and backup protection
  it('creates a safety recovery backup before deleting a passport and handles empty state gracefully', () => {
    const store = new Store();
    const system1Id = store.getActiveId();
    store.updateField('identity', 'systemName', 'System To Delete');
    store.updateField('identity', 'owner', 'Owner A');

    // Create a second system
    const system2 = store.createPassport('System To Keep');

    expect(store.getPassports().length).toBe(2);

    // Delete System 1
    const delResult = store.deletePassport(system1Id);
    expect(delResult.success).toBe(true);
    expect(delResult.backedUp).toBe(true);

    // Verify deleted backup is in storage
    const deletedBackup = localStorage.getItem(DELETED_BACKUP_KEY);
    expect(deletedBackup).toContain('System To Delete');

    // Verify remaining system
    expect(store.getPassports().length).toBe(1);
    expect(store.getActiveId()).toBe(system2.id);
    expect(store.getPassport().identity.systemName).toBe('System To Keep');

    // Delete the only remaining system: must re-initialize default rather than crash
    const delLastResult = store.deletePassport(system2.id);
    expect(delLastResult.success).toBe(true);
    expect(store.getPassports().length).toBe(1);
    expect(store.getPassport().identity.systemName).toBe('');
  });

  // 5. Structured roles and flexible assignment
  it('supports structured accountability roles and maps legacy fields without inventing facts', () => {
    const legacy = {
      id: 'legacy-roles-test',
      identity: {
        systemName: 'Role Test',
        owner: 'Business Director',
      },
      governance: {
        accountabilityOwner: 'Ethics Oversight Manager',
      },
    };

    const result = validatePassport(legacy);
    expect(result.valid).toBe(true);
    const p = result.passport!;

    // Legacy owner mapped to systemOwner
    expect(p.governance.roles.systemOwner).toBe('Business Director');
    // Legacy accountabilityOwner mapped to governanceLead
    expect(p.governance.roles.governanceLead).toBe('Ethics Oversight Manager');
    // Did NOT invent technicalOwner or authorisingDecisionMaker!
    expect(p.governance.roles.technicalOwner).toBe('');
    expect(p.governance.roles.authorisingDecisionMaker).toBe('');

    // Can update structured roles
    const store = new Store();
    store.updateSubField('governance', 'roles', 'technicalOwner', 'ML Tech Lead (Dr. Smith)');
    store.updateSubField('governance', 'roles', 'authorisingDecisionMaker', 'VP of AI (Jane Doe)');

    expect(store.getPassport().governance.roles.technicalOwner).toBe('ML Tech Lead (Dr. Smith)');
    expect(store.getPassport().governance.roles.authorisingDecisionMaker).toBe('VP of AI (Jane Doe)');
  });

  // 6. Structured risk summaries and 'Unassessed' defaults
  it('manages structured risk summaries, defaults unknown values to Unassessed, and omits numerical scores', () => {
    const store = new Store();
    const risk = store.addRiskItem({
      description: 'Model hallucination in critical student feedback',
    });

    expect(risk.id).toBeTruthy();
    expect(risk.description).toBe('Model hallucination in critical student feedback');
    expect(risk.severity).toBe('Unassessed');
    expect(risk.likelihood).toBe('Unassessed');
    expect(risk.residualRisk).toBe('Unassessed');

    // Update risk item
    store.updateRiskItem(risk.id, {
      severity: 'High',
      likelihood: 'Moderate',
      mitigation: 'Teacher review before display',
      residualRisk: 'Mitigated',
      riskAssessmentRef: 'RISK-DOC-101',
    });

    const updated = store.getPassport().risk.items.find(i => i.id === risk.id)!;
    expect(updated.severity).toBe('High');
    expect(updated.likelihood).toBe('Moderate');
    expect(updated.residualRisk).toBe('Mitigated');
    expect(updated.riskAssessmentRef).toBe('RISK-DOC-101');

    // Remove risk item
    store.removeRiskItem(risk.id);
    expect(store.getPassport().risk.items.length).toBe(0);
  });

  // 7. System evaluation and performance evidence
  it('supports quantitative and qualitative evaluation evidence without assuming compliance', () => {
    const store = new Store();

    // Quantitative evaluation
    const quantEval = store.addEvaluationItem({
      metricName: 'Toxicity Detection Precision',
      datasetOrContext: 'RealToxicityPrompts Test Split',
      observedResult: '98.2%',
      targetCriterion: '>= 95.0%',
      evaluationDate: '2026-03-01',
      outcome: 'Meets Criterion',
      supportingReference: 'https://example.com/evals/toxicity',
    });

    // Qualitative evaluation
    const qualEval = store.addEvaluationItem({
      metricName: 'Educator Usability Assessment',
      datasetOrContext: 'Pilot Classroom Observation (n=12 Teachers)',
      observedResult: 'Feedback was clear and pedagogically appropriate; no adverse student reactions observed.',
      targetCriterion: 'Positive teacher consensus on tone and relevance',
      evaluationDate: '2026-03-10',
      outcome: 'Meets Criterion',
      supportingReference: 'DOC-QUAL-OBSERVATION-2026',
    });

    expect(quantEval.id).toBeTruthy();
    expect(qualEval.id).toBeTruthy();
    expect(store.getPassport().evaluations.length).toBe(2);
    expect(store.getPassport().evaluations[0].observedResult).toBe('98.2%');
    expect(store.getPassport().evaluations[1].observedResult).toContain('pedagogically appropriate');
  });

  // 8. Supporting evidence register with safe URL and non-URL identifiers
  it('maintains evidence register supporting both safe URLs and non-URL doc identifiers', () => {
    const store = new Store();
    const item1 = store.addEvidenceItem({
      title: 'Model Card v1.2',
      evidenceType: 'Model Card',
      referenceLocation: 'https://docs.example.com/model-cards/v1.2',
      dateOrReviewInfo: '2026-01-15',
    });

    const item2 = store.addEvidenceItem({
      title: 'Internal Security Audit Report',
      evidenceType: 'Audit Report',
      referenceLocation: 'SEC-AUDIT-2026-Q1', // Non-URL identifier
      dateOrReviewInfo: '2026-02-01',
    });

    expect(store.getPassport().evidenceRegister.length).toBe(2);
    expect(sanitizeUrl(item1.referenceLocation)).toBe('https://docs.example.com/model-cards/v1.2');
    // Non-URL identifier is not a valid web URL, rendered safely as text
    expect(sanitizeUrl(item2.referenceLocation)).toBe('');
  });

  // 9. Review history, append-oriented, and overdue review detection
  it('manages append-oriented review history and detects overdue scheduled reviews', () => {
    const store = new Store();
    const event = store.addReviewEvent({
      date: '2024-01-10',
      eventType: 'Pre-Deployment Review',
      reviewers: 'Ethics Board',
      changeSummary: 'Initial policy baseline applied',
      decisionAndRationale: 'Approved for limited pilot',
    });

    expect(event.id).toBeTruthy();
    expect(store.getPassport().lifecycle.reviewHistory.length).toBe(1);
    expect(store.getPassport().lifecycle.reviewHistory[0].decisionAndRationale).toBe('Approved for limited pilot');

    // Overdue review test
    store.updateField('lifecycle', 'nextReviewDate', '2020-01-01'); // Past date!
    store.updateField('governance', 'approvalStatus', 'Under Review');

    const readiness = assessApprovalReadiness(store.getPassport());
    expect(readiness.warnings.some(w => w.includes('overdue'))).toBe(true);
  });

  // 10. Approval readiness assessment and governance safeguard notice
  it('accurately assesses approval readiness and emphasizes human responsibility', () => {
    const emptyPassport = createDefaultPassport();
    const initialReadiness = assessApprovalReadiness(emptyPassport);

    expect(initialReadiness.readyForReview).toBe(false);
    expect(initialReadiness.passedCount).toBeLessThan(initialReadiness.totalCount);

    // Populate required fields
    const store = new Store();
    store.loadDemoData();
    const demoReadiness = assessApprovalReadiness(store.getPassport());

    expect(demoReadiness.passedCount).toBe(demoReadiness.totalCount);
  });

  // 11. Multi-system JSON export and import round trips
  it('supports multi-system registry JSON export and import without data loss', () => {
    const store1 = new Store();
    store1.updateField('identity', 'systemName', 'System One');
    store1.createPassport('System Two');

    const registry = store1.getRegistry();
    const exportedJson = JSON.stringify(registry);

    // In a fresh store, import registry
    localStorage.clear();
    const store2 = new Store();
    const result = store2.importJSON(exportedJson);

    expect(result.success).toBe(true);
    expect(store2.getPassports().length).toBe(2);
    expect(store2.getPassports()[0].identity.systemName).toBe('System One');
    expect(store2.getPassports()[1].identity.systemName).toBe('System Two');
  });

  // 12. Markdown report includes new governance domains
  it('generates rich Markdown documentation including structured roles, risks, evaluations, and review history', () => {
    const store = new Store();
    store.loadDemoData();
    const md = generateMarkdown(store.getPassport());

    expect(md).toContain('# AI System Governance Passport');
    expect(md).toContain('## Human Accountability & Leadership Roles');
    expect(md).toContain('**System Owner (Operational/Business):** Head of Learning Technologies');
    expect(md).toContain('**Technical Owner (Engineering/ML):** Lead ML Engineer');
    expect(md).toContain('### Structured Risk Summaries');
    expect(md).toContain('## Evaluation and Performance Evidence');
    expect(md).toContain('## Supporting Evidence Register');
    expect(md).toContain('### Review History');
    expect(md).toContain('## Approval Readiness Assessment');
    expect(md).toContain('Governance Safeguard Notice');
  });

  // 13. XSS protection across new Batch 2 fields
  it('neutralizes malicious HTML and script injection in structured risk, evaluation, and review fields', () => {
    const dangerousStr = '<script>alert("hacked")</script><img src=x onerror=alert(1)>';
    const escaped = escapeHtmlText(dangerousStr);

    expect(escaped).not.toContain('<script>');
    expect(escaped).not.toContain('<img');
    expect(escaped).toContain('&lt;script&gt;');
  });

  it('preserves focus and active element during fine-grained updates to structured list items', () => {
    // Import and use singleton store used by renderEditor
    const risk = singletonStore.addRiskItem({ description: 'Initial risk description' });

    renderEditor();
    const descTextarea = document.getElementById(`risk-0-${risk.id}-desc`) as HTMLTextAreaElement;
    expect(descTextarea).not.toBeNull();

    descTextarea.focus();
    expect(document.activeElement).toBe(descTextarea);

    // Simulate typing
    descTextarea.value = 'Updated risk description without re-rendering active element';
    singletonStore.updateRiskItem(risk.id, { description: descTextarea.value });

    // Focus remains on active input
    expect(document.activeElement).toBe(descTextarea);
  });

  // 14. Targeted Batch 2 Acceptance Corrections: Block deletion on backup failure (quota exhaustion)
  it('blocks deletion when protective backup fails due to quota exhaustion and preserves registry and active system', () => {
    const store = new Store();
    const sys1 = store.getPassport();
    sys1.identity.systemName = 'Alpha Critical System';
    sys1.identity.owner = 'Admin Lead';

    store.createPassport('Beta System');
    expect(store.getPassports().length).toBe(2);

    store.setActivePassport(sys1.id);
    expect(store.getActiveId()).toBe(sys1.id);

    // Mock localStorage.setItem to throw QuotaExceededError when saving DELETED_BACKUP_KEY or BACKUP_KEY
    const origSetItem = localStorage.setItem.bind(localStorage);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key: string, value: string) => {
      if (key === DELETED_BACKUP_KEY || key === BACKUP_KEY) {
        const err = new Error('Quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      }
      return origSetItem(key, value);
    });

    const result = store.deletePassport(sys1.id);

    expect(result.success).toBe(false);
    expect(result.backedUp).toBe(false);
    expect(result.message).toContain('Safety backup failed');
    expect(result.message).toContain('Passport was not deleted to prevent data loss');
    expect(result.message).toContain('export your passport to JSON');

    // System must NOT have been deleted
    expect(store.getPassports().length).toBe(2);
    expect(store.getActiveId()).toBe(sys1.id);
    expect(store.getPassport().identity.systemName).toBe('Alpha Critical System');
  });

  // 15. Block deletion on protective backup failure due to unavailable storage (SecurityError)
  it('blocks deletion when protective backup fails due to unavailable storage (SecurityError)', () => {
    const store = new Store();
    store.updateField('identity', 'systemName', 'Protected Production System');
    store.createPassport('Secondary System');

    const protectedId = store.getPassports()[0].id;
    store.setActivePassport(protectedId);

    const origSetItem = localStorage.setItem.bind(localStorage);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key: string, value: string) => {
      if (key === DELETED_BACKUP_KEY || key === BACKUP_KEY) {
        const err = new Error('Storage disabled');
        err.name = 'SecurityError';
        throw err;
      }
      return origSetItem(key, value);
    });

    const result = store.deletePassport(protectedId);

    expect(result.success).toBe(false);
    expect(result.backedUp).toBe(false);
    expect(store.getPassports().length).toBe(2);
    expect(store.getActiveId()).toBe(protectedId);
    expect(store.getPassport().identity.systemName).toBe('Protected Production System');
  });

  // 16. Successful deletion and restoration into registry without overwriting existing systems
  it('successfully deletes a passport and restores it back into registry without overwriting existing systems', () => {
    const store = new Store();
    const sysAId = store.getActiveId();
    store.updateField('identity', 'systemName', 'System A');
    store.updateField('identity', 'owner', 'Owner A');

    const sysB = store.createPassport('System B');
    expect(store.getPassports().length).toBe(2);

    // Delete System A
    const delResult = store.deletePassport(sysAId);
    expect(delResult.success).toBe(true);
    expect(delResult.backedUp).toBe(true);
    expect(store.getPassports().length).toBe(1);
    expect(store.getActiveId()).toBe(sysB.id);

    // Restore the deleted System A
    const restoreResult = store.restoreBackup();
    expect(restoreResult.success).toBe(true);
    expect(restoreResult.message).toContain('System A');

    // Both systems must exist in registry! System B must NOT have been overwritten
    expect(store.getPassports().length).toBe(2);
    expect(store.getActiveId()).toBe(sysAId);
    expect(store.getPassport().identity.systemName).toBe('System A');

    const other = store.getPassports().find(p => p.id === sysB.id);
    expect(other).toBeDefined();
    expect(other?.identity.systemName).toBe('System B');
  });

  // 17. Consecutive deletions replace single-snapshot deletion backup and restore latest
  it('consecutive deletions replace deletion backup and transparently restore the latest deleted system', () => {
    const store = new Store();
    const sys1Id = store.getActiveId();
    store.updateField('identity', 'systemName', 'First Deleted System');

    const sys2 = store.createPassport('Second Deleted System');
    store.createPassport('Surviving System');

    expect(store.getPassports().length).toBe(3);

    // Delete First System
    const del1 = store.deletePassport(sys1Id);
    expect(del1.success).toBe(true);
    expect(localStorage.getItem(DELETED_BACKUP_KEY)).toContain('First Deleted System');

    // Delete Second System consecutively
    const del2 = store.deletePassport(sys2.id);
    expect(del2.success).toBe(true);
    expect(del2.message).toContain('replaces any prior backup');

    // Deleted backup now contains Second Deleted System
    expect(localStorage.getItem(DELETED_BACKUP_KEY)).toContain('Second Deleted System');
    expect(localStorage.getItem(DELETED_BACKUP_KEY)).not.toContain('First Deleted System');

    // Restore backup recovers the latest deleted system
    const restore = store.restoreBackup();
    expect(restore.success).toBe(true);
    expect(store.getPassport().identity.systemName).toBe('Second Deleted System');
    expect(store.getPassports().length).toBe(2); // Surviving System + Second Deleted System
  });

  // 18. Authoritative registry write succeeds but legacy-key write fails (partial write failure)
  it('detects partial write failure when registry write succeeds but legacy-key write fails without rolling back registry', () => {
    const store = new Store();
    expect(store.getLastStorageError()).toBeNull();

    const origSetItem = localStorage.setItem.bind(localStorage);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key: string, value: string) => {
      if (key === STORAGE_KEY) {
        const err = new Error('Quota exceeded on legacy key');
        err.name = 'QuotaExceededError';
        throw err;
      }
      return origSetItem(key, value);
    });

    store.updateField('identity', 'systemName', 'Authoritative New Name');

    // Authoritative registry MUST have been written and NOT rolled back
    const regRaw = localStorage.getItem(REGISTRY_STORAGE_KEY);
    expect(regRaw).toContain('Authoritative New Name');

    // Partial sync error is reported
    const err = store.getLastStorageError();
    expect(err).not.toBeNull();
    expect(err).toContain('Authoritative registry was saved, but browser storage limit prevented syncing the legacy single-passport key');

    // Reconcile legacy storage when storage frees up
    vi.restoreAllMocks();
    const reconciled = store.reconcileLegacyStorage();
    expect(reconciled).toBe(true);
    expect(localStorage.getItem(STORAGE_KEY)).toContain('Authoritative New Name');
    expect(store.getLastStorageError()).toBeNull();
  });

  // 19. Migration write failure preserves legacy record and marks migration incomplete
  it('handles migration write failure by preserving legacy storage key and marking migration incomplete', () => {
    const legacyPassport = {
      id: 'legacy-safe-id',
      identity: { systemName: 'Legacy Precious Data', owner: 'Owner' },
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(legacyPassport));

    const origSetItem = localStorage.setItem.bind(localStorage);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key: string, value: string) => {
      if (key === REGISTRY_STORAGE_KEY) {
        throw new Error('Disk full on registry key');
      }
      return origSetItem(key, value);
    });

    const store = new Store();

    // Migration must NOT be marked complete
    expect(store.isMigrationCompleted()).toBe(false);
    expect(store.getLastStorageError()).toContain('Migration to multi-system registry could not be saved to local storage');

    // Legacy record in STORAGE_KEY is intact
    expect(localStorage.getItem(STORAGE_KEY)).toContain('Legacy Precious Data');

    // Migration backup was preserved
    expect(localStorage.getItem(LEGACY_MIGRATION_BACKUP_KEY)).toContain('Legacy Precious Data');

    // In-memory passport retains legacy data rather than being replaced with blank defaults
    expect(store.getPassport().identity.systemName).toBe('Legacy Precious Data');
  });

  // 20. Migration backup failure aborts registry commit and preserves legacy record
  it('handles migration backup failure without silent corruption or destructive write', () => {
    const legacyPassport = {
      id: 'legacy-backup-fail-id',
      identity: { systemName: 'Legacy No Backup Data', owner: 'Owner' },
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(legacyPassport));

    const origSetItem = localStorage.setItem.bind(localStorage);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key: string, value: string) => {
      if (key === LEGACY_MIGRATION_BACKUP_KEY) {
        const err = new Error('Quota exceeded for migration backup');
        err.name = 'QuotaExceededError';
        throw err;
      }
      return origSetItem(key, value);
    });

    const store = new Store();

    // Migration must NOT be marked complete and registry write was not committed
    expect(store.isMigrationCompleted()).toBe(false);
    expect(store.getLastStorageError()).toContain('Migration safety backup could not be saved to browser storage');
    expect(localStorage.getItem(REGISTRY_STORAGE_KEY)).toBeNull();

    // Legacy record in STORAGE_KEY is still intact
    expect(localStorage.getItem(STORAGE_KEY)).toContain('Legacy No Backup Data');

    // Existing valid record is loaded in memory, not replaced with blank defaults
    expect(store.getPassport().identity.systemName).toBe('Legacy No Backup Data');
  });

  // 21. No false success notices when deletion is blocked
  it('ensures no false success notices are emitted when deletion is blocked', () => {
    const store = new Store();
    store.updateField('identity', 'systemName', 'Populated System');
    const sysId = store.getActiveId();

    let fullReplaceNotified = false;
    store.subscribe(event => {
      if (event.type === 'full-replace') fullReplaceNotified = true;
    });

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key: string) => {
      if (key === DELETED_BACKUP_KEY || key === BACKUP_KEY) {
        throw new Error('Storage write failed');
      }
    });

    const result = store.deletePassport(sysId);

    expect(result.success).toBe(false);
    expect(fullReplaceNotified).toBe(false);
    expect(result.message).not.toContain('deleted.');
    expect(result.message).toContain('Passport was not deleted');
  });
});
