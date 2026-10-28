export interface Identity {
  systemName: string;
  owner: string; // Legacy field preserved
  purpose: string;
  intendedUsers: string;
  allowedUse: string;
  disallowedUse: string;
}

export interface ModelDetails {
  modelType: string;
  provider: string;
  version: string;
  performanceNotes: string;
  limitations: string;
  safetyNotes: string;
  transparencyNotes: string;
}

export interface DataContext {
  sources: string;
  sensitivity: string;
  provenance: string;
  biasRisks: string;
  dataQualityNotes: string;
  privacyNotes: string;
}

// Structured Accountability Roles
export interface AccountabilityRoles {
  systemOwner: string;               // Business / operational owner
  technicalOwner: string;            // ML engineer / technical lead
  governanceLead: string;            // Risk, ethics, or compliance lead
  authorisingDecisionMaker: string;  // Executive / sign-off authority
}

// Structured Risk Documentation
export const RISK_SEVERITIES = [
  'Unassessed',
  'Low',
  'Medium',
  'High',
  'Critical',
] as const;
export type RiskSeverity = typeof RISK_SEVERITIES[number];

export const RISK_LIKELIHOODS = [
  'Unassessed',
  'Rare',
  'Unlikely',
  'Moderate',
  'Likely',
  'Almost Certain',
] as const;
export type RiskLikelihood = typeof RISK_LIKELIHOODS[number];

export const RISK_DISPOSITIONS = [
  'Unassessed',
  'Mitigated',
  'Accepted',
  'Transferred',
  'Avoided',
] as const;
export type RiskDisposition = typeof RISK_DISPOSITIONS[number];

export interface RiskSummaryItem {
  id: string;
  description: string;
  severity: RiskSeverity;
  likelihood: RiskLikelihood;
  mitigation: string;
  residualRisk: RiskDisposition;
  riskAssessmentRef?: string;
}

export interface RiskAndImpact {
  // Legacy free-text fields preserved
  biasFairness: string;
  privacy: string;
  safety: string;
  misuse: string;
  overReliance: string;
  systemDrift: string;
  impactedGroups: string;
  mitigations: string;
  // Batch 2 structured risk summaries
  items: RiskSummaryItem[];
}

// Evaluation and Performance Evidence
export const EVALUATION_OUTCOMES = [
  'Unassessed',
  'Meets Criterion',
  'Partially Meets',
  'Does Not Meet',
  'Inconclusive',
  'Under Review',
] as const;
export type EvaluationOutcome = typeof EVALUATION_OUTCOMES[number];

export interface EvaluationItem {
  id: string;
  metricName: string;
  datasetOrContext: string;
  observedResult: string;
  targetCriterion: string;
  evaluationDate: string;
  outcome: EvaluationOutcome;
  supportingReference: string;
}

// Supporting Evidence Register
export const EVIDENCE_TYPES = [
  'Model Card',
  'Data Card / Datasheet',
  'Risk Assessment',
  'Audit Report',
  'Test & Evaluation Report',
  'Policy / Standard',
  'System Architecture Document',
  'User Guide / Training Material',
  'Third-Party Assessment',
  'Other',
] as const;
export type EvidenceType = typeof EVIDENCE_TYPES[number];

export interface EvidenceItem {
  id: string;
  title: string;
  evidenceType: EvidenceType | string;
  referenceLocation: string; // URL or identifier (e.g. DOC-123)
  dateOrReviewInfo: string;
  notes?: string;
}

// Lifecycle and Review History
export interface ReviewEvent {
  id: string;
  date: string;
  eventType: string;           // e.g. "Annual Review", "Post-Incident", "Minor Update"
  reviewers: string;           // Responsible persons
  changeSummary: string;       // Summary of modifications
  decisionAndRationale: string;// Approval/revision outcome & justification
}

export interface RetirementInfo {
  isRetired: boolean;
  retirementDate: string;
  rationale: string;
  decommissioningNotes: string;
}

export interface Lifecycle {
  lastReviewDate: string;
  nextReviewDate: string;
  changes: string;
  incidents: string;
  retirementPlan: string;
  reviewHistory: ReviewEvent[];
  retirement: RetirementInfo;
}

export interface GovernanceAndOversight {
  humanOversight: string;
  decisionBoundaries: string;
  escalationRules: string;
  accountabilityOwner: string; // Legacy field preserved
  roles: AccountabilityRoles;  // Batch 2 structured roles
  approvalStatus: ApprovalStatus;
  reviewFrequency: string;
}

export const APPROVAL_STATUSES = [
  'Draft',
  'Under Review',
  'Approved',
  'Needs Revision',
  'Retired',
] as const;

export type ApprovalStatus = typeof APPROVAL_STATUSES[number];

// Governance Readiness Assessment
export interface ReadinessCheckItem {
  id: string;
  label: string;
  category: 'identity' | 'accountability' | 'boundaries' | 'risk' | 'lifecycle';
  passed: boolean;
  guidance: string;
}

export interface ApprovalReadiness {
  readyForReview: boolean;
  passedCount: number;
  totalCount: number;
  checks: ReadinessCheckItem[];
  warnings: string[];
}

export interface GovernancePassport {
  schemaVersion?: number;
  id: string;
  createdAt: string;
  updatedAt: string;
  identity: Identity;
  model: ModelDetails;
  data: DataContext;
  risk: RiskAndImpact;
  governance: GovernanceAndOversight;
  lifecycle: Lifecycle;
  evaluations: EvaluationItem[];
  evidenceRegister: EvidenceItem[];
  capabilityNotes?: string;
  governanceNotes?: string;
  [key: string]: unknown;
}

// Multi-system Registry
export interface PassportRegistry {
  version: 2;
  activeId: string;
  passports: GovernancePassport[];
}

export type StoreEventType =
  | 'field-update'
  | 'full-replace'
  | 'registry-switched'
  | 'storage-error'
  | 'backup-changed';

export interface StoreEvent {
  type: StoreEventType;
  section?: keyof GovernancePassport | null;
  field?: string;
  value?: unknown;
  message?: string;
  passportId?: string;
}


