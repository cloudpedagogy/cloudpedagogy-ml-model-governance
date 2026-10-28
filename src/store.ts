/**
 * Hardened State Store with Multi-System Registry, safe migration,
 * corruption recovery, and robust persistence.
 */

import type {
  GovernancePassport,
  PassportRegistry,
  StoreEvent,
  RiskSummaryItem,
  EvaluationItem,
  EvidenceItem,
  ReviewEvent,
} from './types';
import {
  createDefaultPassport,
  generateId,
  isPassportPopulated,
  validatePassport,
  validateRegistry,
} from './validation';

export const STORAGE_KEY = 'cp_governance_passport'; // Legacy Batch 1 single-passport key
export const REGISTRY_STORAGE_KEY = 'cp_governance_registry_v2'; // Batch 2 multi-system registry
export const BACKUP_KEY = 'cp_governance_passport_backup'; // Active/last deleted passport backup
export const REGISTRY_BACKUP_KEY = 'cp_governance_registry_backup';
export const LEGACY_MIGRATION_BACKUP_KEY = 'cp_governance_legacy_backup';
export const DELETED_BACKUP_KEY = 'cp_governance_deleted_passport_backup';
export const CORRUPTED_KEY = 'cp_governance_passport_corrupted';

export interface StorageNotice {
  type: 'error' | 'warning' | 'info';
  message: string;
  rawCorruptedData?: string;
}

export class Store {
  private registry: PassportRegistry;
  private listeners: ((event: StoreEvent) => void)[] = [];
  private lastStorageError: string | null = null;
  private corruptedNotice: StorageNotice | null = null;
  private migrationCompleted = false;

  constructor() {
    this.registry = this.initializeRegistry();
  }

  /**
   * Initializes registry with safe migration from single passport storage if needed.
   */
  private initializeRegistry(): PassportRegistry {
    // 1. Try reading modern Multi-System Registry
    let registryRaw: string | null = null;
    try {
      registryRaw = localStorage.getItem(REGISTRY_STORAGE_KEY);
    } catch (e) {
      console.error('Failed to read registry from localStorage:', e);
      this.lastStorageError = 'Unable to read from local storage. Privacy mode may be enabled.';
      return this.createDefaultRegistry();
    }

    if (registryRaw) {
      try {
        const parsed = JSON.parse(registryRaw);
        const result = validateRegistry(parsed);
        if (result.valid && result.registry) {
          return result.registry;
        }
        this.preserveCorruptedData(registryRaw, 'Stored registry data was malformed or invalid.');
      } catch (parseError) {
        this.preserveCorruptedData(registryRaw, 'Stored registry data was corrupted and could not be parsed.');
      }
    }

    // 2. Migration: Check if legacy single-passport storage exists
    let legacyRaw: string | null = null;
    try {
      legacyRaw = localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      console.error('Failed to read legacy passport from localStorage:', e);
    }

    if (legacyRaw !== null) {
      try {
        const parsedLegacy = JSON.parse(legacyRaw);
        const validation = validatePassport(parsedLegacy);
        if (validation.valid && validation.passport) {
          const legacyPassport = validation.passport;
          const migratedRegistry: PassportRegistry = {
            version: 2,
            activeId: legacyPassport.id,
            passports: [legacyPassport],
          };

          // 2a. Preserve legacy data safely into migration backup before modifying registry
          try {
            localStorage.setItem(LEGACY_MIGRATION_BACKUP_KEY, legacyRaw);
          } catch (migErr) {
            console.warn('Could not write legacy migration backup:', migErr);
            this.migrationCompleted = false;
            this.lastStorageError = 'Migration safety backup could not be saved to browser storage (storage full or unavailable). Registry migration was not committed to storage to protect legacy data. Your legacy passport is loaded in memory; please export to JSON.';
            return migratedRegistry;
          }

          // 2b. Validate and verify authoritative registry storage write
          try {
            localStorage.setItem(REGISTRY_STORAGE_KEY, JSON.stringify(migratedRegistry));
            const readBack = localStorage.getItem(REGISTRY_STORAGE_KEY);
            if (readBack) {
              this.migrationCompleted = true;
              return migratedRegistry;
            }
            throw new Error('Registry write verification failed');
          } catch (writeErr) {
            console.error('Failed to write migrated registry to storage:', writeErr);
            this.migrationCompleted = false;
            this.lastStorageError = 'Migration to multi-system registry could not be saved to local storage. Your legacy record and migration backup remain intact in browser storage. Please export to JSON.';
            return migratedRegistry;
          }
        } else {
          this.preserveCorruptedData(legacyRaw, 'Legacy stored passport data was malformed.');
        }
      } catch (parseErr) {
        this.preserveCorruptedData(legacyRaw, 'Legacy stored passport data was corrupted and could not be parsed.');
      }
    }

    // 3. Fallback: Initialize fresh registry with a default passport
    return this.createDefaultRegistry();
  }

