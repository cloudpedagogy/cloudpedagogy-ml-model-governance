/**
 * Runtime schema validation and migration for GovernancePassport records.
 * Ensures backward compatibility with legacy passports while rejecting corrupted payloads.
 */

import {
  APPROVAL_STATUSES,
  RISK_SEVERITIES,
  RISK_LIKELIHOODS,
  RISK_DISPOSITIONS,
  EVALUATION_OUTCOMES,
  type ApprovalStatus,
  type GovernancePassport,
  type Identity,
  type ModelDetails,
  type DataContext,
  type RiskAndImpact,
  type GovernanceAndOversight,
  type Lifecycle,
  type AccountabilityRoles,
  type RiskSummaryItem,
  type EvaluationItem,
  type EvidenceItem,
  type ReviewEvent,
  type RetirementInfo,
  type ApprovalReadiness,
  type ReadinessCheckItem,
  type PassportRegistry,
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

export function createDefaultPassport(id?: string): GovernancePassport {
  const now = new Date().toISOString();
  return {
    schemaVersion: 2,
    id: id || generateId(),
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
      items: [],
    },
    governance: {
      humanOversight: '',
      decisionBoundaries: '',
      escalationRules: '',
      accountabilityOwner: '',
      roles: {
        systemOwner: '',
        technicalOwner: '',
        governanceLead: '',
        authorisingDecisionMaker: '',
      },
      approvalStatus: 'Draft',
      reviewFrequency: '',
    },
    lifecycle: {
      lastReviewDate: '',
      nextReviewDate: '',
      changes: '',
      incidents: '',
      retirementPlan: '',
      reviewHistory: [],
      retirement: {
        isRetired: false,
        retirementDate: '',
        rationale: '',
        decommissioningNotes: '',
      },
    },
    evaluations: [],
    evidenceRegister: [],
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
  if (r && (r.mitigations?.trim() || r.safety?.trim() || r.biasFairness?.trim() || (r.items && r.items.length > 0))) {
    return true;
  }
  const g = passport.governance;
  if (g?.roles && (g.roles.systemOwner?.trim() || g.roles.technicalOwner?.trim() || g.roles.governanceLead?.trim() || g.roles.authorisingDecisionMaker?.trim())) {
    return true;
  }
  if (passport.evaluations && passport.evaluations.length > 0) {
    return true;
  }
  if (passport.evidenceRegister && passport.evidenceRegister.length > 0) {
    return true;
  }
  if (passport.lifecycle?.reviewHistory && passport.lifecycle.reviewHistory.length > 0) {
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
    const rawItems = Array.isArray(rawRisk.items) ? rawRisk.items : [];
    const validItems: RiskSummaryItem[] = [];

    rawItems.forEach((item, idx) => {
      if (isPlainObject(item)) {
        const severity = RISK_SEVERITIES.includes(item.severity as any)
          ? (item.severity as any)
          : 'Unassessed';
        const likelihood = RISK_LIKELIHOODS.includes(item.likelihood as any)
          ? (item.likelihood as any)
          : 'Unassessed';
        const residualRisk = RISK_DISPOSITIONS.includes(item.residualRisk as any)
          ? (item.residualRisk as any)
          : 'Unassessed';

        validItems.push({
          id: safeString(item.id) || `risk-${idx}-${generateId()}`,
          description: safeString(item.description),
          severity,
          likelihood,
          mitigation: safeString(item.mitigation),
          residualRisk,
          riskAssessmentRef: safeString(item.riskAssessmentRef),
        });
      }
    });

    risk = {
      biasFairness: safeString(rawRisk.biasFairness),
      privacy: safeString(rawRisk.privacy),
      safety: safeString(rawRisk.safety),
      misuse: safeString(rawRisk.misuse),
      overReliance: safeString(rawRisk.overReliance),
      systemDrift: safeString(rawRisk.systemDrift),
      impactedGroups: safeString(rawRisk.impactedGroups),
      mitigations: safeString(rawRisk.mitigations),
      items: validItems,
    };
  }

  // Section: Governance & Structured Accountability
  let governance: GovernanceAndOversight;
  if (input.governance !== undefined && !isPlainObject(input.governance)) {
    errors.push('Section "governance" must be an object.');
    governance = defaultPassport.governance;
  } else {
    const rawGov = (input.governance || {}) as Record<string, unknown>;
    let approvalStatus: ApprovalStatus = 'Draft';
    const rawStatus = safeString(rawGov.approvalStatus).trim();
    let originalStatusPreserved: string | undefined = undefined;

    if (APPROVAL_STATUSES.includes(rawStatus as ApprovalStatus)) {
      approvalStatus = rawStatus as ApprovalStatus;
    } else if (rawStatus) {
      warnings.push(`Unrecognized approvalStatus "${rawStatus}". Defaulted to "Draft" and preserved original value.`);
      originalStatusPreserved = rawStatus;
    }

    // Structured roles mapping: preserve legacy fields without inventing appointments
    const rawRoles = isPlainObject(rawGov.roles) ? (rawGov.roles as Record<string, unknown>) : {};
    
    // Map legacy identity.owner to systemOwner if not specified, keeping legacy intact
    const systemOwner = safeString(rawRoles.systemOwner) || safeString(identity.owner);
    const technicalOwner = safeString(rawRoles.technicalOwner);
    const governanceLead = safeString(rawRoles.governanceLead) || safeString(rawGov.accountabilityOwner);
    const authorisingDecisionMaker = safeString(rawRoles.authorisingDecisionMaker);

    const roles: AccountabilityRoles = {
      systemOwner,
      technicalOwner,
      governanceLead,
      authorisingDecisionMaker,
    };

    governance = {
      humanOversight: safeString(rawGov.humanOversight),
      decisionBoundaries: safeString(rawGov.decisionBoundaries),
      escalationRules: safeString(rawGov.escalationRules),
      accountabilityOwner: safeString(rawGov.accountabilityOwner) || governanceLead,
      roles,
      approvalStatus,
      reviewFrequency: safeString(rawGov.reviewFrequency),
      ...(originalStatusPreserved ? { _originalApprovalStatus: originalStatusPreserved } : {}),
    };
  }

  // Section: Lifecycle & Review History
  let lifecycle: Lifecycle;
  if (input.lifecycle !== undefined && !isPlainObject(input.lifecycle)) {
    errors.push('Section "lifecycle" must be an object.');
    lifecycle = defaultPassport.lifecycle;
  } else {
    const rawLife = (input.lifecycle || {}) as Record<string, unknown>;
    const rawHistory = Array.isArray(rawLife.reviewHistory) ? rawLife.reviewHistory : [];
    const validHistory: ReviewEvent[] = [];

    rawHistory.forEach((ev, idx) => {
      if (isPlainObject(ev)) {
        validHistory.push({
          id: safeString(ev.id) || `rev-${idx}-${generateId()}`,
          date: safeString(ev.date),
          eventType: safeString(ev.eventType) || 'Review',
          reviewers: safeString(ev.reviewers),
          changeSummary: safeString(ev.changeSummary),
          decisionAndRationale: safeString(ev.decisionAndRationale),
        });
      }
    });

    const rawRetirement = isPlainObject(rawLife.retirement) ? (rawLife.retirement as Record<string, unknown>) : {};
    const retirement: RetirementInfo = {
      isRetired: Boolean(rawRetirement.isRetired) || governance.approvalStatus === 'Retired',
      retirementDate: safeString(rawRetirement.retirementDate),
      rationale: safeString(rawRetirement.rationale),
      decommissioningNotes: safeString(rawRetirement.decommissioningNotes),
    };

    lifecycle = {
      lastReviewDate: safeString(rawLife.lastReviewDate),
      nextReviewDate: safeString(rawLife.nextReviewDate),
      changes: safeString(rawLife.changes),
      incidents: safeString(rawLife.incidents),
      retirementPlan: safeString(rawLife.retirementPlan),
      reviewHistory: validHistory,
      retirement,
    };
  }

  // Section: Evaluations
  const evaluations: EvaluationItem[] = [];
  if (Array.isArray(input.evaluations)) {
    input.evaluations.forEach((item, idx) => {
      if (isPlainObject(item)) {
        const outcome = EVALUATION_OUTCOMES.includes(item.outcome as any)
          ? (item.outcome as any)
          : 'Unassessed';

        evaluations.push({
          id: safeString(item.id) || `eval-${idx}-${generateId()}`,
          metricName: safeString(item.metricName),
          datasetOrContext: safeString(item.datasetOrContext),
          observedResult: safeString(item.observedResult),
          targetCriterion: safeString(item.targetCriterion),
          evaluationDate: safeString(item.evaluationDate),
          outcome,
          supportingReference: safeString(item.supportingReference),
        });
      }
    });
  }

  // Section: Evidence Register
  const evidenceRegister: EvidenceItem[] = [];
  if (Array.isArray(input.evidenceRegister)) {
    input.evidenceRegister.forEach((item, idx) => {
      if (isPlainObject(item)) {
        evidenceRegister.push({
          id: safeString(item.id) || `ev-${idx}-${generateId()}`,
          title: safeString(item.title),
          evidenceType: safeString(item.evidenceType) || 'Other',
          referenceLocation: safeString(item.referenceLocation),
          dateOrReviewInfo: safeString(item.dateOrReviewInfo),
          notes: safeString(item.notes),
        });
      }
    });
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
    'evaluations',
    'evidenceRegister',
    'capabilityNotes',
    'governanceNotes',
  ]);

  for (const [key, value] of Object.entries(input)) {
    if (!standardKeys.has(key)) {
      preservedKeys[key] = value;
    }
  }

  const passport: GovernancePassport = {
    schemaVersion: 2,
    id,
    createdAt,
    updatedAt,
    identity,
    model,
    data,
    risk,
    governance,
    lifecycle,
    evaluations,
    evidenceRegister,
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

/**
 * Validates a Multi-System Passport Registry payload.
 */
export function validateRegistry(input: unknown): {
  valid: boolean;
  errors: string[];
  warnings: string[];
  registry?: PassportRegistry;
} {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!isPlainObject(input)) {
    return {
      valid: false,
      errors: ['Registry must be a valid JSON object.'],
      warnings: [],
    };
  }

  const rawPassports = Array.isArray(input.passports) ? input.passports : null;
  if (!rawPassports) {
    return {
      valid: false,
      errors: ['Registry missing "passports" array.'],
      warnings: [],
    };
  }

  const validatedPassports: GovernancePassport[] = [];
  for (let idx = 0; idx < rawPassports.length; idx++) {
    const result = validatePassport(rawPassports[idx]);
    if (result.valid && result.passport) {
      validatedPassports.push(result.passport);
      if (result.warnings.length > 0) {
        warnings.push(`System ${idx + 1} (${result.passport.identity.systemName || result.passport.id}): ${result.warnings.join(' ')}`);
      }
    } else {
      errors.push(`System ${idx + 1} invalid: ${result.errors.join('; ')}`);
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors, warnings };
  }

  if (validatedPassports.length === 0) {
    validatedPassports.push(createDefaultPassport());
  }

  let activeId = safeString(input.activeId);
  const activeExists = validatedPassports.some(p => p.id === activeId);
  if (!activeExists) {
    activeId = validatedPassports[0].id;
  }

  return {
    valid: true,
    errors: [],
    warnings,
    registry: {
      version: 2,
      activeId,
      passports: validatedPassports,
    },
  };
}

/**
 * Assesses proportionate governance readiness for proposed approval.
 * Identifies missing essential governance information and unassessed critical risks.
 *
 * NOTE: This is an administrative completeness check and does NOT constitute legal compliance,
 * system safety certification, or automated approval. Human accountability remains mandatory.
 */
export function assessApprovalReadiness(passport: GovernancePassport): ApprovalReadiness {
  const checks: ReadinessCheckItem[] = [
    {
      id: 'system-identity',
      label: 'System Name and Purpose',
      category: 'identity',
      passed: Boolean(passport.identity?.systemName?.trim() && passport.identity?.purpose?.trim()),
      guidance: 'Define system name and clear operational purpose.',
    },
    {
      id: 'intended-users',
      label: 'Intended Users and Context',
      category: 'identity',
      passed: Boolean(passport.identity?.intendedUsers?.trim()),
      guidance: 'Document intended users and operational context.',
    },
    {
      id: 'usage-boundaries',
      label: 'Allowed and Disallowed Use',
      category: 'boundaries',
      passed: Boolean(passport.identity?.allowedUse?.trim() && passport.identity?.disallowedUse?.trim()),
      guidance: 'Establish explicit boundaries for allowed and prohibited applications.',
    },
    {
      id: 'accountability-roles',
      label: 'Assigned Leadership & Governance Oversight',
      category: 'accountability',
      passed: Boolean(
        (passport.governance?.roles?.systemOwner?.trim() || passport.identity?.owner?.trim()) &&
        (passport.governance?.roles?.governanceLead?.trim() || passport.governance?.accountabilityOwner?.trim())
      ),
      guidance: 'Assign both a designated system owner and a governance or oversight lead.',
    },
    {
      id: 'model-provenance',
      label: 'Model Provenance and Details',
      category: 'identity',
      passed: Boolean(passport.model?.modelType?.trim() || passport.model?.provider?.trim()),
      guidance: 'Specify model architecture/type and source provider.',
    },
    {
      id: 'data-context',
      label: 'Data Context and Sources',
      category: 'identity',
      passed: Boolean(passport.data?.sources?.trim()),
      guidance: 'Identify training, fine-tuning, or evaluation data sources.',
    },
    {
      id: 'risk-documentation',
      label: 'Risk Summaries and Controls',
      category: 'risk',
      passed: Boolean(
        (passport.risk?.items && passport.risk.items.length > 0) ||
        passport.risk?.mitigations?.trim() ||
        passport.risk?.safety?.trim()
      ),
      guidance: 'Document identifiable risks and corresponding mitigations or controls.',
    },
    {
      id: 'review-schedule',
      label: 'Scheduled Governance Review',
      category: 'lifecycle',
      passed: Boolean(passport.lifecycle?.nextReviewDate?.trim()),
      guidance: 'Specify the next scheduled review date for recurring governance oversight.',
    },
  ];

  const warnings: string[] = [];

  // Check for overdue review
  if (passport.lifecycle?.nextReviewDate) {
    const nextDate = new Date(passport.lifecycle.nextReviewDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (!isNaN(nextDate.getTime()) && nextDate < today && passport.governance?.approvalStatus !== 'Retired') {
      warnings.push(`Scheduled review date (${passport.lifecycle.nextReviewDate}) is overdue. Conduct review event or update schedule.`);
    }
  }

  // Check for unassessed High/Critical risks
  if (passport.risk?.items && passport.risk.items.length > 0) {
    const unassessedCritical = passport.risk.items.filter(
      r => (r.severity === 'High' || r.severity === 'Critical') && (r.residualRisk === 'Unassessed' || !r.mitigation?.trim())
    );
    if (unassessedCritical.length > 0) {
      warnings.push(`${unassessedCritical.length} High or Critical risk item(s) have unassessed residual disposition or missing mitigations.`);
    }
  }

  // Guidance for authorising decision-maker
  if (passport.governance?.approvalStatus === 'Approved' && !passport.governance?.roles?.authorisingDecisionMaker?.trim()) {
    warnings.push('Record is marked "Approved" but does not document the authorising decision-maker.');
  }

  const passedCount = checks.filter(c => c.passed).length;
  const readyForReview = passedCount === checks.length && warnings.length === 0;

  return {
    readyForReview,
    passedCount,
    totalCount: checks.length,
    checks,
    warnings,
  };
}
