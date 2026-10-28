/**
 * Hardened State Store with error handling, corruption recovery, and safe persistence.
 */

import type { GovernancePassport, StoreEvent } from './types';
import {
  createDefaultPassport,
  generateId,
  isPassportPopulated,
  validatePassport,
} from './validation';

export const STORAGE_KEY = 'cp_governance_passport';
export const BACKUP_KEY = 'cp_governance_passport_backup';
export const CORRUPTED_KEY = 'cp_governance_passport_corrupted';

export interface StorageNotice {
  type: 'error' | 'warning' | 'info';
  message: string;
  rawCorruptedData?: string;
}

export class Store {
  private passport: GovernancePassport;
  private listeners: ((event: StoreEvent) => void)[] = [];
  private lastStorageError: string | null = null;
  private corruptedNotice: StorageNotice | null = null;

  constructor() {
    this.passport = this.loadInitialPassport();
  }

  private loadInitialPassport(): GovernancePassport {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      console.error('Failed to read from localStorage:', e);
      this.lastStorageError = 'Unable to read from local storage. Privacy mode may be enabled.';
      return createDefaultPassport();
    }

    if (!saved) {
      return createDefaultPassport();
    }

    try {
      const parsed = JSON.parse(saved);
      const validation = validatePassport(parsed);

      if (validation.valid && validation.passport) {
        return validation.passport;
      }

      // Structure was not recognized as a valid passport
      this.preserveCorruptedData(saved, 'Stored passport data was invalid or malformed.');
      return createDefaultPassport();
    } catch (parseError) {
      // Syntax error in stored JSON
      this.preserveCorruptedData(saved, 'Stored passport data was corrupted and could not be parsed as JSON.');
      return createDefaultPassport();
    }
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