  private createDefaultRegistry(): PassportRegistry {
    const defaultP = createDefaultPassport();
    return {
      version: 2,
      activeId: defaultP.id,
      passports: [defaultP],
    };
  }

  private preserveCorruptedData(rawData: string, reason: string): void {
    let savedToRecovery = false;
    try {
      localStorage.setItem(CORRUPTED_KEY, rawData);
      savedToRecovery = true;
    } catch (e) {
      console.warn('Could not store corrupted data backup in localStorage:', e);
    }

    const locationText = savedToRecovery
      ? 'A copy has been preserved in recovery storage.'
      : 'Recovery storage write failed (storage may be full). Raw corrupted data is retained in memory.';

    this.corruptedNotice = {
      type: 'warning',
      message: `${reason} ${locationText} The editor loaded with a fresh passport so you can continue working without a blank screen.`,
      rawCorruptedData: rawData,
    };
  }

  public getCorruptedNotice(): StorageNotice | null {
    return this.corruptedNotice;
  }

  public clearCorruptedNotice(): void {
    this.corruptedNotice = null;
  }

  public getLastStorageError(): string | null {
    return this.lastStorageError;
  }

  public isMigrationCompleted(): boolean {
    return this.migrationCompleted;
  }

  // --- Registry & Passport Access ---

  public getRegistry(): PassportRegistry {
    return this.registry;
  }

  public getPassports(): GovernancePassport[] {
    return this.registry.passports;
  }

  public getActiveId(): string {
    return this.registry.activeId;
  }

  public getPassport(): GovernancePassport {
    const active = this.registry.passports.find(p => p.id === this.registry.activeId);
    if (active) return active;
    if (this.registry.passports.length > 0) {
      this.registry.activeId = this.registry.passports[0].id;
      return this.registry.passports[0];
    }
    // If somehow empty, create default
    const fresh = createDefaultPassport();
    this.registry.passports.push(fresh);
    this.registry.activeId = fresh.id;
    return fresh;
  }

  public setActivePassport(id: string): boolean {
    const target = this.registry.passports.find(p => p.id === id);
    if (!target) return false;
    if (this.registry.activeId === id) return true;

    this.registry.activeId = id;
    this.save();
    this.notify({
      type: 'registry-switched',
      passportId: id,
    });
    return true;
  }

  public createPassport(systemName?: string): GovernancePassport {
    const newPassport = createDefaultPassport();
    if (systemName && systemName.trim()) {
      newPassport.identity.systemName = systemName.trim();
    }
    this.registry.passports.push(newPassport);
    this.registry.activeId = newPassport.id;
    this.save();
    this.notify({
      type: 'full-replace',
      passportId: newPassport.id,
    });
    return newPassport;
  }

  public deletePassport(id: string): { success: boolean; backedUp: boolean; message: string } {
    const index = this.registry.passports.findIndex(p => p.id === id);
    if (index === -1) {
      return { success: false, backedUp: false, message: 'System passport not found.' };
    }

    const targetPassport = this.registry.passports[index];
    const systemName = targetPassport.identity?.systemName?.trim() || 'Untitled AI System';
    const isPopulated = isPassportPopulated(targetPassport);
    let backedUp = false;

    // Protective backup before deleting populated data
    if (isPopulated) {
      try {
        localStorage.setItem(DELETED_BACKUP_KEY, JSON.stringify(targetPassport));
        localStorage.setItem(BACKUP_KEY, JSON.stringify(targetPassport));
        backedUp = true;
        this.notify({ type: 'backup-changed' });
      } catch (e) {
        console.error('Failed to create protective deletion backup:', e);
        return {
          success: false,
          backedUp: false,
          message: 'Safety backup failed (storage full or unavailable). Passport was not deleted to prevent data loss. Please export your passport to JSON first.',
        };
      }
    }

    // Deletion proceeds only after protective backup succeeds (or record was default/unpopulated)
    this.registry.passports.splice(index, 1);

    // If no passports remain, create a fresh default passport
    if (this.registry.passports.length === 0) {
      const defaultP = createDefaultPassport();
      this.registry.passports.push(defaultP);
      this.registry.activeId = defaultP.id;
    } else if (this.registry.activeId === id) {
      this.registry.activeId = this.registry.passports[0].id;
    }

    this.save();
    this.notify({ type: 'full-replace' });
    return {
      success: true,
      backedUp,
      message: backedUp
        ? `Passport "${systemName}" deleted. A safety recovery backup was preserved (replaces any prior backup).`
        : `Passport "${systemName}" deleted.`,
    };
  }

