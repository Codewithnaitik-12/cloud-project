# CloudWise — ABES Cloud Service-Model Advisor & Auto-Scaling Simulator

**CloudWise** is a hackathon-ready interactive web application that solves *Problem 2: Cloud Service-Model and Cost Advisor*. It helps organizations choose between **IaaS, PaaS, and SaaS**, recommends a **deployment model** (Public, Private, Hybrid, or Community), calculates **30-day TCO** using the fictional **ABES Cloud** rate card, and simulates **24-hour auto-scaling**.

## 🚀 Features
- **Weighted Recommendation Engine:** Real-time scoring for IaaS, PaaS, and SaaS with deployment multipliers.
- **ABES Cloud Cost Comparison:** Stacked bar chart comparing compute, storage/DB, egress, and DevOps labor.
- **24-Hour Auto-Scaling Simulator:** Models demand spikes, min/max node bounds, target utilization, cooldown lag, and SLA breach hours.
- **One-Click Hackathon Demo Presets:** Exam Portal, Legacy ERP, and Campus Mail & Docs.
- **Exportable Deliverables:** Download full JSON architecture report and 24-hour scaling CSV.

## 📁 Project Structure
```text
CloudWise_Hackathon/
├── index.html              # Main web app interface
├── css/styles.css          # Modern dark glassmorphic dashboard UI
├── js/app.js               # Recommendation engine, cost math & Chart.js logic
├── data/abes_rate_card.json# Configurable ABES Cloud pricing sheet
├── README.md               # Project documentation
└── PITCH_DECK_GUIDE.md     # 3-minute hackathon pitch script
```

## ▶️ How to Run
1. Extract the ZIP folder.
2. Open `index.html` in any modern browser (Chrome, Edge, Firefox). No server or `npm install` required!
3. Click the top preset buttons during your live demo to showcase dynamic scoring and auto-scaling savings.
