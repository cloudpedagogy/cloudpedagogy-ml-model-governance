/**
 * Runtime schema validation and migration for GovernancePassport records.
 * Ensures backward compatibility with legacy passports while rejecting corrupted payloads.
 */

import {
  APPROVAL_STATUSES,
  type ApprovalStatus,
  type GovernancePassport,
  type Identity,
  type ModelDetails,
  type DataContext,
  type RiskAndImpact,
  type GovernanceAndOversight,
  type Lifecycle,
} from './types';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  passport?: GovernancePassport;
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'id-' + Math.random().toString(36).slice(2) + '-' + Date.now().toString(36);
}

export function createDefaultPassport(): GovernancePassport {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    id: generateId(),
    createdAt: now,
    updatedAt: now,
    identity: {
      systemName: '',
      owner: '',
      purpose: '',
      intendedUsers: '',
      allowedUse: '',
      disallowedUse: '',
    },
    model: {
      modelType: '',
      provider: '',
      version: '',
      performanceNotes: '',
      limitations: '',
      safetyNotes: '',
      transparencyNotes: '',
    },
    data: {
      sources: '',
      sensitivity: '',
      provenance: '',
      biasRisks: '',
      dataQualityNotes: '',
      privacyNotes: '',
    },
    risk: {
      biasFairness: '',
      privacy: '',
      safety: '',
      misuse: '',
      overReliance: '',
      systemDrift: '',
      impactedGroups: '',
      mitigations: '',
    },
    governance: {
      humanOversight: '',
      decisionBoundaries: '',
      escalationRules: '',
      accountabilityOwner: '',
      approvalStatus: 'Draft',
      reviewFrequency: '',
    },
    lifecycle: {
      lastReviewDate: '',
      nextReviewDate: '',
      changes: '',
      incidents: '',
      retirementPlan: '',
    },
    capabilityNotes: '',
    governanceNotes: '',
  };
}

/**
 * Checks whether a passport contains meaningful user content (as opposed to default empty state).
 */