  // --- Backup & Restore ---

  public hasBackup(): boolean {
    try {
      const backup = localStorage.getItem(BACKUP_KEY);
      return typeof backup === 'string' && backup.trim().length > 0;
    } catch {
      return false;
    }
  }

  public getBackupRaw(): string | null {
    try {
      return localStorage.getItem(BACKUP_KEY);
    } catch {
      return null;
    }
  }

  public createBackup(): boolean {
    const current = this.getPassport();
    if (!isPassportPopulated(current)) {
      return false;
    }
    try {
      localStorage.setItem(BACKUP_KEY, JSON.stringify(current));
      this.notify({ type: 'backup-changed' });
      return true;
    } catch (e) {
      console.error('Failed to create backup:', e);
      return false;
    }
  }

  public restoreBackup(): { success: boolean; message: string } {
    try {
      const rawBackup = localStorage.getItem(BACKUP_KEY);
      if (!rawBackup) {
        return { success: false, message: 'No backup found in local storage.' };
      }

      const parsed = JSON.parse(rawBackup);
      const validation = validatePassport(parsed);
      if (!validation.valid || !validation.passport) {
        return { success: false, message: 'Backup data was corrupted or invalid.' };
      }

      // Snapshot current data into backup before restoring if populated
      this.createBackup();

      const restored = validation.passport;
      restored.updatedAt = new Date().toISOString();

      // Check if restored passport matches an existing system in registry
      const existingIdx = this.registry.passports.findIndex(p => p.id === restored.id);
      if (existingIdx !== -1) {
        // Restoring a backup of an existing system (e.g. after reset or demo load)
        this.registry.passports[existingIdx] = restored;
        this.registry.activeId = restored.id;
      } else {
        // Restoring a deleted system that is no longer in registry
        const active = this.getPassport();
        if (this.registry.passports.length === 1 && !isPassportPopulated(active)) {
          // Replace empty placeholder default
          this.registry.passports = [restored];
        } else {
          // Re-insert into registry without overwriting other systems
          this.registry.passports.push(restored);
        }
        this.registry.activeId = restored.id;
      }

      this.save();
      this.notify({ type: 'full-replace' });
      return { success: true, message: `Passport "${restored.identity?.systemName || 'Restored System'}" successfully restored from backup.` };
    } catch (e) {
      console.error('Failed to restore backup:', e);
      return { success: false, message: 'Failed to restore backup.' };
    }
  }

  // --- Field Updates & Fine-grained Mutation ---

  public updateField(
    section: keyof GovernancePassport | null,
    field: string,
    value: unknown
  ): void {
    const current = this.getPassport();
    const now = new Date().toISOString();

    if (section && typeof current[section] === 'object' && current[section] !== null) {
      const secObj = current[section] as Record<string, unknown>;
      secObj[field] = value;
    } else {
      (current as Record<string, unknown>)[field] = value;
    }
    current.updatedAt = now;

    this.save();
    this.notify({
      type: 'field-update',
      section,
      field,
      value,
    });
  }

  public updateSubField(
    section: keyof GovernancePassport,
    subSection: string,
    field: string,
    value: unknown
  ): void {
    const current = this.getPassport();
    const now = new Date().toISOString();

    const secObj = current[section] as Record<string, unknown>;
    if (secObj && typeof secObj[subSection] === 'object' && secObj[subSection] !== null) {
      (secObj[subSection] as Record<string, unknown>)[field] = value;
    }
    current.updatedAt = now;

    this.save();
    this.notify({
      type: 'field-update',
      section,
      field: `${subSection}.${field}`,
      value,
    });
  }

  public updatePassport(updates: Partial<GovernancePassport>): void {
    const current = this.getPassport();
    Object.assign(current, updates);
    current.updatedAt = new Date().toISOString();

    this.save();
    this.notify({ type: 'full-replace' });
  }

  // --- Structured Risk Summaries ---

