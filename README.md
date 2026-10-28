# AI System Governance Passport

A local-first, inspectable, lifecycle-based governance record and reporting tool for AI and ML systems.

Part of the **CloudPedagogy** ecosystem: [https://www.cloudpedagogy.com/](https://www.cloudpedagogy.com/)

---

## 1. Overview & Purpose

The **AI System Governance Passport** is a structured, local-first documentation and reporting environment designed to capture the identity, ownership, technical architecture, data provenance, risk profile, evaluation benchmarks, human oversight controls, and lifecycle milestones of artificial intelligence systems.

While standard "model cards" focus primarily on model weights, training hyper-parameters, and raw benchmark scores, the Governance Passport establishes an administrative record of **operational responsibility, system-level controls, and institutional accountability**. It serves as an inspectable, portable baseline for internal risk reviews, procurement diligence, operational handovers, and governance evidence packs.

---

## 2. Intended Users & Use Cases

### Intended Users
- **AI System Owners & Product Managers:** Articulating business purpose, intended users, boundary conditions, and authorized operational environments.
- **Machine Learning Engineers & Data Scientists:** Documenting model provenance, hosting architecture, data dependencies, and quantitative benchmark evaluations.
- **Risk, Compliance & Governance Officers:** Recording structured failure modes, mitigation controls, human-in-the-loop oversight points, and periodic review milestones.
- **Procurement & Audit Teams:** Reviewing self-contained governance passports as part of vendor technology diligence and technology handovers.

### Primary Use Cases
- Establishing a systematic governance record for new AI/ML systems prior to production deployment.
- Conducting structured internal risk reviews with clear operational roles (System Owner, Technical Owner, Governance Lead, Authorising Decision-Maker).
- Generating clean, printable PDF governance reports or Markdown dossiers for executive committees or institutional oversight boards.
- Managing an internal catalog of multiple AI systems entirely offline on local workstations.

---

## 3. Relationship to CloudPedagogy Governance Suite

The AI System Governance Passport is an open-source, standalone tool within the CloudPedagogy governance ecosystem. It functions independently as an offline, client-side utility and serves as the open reference implementation for the **AI System Governance Passport** module in the commercial CloudPedagogy AI Management Studio.

Organizations can use this open-source tool without external dependencies or subscription requirements. When incorporated into broader organizational governance workflows, passports can be shared across teams via standardized JSON and Markdown exports.

---

## 4. How to Run and Build

### Prerequisites
- Node.js (v18 or higher recommended)
- npm (v9 or higher)

### Setup & Development
```bash
# Clone repository and enter directory
cd cloudpedagogy-ml-model-governance

# Install dependencies
npm install

# Start local development server
npm run dev
```
The application will launch locally at `http://localhost:5173/`.

### Automated Testing
```bash
# Run complete Vitest automated test suite (accessibility, security, persistence, registry, printing)
npm test
```

### Production Build
```bash
# Typecheck and compile production bundle
npm run build
```
Production assets are output to the `dist/` folder using relative asset paths (`./assets/`), allowing static hosting from any web server, S3 bucket, or local offline filesystem without path re-configuration.

---

## 5. Offline & Local-First Operation

- **Zero Cloud / Network Dependencies:** The application operates completely client-side in the web browser. No telemetry, tracking scripts, third-party analytics, or external API endpoints are invoked.
- **Local Persistence:** All registry metadata, system configurations, and risk registers are stored locally in the browser's `localStorage`.
- **Air-Gapped & Offline Ready:** Once loaded or built, the application executes entirely offline without requiring active internet connectivity.

---

## 6. Multi-System Management

The application features a built-in multi-system registry enabling users to manage multiple AI systems concurrently:
- **Registry Selector:** Switch seamlessly between distinct AI systems using the active system dropdown.
- **Active System Indicator:** The header displays the active system name, system count (e.g. `System 1 of 3`), and current governance status badge.
- **System Creation & Deletion:** Create new systems with generated UUIDs or delete retired records with automatic protective backups.
- **Data Isolation:** Edits performed in one system do not contaminate or overwrite another system in the registry.

---

## 7. Storage Limitations & Best Practices

Because data is retained locally in browser `localStorage`:
- **Storage Quota:** Browsers typically restrict `localStorage` to approximately 5 MB per domain. While sufficient for dozens of detailed text-based governance passports, storage space is finite.
- **Browser Clearing Risks:** Clearing browser cookies, cache, or site data will wipe local storage.
- **Recommendation:** Always export your active passport or perform a full registry backup (via `Backup All (JSON)`) when finalizing significant revisions or prior to clearing browser data.

---

## 8. Import, Export & Recovery Usability

The application provides clearly differentiated export and import mechanisms:

| Action | Control | Description |
| :--- | :--- | :--- |
| **Export Active System** | `Export System (JSON)` | Serializes the active AI system passport into an individual JSON record (`[system-name].json`). |
| **Backup Complete Registry** | `Backup All (JSON)` | Serializes all registered AI systems, active selection state, and registry schema version into a complete backup (`cp_governance_registry_backup_YYYY-MM-DD.json`). |
| **Export Markdown Report** | `Export Markdown` | Formats the active passport into a comprehensive Markdown governance report for version control or documentation wikis. |
| **Print / PDF Report** | `Print / PDF` | Formats the document using a dedicated print stylesheet for clean browser-native printing or PDF export. |
| **Import JSON** | `Import JSON` | Automatically detects single passport or full registry format, confirms replacement, and creates an automatic safety backup. |
| **Restore Backup** | `Restore Backup` | Restores the single most recently preserved safety backup saved before a destructive action. |

### Protective Recovery Safeguards
Before performing any potentially destructive operation (system deletion, demo data loading, record reset, or JSON import over populated records), the store automatically creates a protective snapshot in local storage. Destructive operations are blocked if protective backup creation fails.

> [!IMPORTANT]
> **Single-Passport Recovery Scope & Full-Registry Backup**
> The in-browser protective backup (`Restore Backup`) stores a single snapshot preserving only the **previously active AI system passport**, not the entire previous multi-system registry.
>
> When importing a complete multi-system registry file, the pre-existing active passport is safely backed up, but any secondary systems in the pre-existing registry will be replaced. **Always download a "Backup All (JSON)" file before replacing your registry**, because complete recovery of all pre-existing systems requires re-importing that downloaded file.

---

## 9. Dedicated Print & PDF Reporting

The application includes an integrated `@media print` stylesheet designed for executive distribution and archival:
- **Page-Break Control:** Prevents orphan headers, keeps risk tables together, and optimizes section flow.
- **Clean Interface:** Automatically hides interactive header chrome, system selectors, editing buttons, and navigation bars.
- **Complete Content:** Ensures all evidence URLs, review logs, and governance disclaimers are fully legible.
- **Zero PDF Dependencies:** Relies on modern browser vector printing (`window.print()` / "Save as PDF"), eliminating bloated third-party PDF generators and security vulnerabilities.

---

## 10. Legacy Migration Behaviour

The application maintains backward compatibility with legacy single-system passport storage schemas (Schema v1):
- Existing single-system data (`cp_governance_passport`) is automatically detected on startup.
- A protective pre-migration backup (`cp_governance_passport_v1_migration_backup`) is saved prior to schema conversion.
- The record is losslessly upgraded to Schema v2 and placed in the multi-system registry (`cp_governance_registry_v2`).
- The legacy storage key is continuously synchronized for compatibility with older tools.

---

## 11. Important Disclaimers & Governance Limitations

> [!IMPORTANT]
> **Administrative Records vs. Cryptographic Audits**
> The lifecycle review history and timestamps maintained in this tool are **administrative documentation records**. They are stored in client-side storage and may be edited by authorized local users. They do not constitute tamper-proof, immutable, or cryptographically verified blockchain audit trails.

> [!WARNING]
> **Governance Readiness is Not Regulatory Certification**
> The **Approval Readiness Assessment** card in the application calculates documentation completeness against core governance indicators (Identity, Roles, Model Details, Risk Dispositions, Human Oversight, and Lifecycle). 
> 
> A "Complete" or "Satisfactory" readiness rating indicates only that designated documentation fields have been recorded administratively. **It does not constitute regulatory certification, safety verification, legal compliance, or independent security assurance under EU AI Act, NIST AI RMF, ISO/IEC 42001, or any other standard.** Formal system authorization requires designated, accountable human decision-makers.

---

## 12. License

This project is licensed under the **MIT License**. You are free to inspect, modify, distribute, and integrate this software in open-source or commercial projects. See [LICENSE](LICENSE) for full terms.
