import type { GovernancePassport } from './types';
import { safeFormatDate } from './security';
import { assessApprovalReadiness } from './validation';

export function generateMarkdown(passport: GovernancePassport): string {
  let md = `# AI System Governance Passport\n\n`;
  md += `**System ID:** ${passport.id || 'N/A'}\n`;
  md += `**Created:** ${safeFormatDate(passport.createdAt)}\n`;
  md += `**Last Updated:** ${safeFormatDate(passport.updatedAt)}\n\n`;

  // System Identity
  const identity = passport.identity || ({} as any);
  md += `## System Identity\n\n`;
  md += `**System Name:** ${identity.systemName || 'N/A'}\n`;
  md += `**Owner:** ${identity.owner || 'N/A'}\n`;
  md += `**Purpose:** ${identity.purpose || 'N/A'}\n`;
  md += `**Intended Users:** ${identity.intendedUsers || 'N/A'}\n`;
  md += `**Allowed Use:** ${identity.allowedUse || 'N/A'}\n`;
  md += `**Disallowed Use:** ${identity.disallowedUse || 'N/A'}\n\n`;

  // Structured Accountability Roles
  const roles = passport.governance?.roles || ({} as any);
  md += `## Human Accountability & Leadership Roles\n\n`;
  md += `*Note: Governance roles are flexible and context-specific. One individual may fulfill multiple roles where appropriate.*\n\n`;
  md += `**System Owner (Operational/Business):** ${roles.systemOwner || identity.owner || 'N/A'}\n`;
  md += `**Technical Owner (Engineering/ML):** ${roles.technicalOwner || 'N/A'}\n`;
  md += `**Governance & Oversight Lead (Ethics/Compliance):** ${roles.governanceLead || passport.governance?.accountabilityOwner || 'N/A'}\n`;
  md += `**Authorising Decision-Maker (Approval Authority):** ${roles.authorisingDecisionMaker || 'N/A'}\n\n`;

  // Model Details
  const model = passport.model || ({} as any);
  md += `## Model Details\n\n`;
  md += `**Model Type:** ${model.modelType || 'N/A'}\n`;
  md += `**Provider:** ${model.provider || 'N/A'}\n`;
  md += `**Version:** ${model.version || 'N/A'}\n`;
  md += `**Performance Notes:** ${model.performanceNotes || 'N/A'}\n`;
  md += `**Limitations:** ${model.limitations || 'N/A'}\n`;
  md += `**Safety Notes:** ${model.safetyNotes || 'N/A'}\n`;
  md += `**Transparency Notes:** ${model.transparencyNotes || 'N/A'}\n\n`;

  // Data Context
  const data = passport.data || ({} as any);
  md += `## Data Context\n\n`;
  md += `**Sources:** ${data.sources || 'N/A'}\n`;
  md += `**Sensitivity:** ${data.sensitivity || 'N/A'}\n`;
  md += `**Provenance:** ${data.provenance || 'N/A'}\n`;
  md += `**Bias Risks:** ${data.biasRisks || 'N/A'}\n`;
  md += `**Data Quality Notes:** ${data.dataQualityNotes || 'N/A'}\n`;
  md += `**Privacy Notes:** ${data.privacyNotes || 'N/A'}\n\n`;

  // Risk & Impact
  const risk = passport.risk || ({} as any);
  md += `## Risk and Impact\n\n`;
  md += `**Bias and Fairness:** ${risk.biasFairness || 'N/A'}\n`;
  md += `**Privacy:** ${risk.privacy || 'N/A'}\n`;
  md += `**Safety:** ${risk.safety || 'N/A'}\n`;
  md += `**Misuse:** ${risk.misuse || 'N/A'}\n`;
  md += `**Over-reliance:** ${risk.overReliance || 'N/A'}\n`;
  md += `**System Drift:** ${risk.systemDrift || 'N/A'}\n`;
  md += `**Impacted Groups:** ${risk.impactedGroups || 'N/A'}\n`;
  md += `**Mitigations:** ${risk.mitigations || 'N/A'}\n\n`;

  // Structured Risk Summaries Table
  if (risk.items && risk.items.length > 0) {
    md += `### Structured Risk Summaries\n\n`;
    md += `| Risk / Failure Mode | Impact Severity | Likelihood | Mitigation / Control | Residual Risk | Reference |\n`;
    md += `| :--- | :--- | :--- | :--- | :--- | :--- |\n`;
    for (const item of risk.items) {
      md += `| ${item.description || 'N/A'} | ${item.severity || 'Unassessed'} | ${item.likelihood || 'Unassessed'} | ${item.mitigation || 'N/A'} | ${item.residualRisk || 'Unassessed'} | ${item.riskAssessmentRef || 'N/A'} |\n`;
    }
    md += `\n`;
  }

  // System Evaluation & Performance Evidence
  if (passport.evaluations && passport.evaluations.length > 0) {
    md += `## Evaluation and Performance Evidence\n\n`;
    md += `*Note: Qualitative and quantitative evaluations provide operational evidence; they do not automatically declare a system compliant or risk-free.*\n\n`;
    md += `| Metric / Evaluation | Dataset / Context | Observed Result | Acceptance Target | Date | Outcome | Reference |\n`;
    md += `| :--- | :--- | :--- | :--- | :--- | :--- | :--- |\n`;
    for (const ev of passport.evaluations) {
      md += `| ${ev.metricName || 'N/A'} | ${ev.datasetOrContext || 'N/A'} | ${ev.observedResult || 'N/A'} | ${ev.targetCriterion || 'N/A'} | ${safeFormatDate(ev.evaluationDate)} | ${ev.outcome || 'Unassessed'} | ${ev.supportingReference || 'N/A'} |\n`;
    }
    md += `\n`;
  }

  // Supporting Evidence Register
  if (passport.evidenceRegister && passport.evidenceRegister.length > 0) {
    md += `## Supporting Evidence Register\n\n`;
    md += `| Title | Type | Reference / Location | Review Date | Notes |\n`;
    md += `| :--- | :--- | :--- | :--- | :--- |\n`;
    for (const item of passport.evidenceRegister) {
      md += `| ${item.title || 'N/A'} | ${item.evidenceType || 'Other'} | ${item.referenceLocation || 'N/A'} | ${item.dateOrReviewInfo || 'N/A'} | ${item.notes || 'N/A'} |\n`;
    }
    md += `\n`;
  }

  // Governance and Oversight
  const governance = passport.governance || ({} as any);
  md += `## Governance and Oversight\n\n`;
  md += `**Human Oversight:** ${governance.humanOversight || 'N/A'}\n`;
  md += `**Decision Boundaries:** ${governance.decisionBoundaries || 'N/A'}\n`;
  md += `**Escalation Rules:** ${governance.escalationRules || 'N/A'}\n`;
  md += `**Accountability Owner:** ${governance.accountabilityOwner || 'N/A'}\n`;
  md += `**Approval Status:** ${governance.approvalStatus || 'N/A'}\n`;
  md += `**Review Frequency:** ${governance.reviewFrequency || 'N/A'}\n\n`;

  // Lifecycle and Review History
  const lifecycle = passport.lifecycle || ({} as any);
  md += `## Lifecycle and Review\n\n`;
  md += `**Last Review Date:** ${safeFormatDate(lifecycle.lastReviewDate)}\n`;

  // Overdue check for next review date
  let nextReviewDisplay = safeFormatDate(lifecycle.nextReviewDate);
  if (lifecycle.nextReviewDate && nextReviewDisplay !== 'N/A') {
    const nextDate = new Date(lifecycle.nextReviewDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (!isNaN(nextDate.getTime()) && nextDate < today && governance.approvalStatus !== 'Retired') {
      nextReviewDisplay += ` *(OVERDUE)*`;
    }
  }
  md += `**Next Review Date:** ${nextReviewDisplay}\n`;
  md += `**Changes:** ${lifecycle.changes || 'N/A'}\n`;
  md += `**Incidents:** ${lifecycle.incidents || 'N/A'}\n`;
  md += `**Retirement Plan:** ${lifecycle.retirementPlan || 'N/A'}\n\n`;

  // Structured Review History
  if (lifecycle.reviewHistory && lifecycle.reviewHistory.length > 0) {
    md += `### Review History\n\n`;
    md += `*Notice: Locally recorded lifecycle history is an administrative governance record; it is not a tamper-proof cryptographic audit log.*\n\n`;
    md += `| Date | Event Type | Reviewers / Responsible Parties | Change Summary | Decision and Rationale |\n`;
    md += `| :--- | :--- | :--- | :--- | :--- |\n`;
    for (const rev of lifecycle.reviewHistory) {
      md += `| ${safeFormatDate(rev.date)} | ${rev.eventType || 'Review'} | ${rev.reviewers || 'N/A'} | ${rev.changeSummary || 'N/A'} | ${rev.decisionAndRationale || 'N/A'} |\n`;
    }
    md += `\n`;
  }

  // Decommissioning / Retirement
  if (lifecycle.retirement && (lifecycle.retirement.isRetired || governance.approvalStatus === 'Retired')) {
    md += `### Decommissioning & Retirement Status\n\n`;
    md += `**Status:** Retired / Decommissioned\n`;
    md += `**Retirement Date:** ${safeFormatDate(lifecycle.retirement.retirementDate)}\n`;
    md += `**Retirement Rationale:** ${lifecycle.retirement.rationale || 'N/A'}\n`;
    md += `**Decommissioning Notes:** ${lifecycle.retirement.decommissioningNotes || 'N/A'}\n\n`;
  }

  // Governance Readiness Assessment
  const readiness = assessApprovalReadiness(passport);
  md += `## Approval Readiness Assessment\n\n`;
  md += `**Readiness Status:** ${readiness.passedCount} / ${readiness.totalCount} completeness checks passed.\n\n`;
  for (const check of readiness.checks) {
    const icon = check.passed ? '✓' : '⚠️';
    md += `- ${icon} **${check.label}:** ${check.passed ? 'Documented' : 'Missing / Incomplete'} — *${check.guidance}*\n`;
  }
  if (readiness.warnings.length > 0) {
    md += `\n**Readiness Warnings:**\n`;
    for (const w of readiness.warnings) {
      md += `- ⚠️ ${w}\n`;
    }
  }
  md += `\n> **Governance Safeguard Notice:** Completing administrative checklist items does not constitute legal compliance, system safety certification, or automatic approval. System approval requires explicit human review and authorization by designated decision-makers.\n\n`;

  // Optional Notes
  if (passport.capabilityNotes || passport.governanceNotes) {
    md += `## Capability & Governance Notes\n\n`;
    if (passport.capabilityNotes) md += `### Capability Notes\n${passport.capabilityNotes}\n\n`;
    if (passport.governanceNotes) md += `### Governance Notes\n${passport.governanceNotes}\n\n`;
  }

  md += `---\n*Generated by CloudPedagogy AI System Governance Passport*\n`;

  return md;
}