  public addRiskItem(item?: Partial<RiskSummaryItem>): RiskSummaryItem {
    const current = this.getPassport();
    if (!current.risk.items) current.risk.items = [];

    const newItem: RiskSummaryItem = {
      id: item?.id || `risk-${generateId()}`,
      description: item?.description || '',
      severity: item?.severity || 'Unassessed',
      likelihood: item?.likelihood || 'Unassessed',
      mitigation: item?.mitigation || '',
      residualRisk: item?.residualRisk || 'Unassessed',
      riskAssessmentRef: item?.riskAssessmentRef || '',
    };

    current.risk.items.push(newItem);
    current.updatedAt = new Date().toISOString();
    this.save();
    this.notify({ type: 'full-replace' });
    return newItem;
  }

  public updateRiskItem(itemId: string, updates: Partial<RiskSummaryItem>): void {
    const current = this.getPassport();
    if (!current.risk.items) return;
    const target = current.risk.items.find(i => i.id === itemId);
    if (target) {
      Object.assign(target, updates);
      current.updatedAt = new Date().toISOString();
      this.save();
      this.notify({ type: 'field-update', section: 'risk' });
    }
  }

  public removeRiskItem(itemId: string): void {
    const current = this.getPassport();
    if (!current.risk.items) return;
    current.risk.items = current.risk.items.filter(i => i.id !== itemId);
    current.updatedAt = new Date().toISOString();
    this.save();
    this.notify({ type: 'full-replace' });
  }

  // --- Evaluation & Performance Evidence ---

  public addEvaluationItem(item?: Partial<EvaluationItem>): EvaluationItem {
    const current = this.getPassport();
    if (!current.evaluations) current.evaluations = [];

    const newItem: EvaluationItem = {
      id: item?.id || `eval-${generateId()}`,
      metricName: item?.metricName || '',
      datasetOrContext: item?.datasetOrContext || '',
      observedResult: item?.observedResult || '',
      targetCriterion: item?.targetCriterion || '',
      evaluationDate: item?.evaluationDate || '',
      outcome: item?.outcome || 'Unassessed',
      supportingReference: item?.supportingReference || '',
    };

    current.evaluations.push(newItem);
    current.updatedAt = new Date().toISOString();
    this.save();
    this.notify({ type: 'full-replace' });
    return newItem;
  }

  public updateEvaluationItem(itemId: string, updates: Partial<EvaluationItem>): void {
    const current = this.getPassport();
    if (!current.evaluations) return;
    const target = current.evaluations.find(i => i.id === itemId);
    if (target) {
      Object.assign(target, updates);
      current.updatedAt = new Date().toISOString();
      this.save();
      this.notify({ type: 'field-update', section: 'evaluations' as any });
    }
  }

  public removeEvaluationItem(itemId: string): void {
    const current = this.getPassport();
    if (!current.evaluations) return;
    current.evaluations = current.evaluations.filter(i => i.id !== itemId);
    current.updatedAt = new Date().toISOString();
    this.save();
    this.notify({ type: 'full-replace' });
  }

  // --- Supporting Evidence Register ---

  public addEvidenceItem(item?: Partial<EvidenceItem>): EvidenceItem {
    const current = this.getPassport();
    if (!current.evidenceRegister) current.evidenceRegister = [];

    const newItem: EvidenceItem = {
      id: item?.id || `ev-${generateId()}`,
      title: item?.title || '',
      evidenceType: item?.evidenceType || 'Other',
      referenceLocation: item?.referenceLocation || '',
      dateOrReviewInfo: item?.dateOrReviewInfo || '',
      notes: item?.notes || '',
    };

    current.evidenceRegister.push(newItem);
    current.updatedAt = new Date().toISOString();
    this.save();
    this.notify({ type: 'full-replace' });
    return newItem;
  }

  public updateEvidenceItem(itemId: string, updates: Partial<EvidenceItem>): void {
    const current = this.getPassport();
    if (!current.evidenceRegister) return;
    const target = current.evidenceRegister.find(i => i.id === itemId);
    if (target) {
      Object.assign(target, updates);
      current.updatedAt = new Date().toISOString();
      this.save();
      this.notify({ type: 'field-update', section: 'evidenceRegister' as any });
    }
  }

  public removeEvidenceItem(itemId: string): void {
    const current = this.getPassport();
    if (!current.evidenceRegister) return;
    current.evidenceRegister = current.evidenceRegister.filter(i => i.id !== itemId);
    current.updatedAt = new Date().toISOString();
    this.save();
    this.notify({ type: 'full-replace' });
  }

  // --- Review History ---

