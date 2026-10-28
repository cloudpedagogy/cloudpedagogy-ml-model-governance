export interface Identity {
  systemName: string;
  owner: string;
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

export interface RiskAndImpact {
  biasFairness: string;
  privacy: string;
  safety: string;
  misuse: string;
  overReliance: string;
  systemDrift: string;
  impactedGroups: string;
  mitigations: string;
}

export interface GovernanceAndOversight {
  humanOversight: string;
  decisionBoundaries: string;
  escalationRules: string;
  accountabilityOwner: string;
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

export interface Lifecycle {
  lastReviewDate: string;
  nextReviewDate: string;
  changes: string;
  incidents: string;
  retirementPlan: string;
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
  capabilityNotes?: string;
  governanceNotes?: string;
  [key: string]: unknown;
}

export type StoreEventType = 'field-update' | 'full-replace' | 'storage-error' | 'backup-changed';

export interface StoreEvent {
  type: StoreEventType;
  section?: keyof GovernancePassport | null;
  field?: string;
  value?: unknown;
  message?: string;
}

