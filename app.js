// CloudWise - Hackathon Edition Engine
const RATE_CARD = {
  IaaS: { base_vcpu_hr: 0.12, storage_gb_mo: 0.10, egress_gb: 0.08, devops_labor_mo: 1800 },
  PaaS: { vcpu_equiv_hr: 0.18, managed_db_mo: 45, egress_gb: 0.09, devops_labor_mo: 450 },
  SaaS: { per_user_mo: 14, storage_quota_gb_per_user: 15, overage_storage_gb_mo: 0.05 },
  deploymentMultipliers: { Public: 1.0, Community: 1.15, Hybrid: 1.25, Private: 1.6 }
};

const PRESETS = {
  exam: {
    name: "ABES Exam Portal",
    control: 35,
    compliance: 75,
    devops: 40,
    spikiness: 90,
    users: 250,
    storage: 400,
    egress: 600,
    minNodes: 2,
    maxNodes: 20,
    targetUtil: 70,
    cooldown: 2,
    profile: [4,3,3,3,4,6,8,10,12,14,15,14,12,11,12,13,15,18,19,17,13,9,6,5]
  },
  erp: {
    name: "Legacy Campus ERP",
    control: 92,
    compliance: 88,
    devops: 80,
    spikiness: 25,
    users: 180,
    storage: 1200,
    egress: 300,
    minNodes: 6,
    maxNodes: 14,
    targetUtil: 75,
    cooldown: 3,
    profile: [6,6,6,6,6,7,8,9,10,10,10,10,9,10,10,10,9,8,7,7,6,6,6,6]
  },
  mail: {
    name: "Campus Mail & Docs",
    control: 15,
    compliance: 40,
    devops: 15,
    spikiness: 35,
    users: 420,
    storage: 900,
    egress: 450,
    minNodes: 2,
    maxNodes: 8,
    targetUtil: 70,
    cooldown: 1,
    profile: [2,2,2,2,3,4,5,6,7,7,7,6,6,7,7,6,5,4,4,3,3,2,2,2]
  }
};

let state = { ...PRESETS.exam, includeDevOps: true };
let costChart = null;
let scaleChart = null;

function init() {
  bindEvents();
  syncInputs();
  renderAll();
}

function bindEvents() {
  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
      document.querySelectorAll(".section-panel").forEach(p => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(btn.dataset.tab).classList.add("active");
    });
  });

  document.querySelectorAll("[data-preset]").forEach(btn => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.preset;
      state = { ...PRESETS[key], includeDevOps: state.includeDevOps };
      document.querySelectorAll("[data-preset]").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      syncInputs();
      renderAll();
    });
  });

  const ids = ["control", "compliance", "devops", "spikiness", "users", "storage", "egress", "minNodes", "maxNodes", "targetUtil", "cooldown"];
  ids.forEach(id => {
    const el = document.getElementById(id);
    el.addEventListener("input", () => {
      state[id] = Number(el.value);
      updateLabels();
      renderAll();
    });
  });

  document.getElementById("includeDevOps").addEventListener("change", (e) => {
    state.includeDevOps = e.target.checked;
    renderAll();
  });

  document.getElementById("downloadReportBtn").addEventListener("click", downloadJSONReport);
  document.getElementById("downloadCsvBtn").addEventListener("click", downloadScalingCSV);
}

function syncInputs() {
  ["control", "compliance", "devops", "spikiness", "users", "storage", "egress", "minNodes", "maxNodes", "targetUtil", "cooldown"].forEach(id => {
    document.getElementById(id).value = state[id];
  });
  document.getElementById("includeDevOps").checked = state.includeDevOps;
  updateLabels();
}

function updateLabels() {
  document.getElementById("controlVal").textContent = state.control + "%";
  document.getElementById("complianceVal").textContent = state.compliance + "%";
  document.getElementById("devopsVal").textContent = state.devops + "%";
  document.getElementById("spikinessVal").textContent = state.spikiness + "%";
  document.getElementById("usersVal").textContent = state.users;
  document.getElementById("storageVal").textContent = state.storage + " GB";
  document.getElementById("egressVal").textContent = state.egress + " GB";
  document.getElementById("minNodesVal").textContent = state.minNodes;
  document.getElementById("maxNodesVal").textContent = state.maxNodes;
  document.getElementById("targetUtilVal").textContent = state.targetUtil + "%";
  document.getElementById("cooldownVal").textContent = state.cooldown + " hr";
}