  public addReviewEvent(event?: Partial<ReviewEvent>): ReviewEvent {
    const current = this.getPassport();
    if (!current.lifecycle.reviewHistory) current.lifecycle.reviewHistory = [];

    const newEvent: ReviewEvent = {
      id: event?.id || `rev-${generateId()}`,
      date: event?.date || new Date().toISOString().slice(0, 10),
      eventType: event?.eventType || 'Review',
      reviewers: event?.reviewers || '',
      changeSummary: event?.changeSummary || '',
      decisionAndRationale: event?.decisionAndRationale || '',
    };

    current.lifecycle.reviewHistory.push(newEvent);
    current.updatedAt = new Date().toISOString();
    this.save();
    this.notify({ type: 'full-replace' });
    return newEvent;
  }

  public updateReviewEvent(eventId: string, updates: Partial<ReviewEvent>): void {
    const current = this.getPassport();
    if (!current.lifecycle.reviewHistory) return;
    const target = current.lifecycle.reviewHistory.find(e => e.id === eventId);
    if (target) {
      Object.assign(target, updates);
      current.updatedAt = new Date().toISOString();
      this.save();
      this.notify({ type: 'field-update', section: 'lifecycle' });
    }
  }

  public removeReviewEvent(eventId: string): void {
    const current = this.getPassport();
    if (!current.lifecycle.reviewHistory) return;
    current.lifecycle.reviewHistory = current.lifecycle.reviewHistory.filter(e => e.id !== eventId);
    current.updatedAt = new Date().toISOString();
    this.save();
    this.notify({ type: 'full-replace' });
  }

  // --- Reset & Demo Data ---

  public reset(): { success: boolean; backedUp: boolean; error?: string } {
    let backedUp = false;
    const current = this.getPassport();
    if (isPassportPopulated(current)) {
      backedUp = this.createBackup();
      if (!backedUp) {
        return {
          success: false,
          backedUp: false,
          error: 'Safety backup failed (storage full or unavailable). Passport was not reset to prevent data loss. Please export your passport to JSON first.',
        };
      }
    }

    const resetP = createDefaultPassport(current.id);
    const activeIdx = this.registry.passports.findIndex(p => p.id === this.registry.activeId);
    if (activeIdx !== -1) {
      this.registry.passports[activeIdx] = resetP;
    } else {
      this.registry.passports.push(resetP);
    }

    this.save();
    this.notify({ type: 'full-replace' });
    return { success: true, backedUp };
  }

