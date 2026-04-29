# Instructions: Using the AI System Governance Passport

This tool helps you create a comprehensive record of an AI system's governance posture.

## Getting Started

1. **System Identity**: Start by naming your system and defining its owner and purpose. Be specific about who is intended to use it and what uses are strictly disallowed.
2. **Model & Data**: Fill in the technical details. If you have a model card or data card, use that information here.
3. **Risk and Impact**: Identify potential failure modes like bias, privacy leaks, or over-reliance. Document the mitigations you have in place.
4. **Governance**: Define the human-in-the-loop controls and who is ultimately accountable for the system.
5. **Lifecycle**: Track when the system was last reviewed and when the next review is scheduled.

## Capability and Governance Support

At the bottom of the editor, you will find a collapsible section for **Capability & Governance Notes**. Use these for lightweight reflections on:
- **Capability**: What new things can this system do? How is the technology evolving?
- **Governance**: What is the context of the oversight? Are there specific regulatory alignments?

## Exporting and Sharing

- **JSON**: Use this to save a machine-readable version that you can import back into the tool later.
- **Markdown**: Use this to generate a human-readable report. You can copy this into audit packs, evidence files, or management presentations.

## When to Use This Tool

- Before deploying a new AI system.
- During periodic governance reviews (e.g., quarterly or annually).
- When a significant change occurs in the model or data.
- As part of an incident post-mortem.