  public getPassport(): GovernancePassport {
    return this.passport;
  }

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
    if (!isPassportPopulated(this.passport)) {
      return false;
    }
    try {
      localStorage.setItem(BACKUP_KEY, JSON.stringify(this.passport));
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

      // Snapshot current data into backup before restoring
      this.createBackup();

      this.passport = validation.passport;
      this.passport.updatedAt = new Date().toISOString();
      this.save();
      this.notify({ type: 'full-replace' });
      return { success: true, message: 'Passport successfully restored from backup.' };
    } catch (e) {
      console.error('Failed to restore backup:', e);
      return { success: false, message: 'Failed to restore backup.' };
    }
  }

  /**
   * Updates a single field within a section or at root.
   * Emits a lightweight 'field-update' event so the active editor input is not destroyed!
   */
  public updateField(
    section: keyof GovernancePassport | null,
    field: string,
    value: string
  ): void {
    if (section && typeof this.passport[section] === 'object' && this.passport[section] !== null) {
      this.passport = {
        ...this.passport,
        [section]: {
          ...(this.passport[section] as Record<string, unknown>),
          [field]: value,
        },
        updatedAt: new Date().toISOString(),
      };
    } else {
      this.passport = {
        ...this.passport,
        [field]: value,
        updatedAt: new Date().toISOString(),
      };
    }

    this.save();
    this.notify({
      type: 'field-update',
      section,
      field,
      value,
    });
  }

  public updatePassport(updates: Partial<GovernancePassport>): void {
    this.passport = {
      ...this.passport,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    this.save();
    this.notify({ type: 'full-replace' });
  }

  public updateSection<K extends keyof GovernancePassport>(
    section: K,
    updates: Partial<GovernancePassport[K]>
  ): void {
    if (typeof this.passport[section] === 'object' && this.passport[section] !== null) {
      this.passport = {
        ...this.passport,
        [section]: {
          ...(this.passport[section] as object),
          ...updates,
        },
        updatedAt: new Date().toISOString(),
      };
      this.save();
      this.notify({
        type: 'field-update',
        section,
      });
    }
  }

  public reset(): { success: boolean; backedUp: boolean; error?: string } {
    let backedUp = false;
    if (isPassportPopulated(this.passport)) {
      backedUp = this.createBackup();
      if (!backedUp) {
        return {
          success: false,
          backedUp: false,
          error: 'Safety backup failed (storage full or unavailable). Passport was not reset to prevent data loss. Please export your passport to JSON first.',
        };
      }
    }
    this.passport = createDefaultPassport();
    this.save();
    this.notify({ type: 'full-replace' });
    return { success: true, backedUp };
  }

  public loadDemoData(): { success: boolean; backedUp: boolean; error?: string } {
    let backedUp = false;
    if (isPassportPopulated(this.passport)) {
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
    this.passport = {
      schemaVersion: 1,
      id: generateId(),
      createdAt: now,
      updatedAt: now,
      identity: {
        systemName: 'EduAssist AI',
        owner: 'Learning Innovation Lab',
        purpose: 'Provide real-time feedback to students on essay writing.',
        intendedUsers: 'K-12 students and teachers.',
        allowedUse: 'Formative assessment and writing support.',
        disallowedUse: 'Final grading without human review.',
      },
      model: {
        modelType: 'Large Language Model (LLM)',
        provider: 'OpenSource AI Collective',
        version: 'v2.1-base',
        performanceNotes: '92% accuracy on grammar detection.',
        limitations: 'May struggle with highly technical or poetic language.',
        safetyNotes: 'Content filtering enabled for age-appropriate responses.',
        transparencyNotes: 'System prompts available upon request.',
      },
      data: {
        sources: 'Curated educational dataset (OpenEdu-2024).',
        sensitivity: 'Student work samples (PII removed).',
        provenance: 'Internal collection + Open data sources.',
        biasRisks: 'Eurocentric bias in writing style preferences.',
        dataQualityNotes: 'Verified by educational subject matter experts.',
        privacyNotes: 'Data encrypted in transit and at rest.',
      },
      risk: {
        biasFairness: 'Potential to penalize non-native English speakers.',
        privacy: 'Accidental leak of student identity through writing patterns.',
        safety: 'Generation of inappropriate educational content.',
        misuse: 'Students using it to write full essays (plagiarism).',
        overReliance: 'Teachers blindly following AI suggestions.',
        systemDrift: 'Model performance decay over academic year.',
        impactedGroups: 'Non-native English speakers, students with disabilities.',
        mitigations: 'Human-in-the-loop review, bias monitoring dashboard.',
      },
      governance: {
        humanOversight: 'Teachers must approve all AI-generated feedback.',
        decisionBoundaries: 'AI cannot assign grades or change enrollment status.',
        escalationRules: 'Inappropriate outputs flagged to IT support.',
        accountabilityOwner: 'Director of Educational Technology.',
        approvalStatus: 'Approved',
        reviewFrequency: 'Quarterly',
      },
      lifecycle: {
        lastReviewDate: '2024-03-15',
        nextReviewDate: '2024-06-15',
        changes: 'Updated content filters for better safety.',
        incidents: 'No major incidents reported.',
        retirementPlan: 'Scheduled for reassessment in 2026.',
      },
      capabilityNotes: 'Developing multimodal support for image-based prompts.',
      governanceNotes: 'Aligned with EU AI Act draft requirements for education.',
    };
    this.save();
    this.notify({ type: 'full-replace' });
    return { success: true, backedUp };
  }

  public importJSON(jsonStr: string): { success: boolean; backedUp: boolean; errors: string[]; warnings: string[] } {
    try {
      const parsed = JSON.parse(jsonStr);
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
      if (isPassportPopulated(this.passport)) {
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

      this.passport = validation.passport;
      this.passport.updatedAt = new Date().toISOString();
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

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.passport));
      if (this.lastStorageError) {
        this.lastStorageError = null;
        this.notify({ type: 'storage-error', message: '' });
      }
    } catch (err: any) {
      console.error('Failed to save passport to localStorage:', err);
      const isQuota = err?.name === 'QuotaExceededError' || err?.code === 22 || err?.number === -2147024882;
      this.lastStorageError = isQuota
        ? 'Browser storage quota exceeded. Your changes cannot be saved locally. Please export to JSON to prevent data loss.'
        : 'Failed to write to browser local storage. Please export your passport to JSON to avoid data loss.';
      this.notify({
        type: 'storage-error',
        message: this.lastStorageError,
      });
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