  public loadDemoData(): { success: boolean; backedUp: boolean; error?: string } {
    let backedUp = false;
    const current = this.getPassport();
    if (isPassportPopulated(current)) {
      backedUp = this.createBackup();
      if (!backedUp) {
        return {
          success: false,
          backedUp: false,
          error: 'Safety backup failed (storage full or unavailable). Demo data was not loaded to prevent data loss. Please export your passport to JSON first.',
        };
      }
    }

    const now = new Date().toISOString();
    const demoPassport: GovernancePassport = {
      schemaVersion: 2,
      id: current.id || generateId(),
      createdAt: now,
      updatedAt: now,
      identity: {
        systemName: 'EduAssist AI',
        owner: 'Learning Innovation Lab',
        purpose: 'Provide real-time formative feedback to students on essay writing and argument structure.',
        intendedUsers: 'Secondary school students (grades 9-12) and English literature teachers.',
        allowedUse: 'Formative assessment, draft feedback, and vocabulary/grammar suggestions.',
        disallowedUse: 'Summative exam grading, disciplinary evaluations, or unreviewed assessment scores.',
      },
      model: {
        modelType: 'Fine-tuned Transformer LLM (7B parameters)',
        provider: 'OpenSource AI Collective / Internal EduFineTune',
        version: 'v2.4-edu',
        performanceNotes: '92.4% grammar precision on CoNLL benchmark; 88% rubric consistency on pilot test set.',
        limitations: 'May exhibit cultural bias in stylistic preferences; lower accuracy on dialectal English.',
        safetyNotes: 'Integrated toxicity filters and prompt-injection guardrails enabled.',
        transparencyNotes: 'System prompt and rubric alignment documentation published internally.',
      },
      data: {
        sources: 'Curated open educational texts (OpenEdu-2024) and anonymized writing benchmarks.',
        sensitivity: 'Student draft samples with all direct PII scrubbed via automated NER and manual sampling.',
        provenance: 'Internal research corpus licensed under CC-BY 4.0 + anonymized school pilot samples.',
        biasRisks: 'Over-representation of standardized North American academic writing conventions.',
        dataQualityNotes: 'Double-annotated by qualified secondary English educators with inter-annotator agreement κ = 0.84.',
        privacyNotes: 'Processed in memory, ephemeral inference, zero retention for model training without explicit consent.',
      },
      risk: {
        biasFairness: 'Potential to penalize regional idiom or neurodivergent writing styles.',
        privacy: 'Accidental student personal detail leakage in long-form creative prompts.',
        safety: 'Generation of harmful or emotionally distressing critiques.',
        misuse: 'Students relying on AI generation rather than building original writing competencies.',
        overReliance: 'Teachers accepting AI feedback without verifying contextual appropriateness.',
        systemDrift: 'Model relevance decay across novel curriculum modules.',
        impactedGroups: 'ESL/EAL learners, students with learning differences, educators.',
        mitigations: 'Mandatory human educator sign-off, confidence score thresholding, student bias reporting channel.',
        items: [
          {
            id: 'risk-demo-1',
            description: 'Penalization of non-standard English dialects in vocabulary grading',
            severity: 'Medium',
            likelihood: 'Moderate',
            mitigation: 'Dialect-aware prompt instruction and human teacher review before issuing critique',
            residualRisk: 'Mitigated',
            riskAssessmentRef: 'RISK-SCAN-2024-03',
          },
          {
            id: 'risk-demo-2',
            description: 'Over-reliance by students substituting model outputs for independent composition',
            severity: 'High',
            likelihood: 'Likely',
            mitigation: 'Feedback limited to guiding questions rather than direct text generation',
            residualRisk: 'Mitigated',
            riskAssessmentRef: 'DOC-ETHICS-88',
          },
          {
            id: 'risk-demo-3',
            description: 'Zero-day model jailbreak generating inappropriate feedback',
            severity: 'Critical',
            likelihood: 'Unlikely',
            mitigation: 'Dual-layer input/output toxicity and policy filter with immediate session termination',
            residualRisk: 'Accepted',
            riskAssessmentRef: 'SEC-AUDIT-2024-Q1',
          },
        ],
      },
      governance: {
        humanOversight: 'Teachers must approve all suggested essay annotations before presentation to students.',
        decisionBoundaries: 'AI feedback is strictly advisory; no automated course grading or enrollment determinations.',
        escalationRules: 'Flagged toxicity triggers teacher notification and escalates to Academic Integrity Lead within 24h.',
        accountabilityOwner: 'Director of Educational Technology & Ethics Lead',
        roles: {
          systemOwner: 'Head of Learning Technologies (Dr. Sarah Chen)',
          technicalOwner: 'Lead ML Engineer (Marcus Vance)',
          governanceLead: 'Institutional AI Ethics & Compliance Officer (Elena Rostova)',
          authorisingDecisionMaker: 'Academic Vice President (Prof. David Thorne)',
        },
        approvalStatus: 'Approved',
        reviewFrequency: 'Quarterly',
      },
      lifecycle: {
        lastReviewDate: '2024-03-15',
        nextReviewDate: '2024-09-15',
        changes: 'Updated dialect tolerance filters and added qualitative teacher evaluation rubric.',
        incidents: 'No critical safety incidents reported in pilot semester.',
        retirementPlan: 'Scheduled for annual comprehensive review with planned model upgrade in 2026.',
        reviewHistory: [
          {
            id: 'rev-demo-1',
            date: '2024-01-10',
            eventType: 'Initial Pre-Deployment Review',
            reviewers: 'Ethics Board & ML Engineering',
            changeSummary: 'Baseline security and bias evaluation completed.',
            decisionAndRationale: 'Approved for limited 3-school pilot under strict human-in-the-loop oversight.',
          },
          {
            id: 'rev-demo-2',
            date: '2024-03-15',
            eventType: 'Quarterly Pilot Performance Review',
            reviewers: 'Elena Rostova, Dr. Sarah Chen, Marcus Vance',
            changeSummary: 'Incorporated pilot educator feedback on feedback readability.',
            decisionAndRationale: 'Full classroom approval confirmed for remaining academic year.',
          },
        ],
        retirement: {
          isRetired: false,
          retirementDate: '',
          rationale: '',
          decommissioningNotes: '',
        },
      },
      evaluations: [
        {
          id: 'eval-demo-1',
          metricName: 'Grammar Error Precision',
          datasetOrContext: 'CoNLL-2014 Benchmark Test Split',
          observedResult: '92.4%',
          targetCriterion: '>= 90.0% precision on formal writing benchmarks',
          evaluationDate: '2024-02-20',
          outcome: 'Meets Criterion',
          supportingReference: 'https://example.com/evals/grammar-2024',
        },
        {
          id: 'eval-demo-2',
          metricName: 'Teacher Usability & Trust Rating',
          datasetOrContext: 'Qualitative Pilot Survey (n=45 English Teachers)',
          observedResult: '4.4 / 5.0 satisfaction; low perceived cognitive overload',
          targetCriterion: '>= 4.0 average educator rating on feedback clarity',
          evaluationDate: '2024-03-01',
          outcome: 'Meets Criterion',
          supportingReference: 'DOC-SURVEY-Q1-2024',
        },
        {
          id: 'eval-demo-3',
          metricName: 'Dialect Bias Parity Ratio',
          datasetOrContext: 'AAVE & Regional Idiom Evaluation Corpus',
          observedResult: '0.91 parity vs standard benchmark',
          targetCriterion: '>= 0.95 parity ratio across identified student demographics',
          evaluationDate: '2024-03-10',
          outcome: 'Partially Meets',
          supportingReference: 'BIAS-REP-2024-02',
        },
      ],
      evidenceRegister: [
        {
          id: 'ev-demo-1',
          title: 'EduAssist Model Card v2.4',
          evidenceType: 'Model Card',
          referenceLocation: 'https://docs.cloudpedagogy.com/model-cards/eduassist-v2.4',
          dateOrReviewInfo: '2024-02-15 (Reviewed by ML Ops)',
          notes: 'Standardized model card documenting training parameters and benchmark scores.',
        },
        {
          id: 'ev-demo-2',
          title: 'Student Privacy & Data Protection Impact Assessment',
          evidenceType: 'Risk Assessment',
          referenceLocation: 'DPIA-EDU-2024-01',
          dateOrReviewInfo: '2024-01-05 (DPO Sign-off)',
          notes: 'Verified compliance with student privacy regulations and zero-retention policy.',
        },
        {
          id: 'ev-demo-3',
          title: 'Pedagogical Safety & Ethics Audit Report',
          evidenceType: 'Audit Report',
          referenceLocation: 'AUDIT-ETHICS-2024-A',
          dateOrReviewInfo: '2024-03-12 (Independent Board)',
          notes: 'Conducted by external academic advisory committee.',
        },
      ],
      capabilityNotes: 'Developing multimodal support for handwritten diagram interpretation.',
      governanceNotes: 'Aligned with CloudPedagogy Responsible AI Framework and EU AI Act requirements.',
    };

    const activeIdx = this.registry.passports.findIndex(p => p.id === this.registry.activeId);
    if (activeIdx !== -1) {
      this.registry.passports[activeIdx] = demoPassport;
    } else {
      this.registry.passports.push(demoPassport);
      this.registry.activeId = demoPassport.id;
    }

    this.save();
    this.notify({ type: 'full-replace' });
    return { success: true, backedUp };
  }