export function isPassportPopulated(passport: GovernancePassport | null | undefined): boolean {
  if (!passport) return false;
  const i = passport.identity;
  if (i && (i.systemName?.trim() || i.owner?.trim() || i.purpose?.trim())) {
    return true;
  }
  const m = passport.model;
  if (m && (m.modelType?.trim() || m.provider?.trim() || m.performanceNotes?.trim())) {
    return true;
  }
  const r = passport.risk;
  if (r && (r.mitigations?.trim() || r.safety?.trim() || r.biasFairness?.trim())) {
    return true;
  }
  return false;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function safeString(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  return '';
}

/**
 * Validates any unknown input against the GovernancePassport schema.
 * Rejects completely invalid structures and provides clear error messages.
 * Normalizes partial or legacy valid records, preserving valid unknown properties.
 */
export function validatePassport(input: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!isPlainObject(input)) {
    return {
      valid: false,
      errors: ['Input must be a valid JSON object. Received: ' + (input === null ? 'null' : typeof input)],
      warnings: [],
    };
  }

  // Prevent prototype pollution
  if ('__proto__' in input || 'constructor' in input) {
    const rawKeys = Object.keys(input);
    if (rawKeys.includes('__proto__') || rawKeys.includes('constructor')) {
      return {
        valid: false,
        errors: ['Payload contains disallowed prototype properties.'],
        warnings: [],
      };
    }
  }

  const sections = ['identity', 'model', 'data', 'risk', 'governance', 'lifecycle'] as const;
  
  // Check if at least one recognizable section or passport property exists
  const hasRecognizedSection = sections.some(s => s in input);
  const hasIdentityFields = isPlainObject(input.identity) || ('systemName' in input);
  
  if (!hasRecognizedSection && !hasIdentityFields && !('id' in input)) {
    return {
      valid: false,
      errors: ['Object does not appear to be an AI Governance Passport. Missing core sections.'],
      warnings: [],
    };
  }

  const defaultPassport = createDefaultPassport();

  // Validate or normalize ID
  let id = safeString(input.id).trim();
  if (!id) {
    id = generateId();
    warnings.push('Record was missing an ID; generated a new ID.');
  }

  // Validate or normalize timestamps
  let createdAt = safeString(input.createdAt).trim();
  if (!createdAt || isNaN(new Date(createdAt).getTime())) {
    createdAt = new Date().toISOString();
    warnings.push('Record was missing or had an invalid createdAt timestamp; initialized to current time.');
  }

  let updatedAt = safeString(input.updatedAt).trim();
  if (!updatedAt || isNaN(new Date(updatedAt).getTime())) {
    updatedAt = new Date().toISOString();
  }

  // Section: Identity
  let identity: Identity;
  if (input.identity !== undefined && !isPlainObject(input.identity)) {
    errors.push('Section "identity" must be an object.');
    identity = defaultPassport.identity;
  } else {
    const rawIdentity = (input.identity || {}) as Record<string, unknown>;
    identity = {
      systemName: safeString(rawIdentity.systemName),
      owner: safeString(rawIdentity.owner),
      purpose: safeString(rawIdentity.purpose),
      intendedUsers: safeString(rawIdentity.intendedUsers),
      allowedUse: safeString(rawIdentity.allowedUse),
      disallowedUse: safeString(rawIdentity.disallowedUse),
    };
  }

  // Section: Model
  let model: ModelDetails;
  if (input.model !== undefined && !isPlainObject(input.model)) {
    errors.push('Section "model" must be an object.');
    model = defaultPassport.model;
  } else {
    const rawModel = (input.model || {}) as Record<string, unknown>;
    model = {
      modelType: safeString(rawModel.modelType),
      provider: safeString(rawModel.provider),
      version: safeString(rawModel.version),
      performanceNotes: safeString(rawModel.performanceNotes),
      limitations: safeString(rawModel.limitations),
      safetyNotes: safeString(rawModel.safetyNotes),
      transparencyNotes: safeString(rawModel.transparencyNotes),
    };
  }

  // Section: Data
  let data: DataContext;
  if (input.data !== undefined && !isPlainObject(input.data)) {
    errors.push('Section "data" must be an object.');
    data = defaultPassport.data;
  } else {
    const rawData = (input.data || {}) as Record<string, unknown>;
    data = {
      sources: safeString(rawData.sources),
      sensitivity: safeString(rawData.sensitivity),
      provenance: safeString(rawData.provenance),
      biasRisks: safeString(rawData.biasRisks),
      dataQualityNotes: safeString(rawData.dataQualityNotes),
      privacyNotes: safeString(rawData.privacyNotes),
    };
  }

  // Section: Risk
  let risk: RiskAndImpact;
  if (input.risk !== undefined && !isPlainObject(input.risk)) {
    errors.push('Section "risk" must be an object.');
    risk = defaultPassport.risk;
  } else {
    const rawRisk = (input.risk || {}) as Record<string, unknown>;
    risk = {
      biasFairness: safeString(rawRisk.biasFairness),
      privacy: safeString(rawRisk.privacy),
      safety: safeString(rawRisk.safety),
      misuse: safeString(rawRisk.misuse),
      overReliance: safeString(rawRisk.overReliance),
      systemDrift: safeString(rawRisk.systemDrift),
      impactedGroups: safeString(rawRisk.impactedGroups),
      mitigations: safeString(rawRisk.mitigations),
    };
  }

  // Section: Governance
  let governance: GovernanceAndOversight;
  if (input.governance !== undefined && !isPlainObject(input.governance)) {
    errors.push('Section "governance" must be an object.');
    governance = defaultPassport.governance;
  } else {
    const rawGov = (input.governance || {}) as Record<string, unknown>;
    let approvalStatus: ApprovalStatus = 'Draft';
    const rawStatus = safeString(rawGov.approvalStatus).trim();
    if (APPROVAL_STATUSES.includes(rawStatus as ApprovalStatus)) {
      approvalStatus = rawStatus as ApprovalStatus;
    } else if (rawStatus) {
      warnings.push(`Unrecognized approvalStatus "${rawStatus}". Defaulted to "Draft".`);
    }

    governance = {
      humanOversight: safeString(rawGov.humanOversight),
      decisionBoundaries: safeString(rawGov.decisionBoundaries),
      escalationRules: safeString(rawGov.escalationRules),
      accountabilityOwner: safeString(rawGov.accountabilityOwner),
      approvalStatus,
      reviewFrequency: safeString(rawGov.reviewFrequency),
    };
  }

  // Section: Lifecycle
  let lifecycle: Lifecycle;
  if (input.lifecycle !== undefined && !isPlainObject(input.lifecycle)) {
    errors.push('Section "lifecycle" must be an object.');
    lifecycle = defaultPassport.lifecycle;
  } else {
    const rawLife = (input.lifecycle || {}) as Record<string, unknown>;
    lifecycle = {
      lastReviewDate: safeString(rawLife.lastReviewDate),
      nextReviewDate: safeString(rawLife.nextReviewDate),
      changes: safeString(rawLife.changes),
      incidents: safeString(rawLife.incidents),
      retirementPlan: safeString(rawLife.retirementPlan),
    };
  }

  if (errors.length > 0) {
    return {
      valid: false,
      errors,
      warnings,
    };
  }

  // Preserve unknown top-level legacy / extension fields
  const preservedKeys: Record<string, unknown> = {};
  const standardKeys = new Set([
    'schemaVersion',
    'id',
    'createdAt',
    'updatedAt',
    'identity',
    'model',
    'data',
    'risk',
    'governance',
    'lifecycle',
    'capabilityNotes',
    'governanceNotes',
  ]);

  for (const [key, value] of Object.entries(input)) {
    if (!standardKeys.has(key)) {
      preservedKeys[key] = value;
    }
  }

  const passport: GovernancePassport = {
    schemaVersion: typeof input.schemaVersion === 'number' ? input.schemaVersion : 1,
    id,
    createdAt,
    updatedAt,
    identity,
    model,
    data,
    risk,
    governance,
    lifecycle,
    capabilityNotes: safeString(input.capabilityNotes),
    governanceNotes: safeString(input.governanceNotes),
    ...preservedKeys,
  };

  return {
    valid: true,
    errors: [],
    warnings,
    passport,
  };
}
