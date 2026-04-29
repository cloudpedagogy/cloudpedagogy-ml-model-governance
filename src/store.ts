import type { GovernancePassport } from './types';

const STORAGE_KEY = 'cp_governance_passport';

function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "id-" + Math.random().toString(36).slice(2) + "-" + Date.now().toString(36);
}

const DEFAULT_PASSPORT: GovernancePassport = {
  id: generateId(),
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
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

export class Store {
  private passport: GovernancePassport;
  private listeners: (() => void)[] = [];

  constructor() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const imported = JSON.parse(saved);
        this.passport = this.merge(DEFAULT_PASSPORT, imported);
      } catch (e) {
        this.passport = { ...DEFAULT_PASSPORT };
      }
    } else {
      this.passport = { ...DEFAULT_PASSPORT };
    }
  }

  private merge(base: GovernancePassport, imported: any): GovernancePassport {
    const result = { ...base, ...imported };
    
    // Explicitly merge sections to handle partial updates safely
    const sections: (keyof GovernancePassport)[] = ['identity', 'model', 'data', 'risk', 'governance', 'lifecycle'];
    sections.forEach(section => {
      if (imported[section] && typeof imported[section] === 'object') {
        (result as any)[section] = {
          ...(base[section] as object),
          ...imported[section]
        };
      }
    });
    
    return result;
  }

  getPassport(): GovernancePassport {
    return this.passport;
  }

  updatePassport(updates: Partial<GovernancePassport>) {
    this.passport = {
      ...this.passport,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    this.save();
    this.notify();
  }

  updateSection<K extends keyof GovernancePassport>(section: K, updates: Partial<GovernancePassport[K]>) {
    if (typeof this.passport[section] === 'object') {
      this.passport = {
        ...this.passport,
        [section]: {
          ...(this.passport[section] as object),
          ...updates,
        },
        updatedAt: new Date().toISOString(),
      };
      this.save();
      this.notify();
    }
  }

  reset() {
    this.passport = {
      ...DEFAULT_PASSPORT,
      id: generateId(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.save();
    this.notify();
  }

  loadDemoData() {
    this.passport = {
      ...DEFAULT_PASSPORT,
      id: generateId(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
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
    this.notify();
  }

  importJSON(json: string) {
    try {
      const imported = JSON.parse(json);
      this.passport = this.merge(DEFAULT_PASSPORT, imported);
      this.passport.updatedAt = new Date().toISOString();
      this.save();
      this.notify();
    } catch (e) {
      console.error('Failed to import JSON', e);
      alert('Invalid JSON format');
    }
  }

  private save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.passport));
  }

  subscribe(listener: () => void) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach(l => l());
  }
}

export const store = new Store();