  // --- Import / Export ---

  public importJSON(jsonStr: string): {
    success: boolean;
    backedUp: boolean;
    errors: string[];
    warnings: string[];
  } {
    try {
      const parsed = JSON.parse(jsonStr);

      // Check if this is a Registry export
      if (typeof parsed === 'object' && parsed !== null && Array.isArray(parsed.passports)) {
        const regValidation = validateRegistry(parsed);
        if (!regValidation.valid || !regValidation.registry) {
          return {
            success: false,
            backedUp: false,
            errors: regValidation.errors,
            warnings: regValidation.warnings,
          };
        }

        // Protective backup of current active passport
        let backedUp = false;
        if (isPassportPopulated(this.getPassport())) {
          backedUp = this.createBackup();
          if (!backedUp) {
            return {
              success: false,
              backedUp: false,
              errors: ['Safety backup failed (storage full or unavailable). Import was blocked to prevent data loss. Please export current data first.'],
              warnings: regValidation.warnings,
            };
          }
        }

        this.registry = regValidation.registry;
        this.save();
        this.notify({ type: 'full-replace' });

        return {
          success: true,
          backedUp,
          errors: [],
          warnings: regValidation.warnings,
        };
      }

      // Otherwise validate as a single passport
      const validation = validatePassport(parsed);
      if (!validation.valid || !validation.passport) {
        return {
          success: false,
          backedUp: false,
          errors: validation.errors.length > 0 ? validation.errors : ['Provided JSON did not match a valid Governance Passport.'],
          warnings: validation.warnings,
        };
      }

      let backedUp = false;
      const current = this.getPassport();
      if (isPassportPopulated(current)) {
        backedUp = this.createBackup();
        if (!backedUp) {
          return {
            success: false,
            backedUp: false,
            errors: ['Safety backup failed (storage full or unavailable). Import was blocked to prevent overwriting your current data. Please export your current passport to JSON first.'],
            warnings: validation.warnings,
          };
        }
      }

      const imported = validation.passport;
      imported.updatedAt = new Date().toISOString();

      // Check if passport with same ID exists in registry
      const existingIdx = this.registry.passports.findIndex(p => p.id === imported.id);
      if (existingIdx !== -1) {
        this.registry.passports[existingIdx] = imported;
        this.registry.activeId = imported.id;
      } else if (!isPassportPopulated(current)) {
        // Active is empty default, replace it
        const curIdx = this.registry.passports.findIndex(p => p.id === current.id);
        if (curIdx !== -1) {
          this.registry.passports[curIdx] = imported;
        } else {
          this.registry.passports.push(imported);
        }
        this.registry.activeId = imported.id;
      } else {
        // Add as a new system to registry and activate it
        this.registry.passports.push(imported);
        this.registry.activeId = imported.id;
      }

      this.save();
      this.notify({ type: 'full-replace' });

      return {
        success: true,
        backedUp,
        errors: [],
        warnings: validation.warnings,
      };
    } catch (parseError: any) {
      return {
        success: false,
        backedUp: false,
        errors: [`Invalid JSON syntax: ${parseError?.message || 'Could not parse file as JSON'}`],
        warnings: [],
      };
    }
  }