function computeRecommendation() {
  const iaas = Math.round(0.45 * state.control + 0.30 * state.devops + 0.25 * state.compliance);
  const paas = Math.round(0.45 * state.spikiness + 0.30 * (100 - state.control) + 0.25 * (100 - state.devops * 0.5));
  const saas = Math.round(0.45 * (100 - state.control) + 0.35 * (100 - state.devops) + 0.20 * (100 - state.spikiness * 0.6));

  const scores = [
    { name: "IaaS", score: iaas, color: "#f87171" },
    { name: "PaaS", score: paas, color: "#38bdf8" },
    { name: "SaaS", score: saas, color: "#34d399" }
  ].sort((a, b) => b.score - a.score);

  let deployment = "Public";
  let deployReason = "Lowest unit cost and elastic capacity for standard web workloads.";
  if (state.compliance >= 85 && state.control >= 75) {
    deployment = "Private";
    deployReason = "Dedicated isolation required for strict compliance and custom infrastructure control.";
  } else if (state.compliance >= 65) {
    deployment = "Hybrid";
    deployReason = "Keeps sensitive records on-premises while bursting peak traffic to ABES Cloud.";
  } else if (state.compliance >= 45 && state.users >= 300) {
    deployment = "Community";
    deployReason = "Shared governance model suited for multi-institution academic consortium workloads.";
  }

  return { winner: scores[0].name, scores, deployment, deployReason };
}

