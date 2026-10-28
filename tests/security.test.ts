/**
 * Tests for security, HTML escaping, XSS prevention, and input sanitization.
 */

import { describe, it, expect } from 'vitest';
import {
  escapeHtmlText,
  escapeHtmlAttr,
  sanitizeUrl,
  sanitizeFilename,
} from '../src/security';
import { validatePassport } from '../src/validation';
import { Store } from '../src/store';

describe('Security and XSS prevention', () => {
  it('escapes dangerous HTML characters for text content', () => {
    const raw = '<script>alert("XSS")</script>&\'hello\'';
    const escaped = escapeHtmlText(raw);

    expect(escaped).toBe('&lt;script&gt;alert(&quot;XSS&quot;)&lt;/script&gt;&amp;&#39;hello&#39;');
    expect(escaped).not.toContain('<script>');
    expect(escaped).not.toContain('</script>');
  });

  it('escapes attribute content including quotes, newlines, and backticks', () => {
    const raw = '" onfocus="alert(1)" `test` <script>\n';
    const escaped = escapeHtmlAttr(raw);

    expect(escaped).toContain('&quot;');
    expect(escaped).toContain('&#96;');
    expect(escaped).toContain('&lt;');
    expect(escaped).toContain('&#10;');
    expect(escaped).not.toContain('" onfocus="');
  });

  it('sanitizes URLs and rejects dangerous schemes', () => {
    // Malicious schemes must return empty string
    expect(sanitizeUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeUrl('JAVASCRIPT:alert(1)')).toBe('');
    expect(sanitizeUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(sanitizeUrl('vbscript:msgbox("test")')).toBe('');
    expect(sanitizeUrl('//malicious.com/evil')).toBe('');

    // Safe URLs must be permitted
    expect(sanitizeUrl('https://example.com/audit-report')).toBe('https://example.com/audit-report');
    expect(sanitizeUrl('http://localhost:3000/docs')).toBe('http://localhost:3000/docs');
    expect(sanitizeUrl('mailto:governance@example.com')).toBe('mailto:governance@example.com');
    expect(sanitizeUrl('./local-doc.pdf')).toBe('./local-doc.pdf');
    expect(sanitizeUrl('/docs/model-card.md')).toBe('/docs/model-card.md');
  });

  it('sanitizes download filenames to prevent path traversal', () => {
    expect(sanitizeFilename('../../../etc/passwd', 'json')).toBe('etc-passwd.json');
    expect(sanitizeFilename('..\\..\\windows\\system32', 'json')).toBe('windows-system32.json');
    expect(sanitizeFilename('My System: Version 1.0 / Beta', 'md')).toBe('my-system-version-1-0-beta.md');
    expect(sanitizeFilename('', 'json')).toBe('governance-passport.json');
    expect(sanitizeFilename('   ', 'md')).toBe('governance-passport.md');
  });

  it('sanitizes adversarial imported JSON payloads', () => {
    const maliciousJson = JSON.stringify({
      id: '<script>alert("id")</script>',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      identity: {
        systemName: '<img src=x onerror=alert("name")>',
        owner: '">Owner<script>alert("owner")</script>',
        purpose: 'Normal purpose',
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
      capabilityNotes: '<script>alert("capability")</script>',
      governanceNotes: '<svg onload=alert("svg")>',
    });

    const store = new Store();
    const result = store.importJSON(maliciousJson);

    expect(result.success).toBe(true);
    const passport = store.getPassport();

    // Verify stored content retains original literal string (not executed)
    expect(passport.identity.systemName).toBe('<img src=x onerror=alert("name")>');

    // When escaped for preview text, tags are neutralized
    const previewSystemName = escapeHtmlText(passport.identity.systemName);
    expect(previewSystemName).toBe('&lt;img src=x onerror=alert(&quot;name&quot;)&gt;');
    expect(previewSystemName).not.toContain('<img');

    // When escaped for input attribute, quotes and brackets are escaped
    const attrSystemName = escapeHtmlAttr(passport.identity.systemName);
    expect(attrSystemName).toBe('&lt;img src=x onerror=alert(&quot;name&quot;)&gt;');
    expect(attrSystemName).not.toContain('<img');
  });

  it('blocks prototype pollution attempts in JSON payloads', () => {
    const maliciousJson = '{"__proto__":{"polluted":true},"id":"test","identity":{"systemName":"Test"}}';
    const parsed = JSON.parse(maliciousJson);
    const result = validatePassport(parsed);

    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('prototype'))).toBe(true);
    expect((Object.prototype as any).polluted).toBeUndefined();
  });
});