  /**
   * Serializes the entire multi-system registry to pretty-printed JSON.
   */
  public exportRegistryJSON(): string {
    return JSON.stringify(this.registry, null, 2);
  }

  /**
   * Serializes the currently active AI system passport to pretty-printed JSON.
   */
  public exportPassportJSON(): string {
    return JSON.stringify(this.getPassport(), null, 2);
  }

  // --- Persistence & Storage Error Handling ---

  private save(): void {
    const active = this.getPassport();

    // 1. Authoritative write: versioned multi-system registry
    try {
      localStorage.setItem(REGISTRY_STORAGE_KEY, JSON.stringify(this.registry));
    } catch (err: any) {
      console.error('Failed to save authoritative registry to localStorage:', err);
      const isQuota = err?.name === 'QuotaExceededError' || err?.code === 22 || err?.number === -2147024882;
      this.lastStorageError = isQuota
        ? 'Browser storage quota exceeded. Authoritative registry could not be saved locally. Please export to JSON to prevent data loss.'
        : 'Failed to write authoritative registry to browser local storage. Please export your passport to JSON to avoid data loss.';
      this.notify({
        type: 'storage-error',
        message: this.lastStorageError,
      });
      return; // If authoritative write fails, do not attempt secondary sync or report success
    }

    // 2. Compatibility synchronization: keep legacy key in sync with active passport
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(active));
    } catch (legacyErr: any) {
      console.warn('Authoritative registry was saved, but legacy compatibility key sync failed:', legacyErr);
      const isQuota = legacyErr?.name === 'QuotaExceededError' || legacyErr?.code === 22 || legacyErr?.number === -2147024882;
      // Do NOT roll back authoritative registry! But notify of partial compatibility sync failure.
      this.lastStorageError = isQuota
        ? 'Authoritative registry was saved, but browser storage limit prevented syncing the legacy single-passport key.'
        : 'Authoritative registry was saved, but syncing the legacy single-passport key failed.';
      this.notify({
        type: 'storage-error',
        message: this.lastStorageError,
      });
      return;
    }

    // Both writes succeeded cleanly
    if (this.lastStorageError) {
      this.lastStorageError = null;
      this.notify({ type: 'storage-error', message: '' });
    }
  }

  /**
   * Safely attempts to reconcile/refresh the legacy compatibility key (STORAGE_KEY)
   * with the authoritative active passport.
   */
  public reconcileLegacyStorage(): boolean {
    try {
      const active = this.getPassport();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(active));
      if (this.lastStorageError?.includes('legacy')) {
        this.lastStorageError = null;
        this.notify({ type: 'storage-error', message: '' });
      }
      return true;
    } catch (e) {
      console.warn('Manual reconciliation of legacy storage key failed:', e);
      return false;
    }
  }

  public subscribe(listener: (event: StoreEvent) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notify(event: StoreEvent): void {
    this.listeners.forEach(listener => {
      try {
        listener(event);
      } catch (e) {
        console.error('Error in store listener:', e);
      }
    });
  }
}

export const store = new Store();