function simulate24Hours() {
  const labels = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, "0")}:00`);
  const scaleFactor = 0.6 + (state.spikiness / 100) * 0.9;
  const demandNodes = state.profile.map(v => Math.max(1, Math.round(v * scaleFactor * (state.targetUtil / 70))));
  const peakStatic = Math.max(...demandNodes, state.minNodes);

  let provisioned = [];
  let active = state.minNodes;
  let cooldownLeft = 0;
  let slaBreaches = 0;
  let totalWaste = 0;

  for (let h = 0; h < 24; h++) {
    const needed = Math.min(state.maxNodes, Math.max(state.minNodes, demandNodes[h]));
    if (needed > active) {
      active = needed;
      cooldownLeft = state.cooldown;
    } else if (needed < active) {
      if (cooldownLeft > 0) {
        cooldownLeft--;
      } else {
        active = needed;
      }
    }
    if (demandNodes[h] > active) slaBreaches++;
    totalWaste += Math.max(0, active - demandNodes[h]);
    provisioned.push(active);
  }

  const staticNodeHrs = peakStatic * 24;
  const autoNodeHrs = provisioned.reduce((a, b) => a + b, 0);
  const savingsPct = ((staticNodeHrs - autoNodeHrs) / staticNodeHrs * 100).toFixed(1);
  const utilizationPct = ((demandNodes.reduce((a, b) => a + b, 0) / autoNodeHrs) * 100).toFixed(1);

  return { labels, demandNodes, staticLine: Array(24).fill(peakStatic), provisioned, staticNodeHrs, autoNodeHrs, savingsPct, utilizationPct, slaBreaches, totalWaste };
}

function computeMonthlyCosts(deployment, autoNodeHrs) {
  const mult = RATE_CARD.deploymentMultipliers[deployment];
  const monthlyNodeHrs = autoNodeHrs * 30;

  const iaasCompute = monthlyNodeHrs * RATE_CARD.IaaS.base_vcpu_hr * mult;
  const iaasStorage = state.storage * RATE_CARD.IaaS.storage_gb_mo + state.egress * RATE_CARD.IaaS.egress_gb;
  const iaasLabor = state.includeDevOps ? RATE_CARD.IaaS.devops_labor_mo : 0;

  const paasCompute = monthlyNodeHrs * RATE_CARD.PaaS.vcpu_equiv_hr * mult;
  const paasStorage = RATE_CARD.PaaS.managed_db_mo + state.egress * RATE_CARD.PaaS.egress_gb;
  const paasLabor = state.includeDevOps ? RATE_CARD.PaaS.devops_labor_mo : 0;

  const saasSub = state.users * RATE_CARD.SaaS.per_user_mo;
  const quota = state.users * RATE_CARD.SaaS.storage_quota_gb_per_user;
  const saasOverage = Math.max(0, state.storage - quota) * RATE_CARD.SaaS.overage_storage_gb_mo;

  return {
    IaaS: { compute: Math.round(iaasCompute), fixed: Math.round(iaasStorage), labor: Math.round(iaasLabor), total: Math.round(iaasCompute + iaasStorage + iaasLabor) },
    PaaS: { compute: Math.round(paasCompute), fixed: Math.round(paasStorage), labor: Math.round(paasLabor), total: Math.round(paasCompute + paasStorage + paasLabor) },
    SaaS: { compute: Math.round(saasSub), fixed: Math.round(saasOverage), labor: 0, total: Math.round(saasSub + saasOverage) },
    mult
  };
}

function renderAll() {
  const rec = computeRecommendation();
  const sim = simulate24Hours();
  const costs = computeMonthlyCosts(rec.deployment, sim.autoNodeHrs);

  // Header & Winner
  document.getElementById("recWinner").textContent = `${rec.winner} + ${rec.deployment} Cloud`;
  document.getElementById("deployReason").textContent = rec.deployReason;
  document.getElementById("multBadge").textContent = `${costs.mult.toFixed(2)}x Multiplier`;

  const scoreContainer = document.getElementById("scoreBars");
  scoreContainer.innerHTML = rec.scores.map(s => `
    <div class="score-bar">
      <div class="top"><strong>${s.name}</strong><span>${s.score}/100</span></div>
      <div class="bar-track"><div class="bar-fill" style="width:${s.score}%;background:${s.color}"></div></div>
    </div>
  `).join("");

  const reasons = [
    rec.winner === "IaaS" ? "High OS/kernel customization & strong DevOps capacity favor full infrastructure control." :
    rec.winner === "PaaS" ? "Spiky demand and balanced engineering effort favor managed auto-scaling runtimes." :
    "Low customization and high seat count make turnkey SaaS subscriptions most cost-effective.",
    `Auto-scaling reduces daily compute from ${sim.staticNodeHrs} to ${sim.autoNodeHrs} node-hours (${sim.savingsPct}% savings).`,
    `${rec.deployment} deployment applies a ${costs.mult.toFixed(2)}x ABES Cloud multiplier based on compliance (${state.compliance}%).`
  ];
  document.getElementById("reasonsList").innerHTML = reasons.map(r => `<li>${r}</li>`).join("");

  // Cost Cards
  document.getElementById("iaasTotal").textContent = "$" + costs.IaaS.total.toLocaleString();
  document.getElementById("paasTotal").textContent = "$" + costs.PaaS.total.toLocaleString();
  document.getElementById("saasTotal").textContent = "$" + costs.SaaS.total.toLocaleString();

  // KPIs
  document.getElementById("kpiSavings").textContent = sim.savingsPct + "%";
  document.getElementById("kpiNodeHrs").textContent = `${sim.autoNodeHrs} / ${sim.staticNodeHrs}`;
  document.getElementById("kpiUtil").textContent = sim.utilizationPct + "%";
  document.getElementById("kpiBreach").textContent = sim.slaBreaches + " hrs";
  document.getElementById("kpiBreach").style.color = sim.slaBreaches > 0 ? "#f87171" : "#34d399";

  // Charts
  renderCostChart(costs);
  renderScaleChart(sim);
}

function renderCostChart(costs) {
  const ctx = document.getElementById("costChart").getContext("2d");
  if (costChart) costChart.destroy();
  costChart = new Chart(ctx, {
    type: "bar",
    data: {
      labels: ["IaaS", "PaaS", "SaaS"],
      datasets: [
        { label: "Compute / Seats", data: [costs.IaaS.compute, costs.PaaS.compute, costs.SaaS.compute], backgroundColor: "#38bdf8" },
        { label: "Storage / DB / Egress", data: [costs.IaaS.fixed, costs.PaaS.fixed, costs.SaaS.fixed], backgroundColor: "#818cf8" },
        { label: "DevOps Labor", data: [costs.IaaS.labor, costs.PaaS.labor, costs.SaaS.labor], backgroundColor: "#fbbf24" }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: "#cbd5e1" } } },
      scales: {
        x: { stacked: true, ticks: { color: "#cbd5e1" }, grid: { color: "#1e293b" } },
        y: { stacked: true, ticks: { color: "#cbd5e1", callback: v => "$" + v }, grid: { color: "#1e293b" } }
      }
    }
  });
}

function renderScaleChart(sim) {
  const ctx = document.getElementById("scaleChart").getContext("2d");
  if (scaleChart) scaleChart.destroy();
  scaleChart = new Chart(ctx, {
    type: "line",
    data: {
      labels: sim.labels,
      datasets: [
        { label: "Demand (Nodes)", data: sim.demandNodes, borderColor: "#38bdf8", backgroundColor: "rgba(56,189,248,0.15)", fill: true, tension: 0.35 },
        { label: "Auto-Scaled Capacity", data: sim.provisioned, borderColor: "#34d399", borderWidth: 2.5, stepped: true },
        { label: "Static Peak Provisioning", data: sim.staticLine, borderColor: "#f87171", borderDash: [6, 6], fill: false }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: "#cbd5e1" } } },
      scales: {
        x: { ticks: { color: "#cbd5e1" }, grid: { color: "#1e293b" } },
        y: { beginAtZero: true, ticks: { color: "#cbd5e1" }, grid: { color: "#1e293b" } }
      }
    }
  });
}

function downloadJSONReport() {
  const rec = computeRecommendation();
  const sim = simulate24Hours();
  const costs = computeMonthlyCosts(rec.deployment, sim.autoNodeHrs);
  const report = {
    project: "CloudWise - ABES Cloud Service-Model & Cost Advisor",
    timestamp: new Date().toISOString(),
    workload: state.name,
    recommendation: rec,
    monthly_costs_usd: costs,
    autoscaling_24h_summary: {
      static_node_hours: sim.staticNodeHrs,
      autoscaled_node_hours: sim.autoNodeHrs,
      savings_percent: sim.savingsPct,
      utilization_percent: sim.utilizationPct,
      sla_breach_hours: sim.slaBreaches
    }
  };
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "cloudwise_report.json";
  a.click();
}

function downloadScalingCSV() {
  const sim = simulate24Hours();
  let csv = "Hour,Demand_Nodes,AutoScaled_Capacity,Static_Peak
";
  for (let i = 0; i < 24; i++) {
    csv += `${sim.labels[i]},${sim.demandNodes[i]},${sim.provisioned[i]},${sim.staticLine[i]}
`;
  }
  const blob = new Blob([csv], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "cloudwise_24h_scaling.csv";
  a.click();
}

window.addEventListener("DOMContentLoaded", init);
