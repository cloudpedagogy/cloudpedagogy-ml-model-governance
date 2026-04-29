# AI System Governance Passport

A local-first, inspectable, lifecycle-based governance record for AI and ML systems.

🌐 Live Hosted Version
http://cloudpedagogy-ml-model-governance.s3-website.eu-west-2.amazonaws.com/

🖼️ Screenshot
![Screenshot](assets/screenshot.png)


## Overview

The AI System Governance Passport is a structured documentation tool designed to describe an AI system, its purpose, data, risks, controls, human oversight, and lifecycle.

Unlike a standard model card, which focuses on the model itself, the Governance Passport describes the **responsibility** and **accountability** for the entire AI system. It provides a portable record that can be used for audits, reviews, and evidence packs.

## Main Features

- **Structured Sections**: Identity, Model, Data, Risk, Governance, and Lifecycle.
- **Local-First Privacy**: All data is stored in your browser's `localStorage`. No data is sent to a backend.
- **Live Preview**: See the generated passport as you type.
- **Import/Export**: Export your passport as JSON for persistence or Markdown for human-readable reports.
- **Demo Data**: Quickly load an example to see how a completed passport looks.

## How to Run Locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the development server:
   ```bash
   npm run dev
   ```
3. Build for production:
   ```bash
   npm run build
   ```

## Local-First Privacy Note

This application is entirely client-side. Your governance data never leaves your computer unless you explicitly export it.

---
Part of the CloudPedagogy ecosystem.
[https://www.cloudpedagogy.com/](https://www.cloudpedagogy.com/)
