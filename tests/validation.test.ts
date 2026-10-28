/**
 * Tests for runtime schema validation, legacy compatibility, and import handling.
 */

import { describe, it, expect } from 'vitest';
import {
  validatePassport,
  createDefaultPassport,
  isPassportPopulated,
} from '../src/validation';

describe('Schema validation and legacy passport compatibility', () => {
  it('validates a complete, compliant GovernancePassport', () => {
    const defaultP = createDefaultPassport();
    defaultP.identity.systemName = 'Valid System';
    defaultP.governance.approvalStatus = 'Approved';

    const result = validatePassport(defaultP);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.passport?.identity.systemName).toBe('Valid System');
    expect(result.passport?.governance.approvalStatus).toBe('Approved');
  });

  it('accepts valid legacy passports with missing optional sections and warns safely', () => {
    // Legacy passport that only had identity and model
    const legacyPassport = {
      id: 'legacy-123',
      createdAt: '2024-01-01T00:00:00.000Z',
      identity: {
        systemName: 'Legacy System',
        owner: 'Legacy Team',
        purpose: 'Legacy Purpose',
      },
      model: {
        modelType: 'Classifier',
        version: '1.0',
      },
    };

    const result = validatePassport(legacyPassport);
    expect(result.valid).toBe(true);
    expect(result.passport).toBeDefined();
    expect(result.passport?.identity.systemName).toBe('Legacy System');
    // Missing sections are initialized with defaults without inventing substantive facts
    expect(result.passport?.risk.mitigations).toBe('');
    expect(result.passport?.governance.approvalStatus).toBe('Draft');
  });

  it('normalizes unrecognized approvalStatus to Draft with a clear warning', () => {
    const passportWithBadStatus = {
      id: 'test-id',
      identity: { systemName: 'Test' },
      governance: {
        approvalStatus: 'Pending Certification', // Not in ApprovalStatus enum
      },
    };

    const result = validatePassport(passportWithBadStatus);
    expect(result.valid).toBe(true);
    expect(result.passport?.governance.approvalStatus).toBe('Draft');
    expect(result.warnings.some(w => w.includes('approvalStatus'))).toBe(true);
    // Preserves original status so it is recoverable
    expect((result.passport?.governance as any)._originalApprovalStatus).toBe('Pending Certification');
  });

  it('preserves unknown valid legacy extension properties on passport object', () => {
    const extensionPassport = {
      id: 'ext-123',
      identity: { systemName: 'Ext System' },
      customLegacyOrgId: 'org-999',
      externalComplianceTag: 'tag-abc',
    };

    const result = validatePassport(extensionPassport);
    expect(result.valid).toBe(true);
    expect((result.passport as any).customLegacyOrgId).toBe('org-999');
    expect((result.passport as any).externalComplianceTag).toBe('tag-abc');
  });

  it('rejects primitives, arrays, null, and non-object inputs', () => {
    expect(validatePassport(null).valid).toBe(false);
    expect(validatePassport(undefined).valid).toBe(false);
    expect(validatePassport('string').valid).toBe(false);
    expect(validatePassport(12345).valid).toBe(false);
    expect(validatePassport(['array']).valid).toBe(false);
    expect(validatePassport(true).valid).toBe(false);
  });

  it('rejects objects with invalid section types', () => {
    const badSections = {
      id: 'test-id',
      identity: 'not-an-object',
      model: 12345,
    };

    const result = validatePassport(badSections);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('identity'))).toBe(true);
  });

  it('accurately detects whether a passport is populated with user content', () => {
    const emptyPassport = createDefaultPassport();
    expect(isPassportPopulated(emptyPassport)).toBe(false);

    const populatedPassport = createDefaultPassport();
    populatedPassport.identity.systemName = 'Production Tutor';
    expect(isPassportPopulated(populatedPassport)).toBe(true);
  });
});
