// ============================================================
// APP.JS - Dashboard Sante Mentale en France
// ============================================================

const COLORS = {
    purple: "#6366f1",
    blue: "#3b82f6",
    amber: "#f59e0b",
    red: "#ef4444",
    green: "#22c55e",
    pink: "#ec4899",
    cyan: "#06b6d4",
    slate: "#64748b",
    textMuted: "#94a3b8",
    grid: "#334155",
    surface: "#1e293b",
};

// Chart.js global defaults
Chart.defaults.color = COLORS.textMuted;
Chart.defaults.borderColor = COLORS.grid;
Chart.defaults.font.family = "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif";
Chart.defaults.font.size = 12;
Chart.defaults.plugins.legend.labels.usePointStyle = true;
Chart.defaults.plugins.legend.labels.pointStyleWidth = 8;

// ---- Utility functions ----
function formatBillions(n) {
    return (n / 1e9).toFixed(1).replace(".", ",") + " Md\u20ac";
}

function formatMillions(n) {
    return (n / 1e6).toFixed(0) + " M\u20ac";
}

function formatK(n) {
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace(".", ",") + " M";
    if (n >= 1e3) return (n / 1e3).toFixed(0) + " k";
    return n.toString();
}

function formatEur(n) {
    return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
}

// ---- Category filter helper ----
function getSelectedCategory() {
    const sel = document.getElementById("filter-category");
    return sel ? sel.value : "all";
}

function getCategoryData() {
    const cat = getSelectedCategory();
    if (cat === "all") {
        return {
            total2023: DATA.expenditureByYear[2023].total,
            patients2023: DATA.expenditureByYear[2023].patients,
            costPerPatient2023: DATA.expenditureByYear[2023].costPerPatient,
            total2021: DATA.expenditureByYear[2021].total,
            patients2021: DATA.expenditureByYear[2021].patients,
            costPerPatient2021: DATA.expenditureByYear[2021].costPerPatient,
            label: "Toutes maladies psychiatriques",
            yearlyTotals: DATA.expenditureByYear,
        };
    }
    const c = DATA.categoriesBreakdown2023.find(c => c.code === cat);
    if (!c) return getCategoryData.call(null); // fallback
    // Estimate 2021 values (~15% less based on global trend)
    const ratio2021 = DATA.expenditureByYear[2021].total / DATA.expenditureByYear[2023].total;
    const patientRatio2021 = DATA.expenditureByYear[2021].patients / DATA.expenditureByYear[2023].patients;
    return {
        total2023: c.total,
        patients2023: c.patients,
        costPerPatient2023: c.costPerPatient,
        total2021: Math.round(c.total * ratio2021),
        patients2021: Math.round(c.patients * patientRatio2021),
        costPerPatient2021: Math.round(c.costPerPatient * ratio2021 / patientRatio2021),
        label: c.label.replace(/\n/g, " "),
        color: c.color,
    };
}

// ---- KPI Cards ----
function renderKPIs() {
    const cd = getCategoryData();

    const growth = ((cd.total2023 - cd.total2021) / cd.total2021 * 100).toFixed(1);
    const patientGrowth = ((cd.patients2023 - cd.patients2021) / cd.patients2021 * 100).toFixed(1);
    const costGrowth = ((cd.costPerPatient2023 - cd.costPerPatient2021) / cd.costPerPatient2021 * 100).toFixed(1);

    const hospiPct = (DATA.expenditureBreakdown2023.hospitalisationsPsyPublic.amount +
        DATA.expenditureBreakdown2023.hospitalisationsPsyPrive.amount +
        DATA.expenditureBreakdown2023.hospitalisationsSSR.amount +
        DATA.expenditureBreakdown2023.hospitalisationsMCO.amount) / DATA.expenditureByYear[2023].total * 100;

    const hospiSaving = cd.total2023 * 0.55 * DATA.prevention.hospiReductionRate;

    const kpis = [
        {
            label: "D\u00e9penses totales 2023",
            value: cd.total2023 >= 1e9 ? formatBillions(cd.total2023) : formatMillions(cd.total2023),
            detail: `+${growth}% vs 2021`,
            trend: { direction: "up", text: `+${growth}%` },
            color: "purple",
        },
        {
            label: "Patients pris en charge",
            value: formatK(cd.patients2023),
            detail: `+${patientGrowth}% vs 2021`,
            trend: { direction: "up", text: `+${patientGrowth}%` },
            color: "blue",
        },
        {
            label: "Co\u00fbt moyen / patient",
            value: formatEur(cd.costPerPatient2023),
            detail: `+${costGrowth}% vs 2021`,
            trend: { direction: "up", text: `+${costGrowth}%` },
            color: "amber",
        },
        {
            label: "Part hospitalisations",
            value: hospiPct.toFixed(0) + "%",
            detail: "des d\u00e9penses totales",
            trend: null,
            color: "red",
        },
        {
            label: "\u00c9conomie potentielle",
            value: hospiSaving >= 1e9 ? formatBillions(hospiSaving) : formatMillions(hospiSaving),
            detail: "si 20% hospi. \u00e9vit\u00e9es",
            trend: { direction: "down", text: "-20% hospi." },
            color: "green",
        },
    ];

    const grid = document.getElementById("kpi-grid");
    grid.innerHTML = kpis.map(k => `
        <div class="kpi-card ${k.color}">
            <div class="kpi-label">${k.label}</div>
            <div class="kpi-value">${k.value}</div>
            <div class="kpi-detail">${k.detail}</div>
            ${k.trend ? `<div class="kpi-trend ${k.trend.direction}">${k.trend.direction === "up" ? "\u2191" : "\u2193"} ${k.trend.text}</div>` : ""}
        </div>
    `).join("");
}

// ---- Chart: Expenditure Evolution ----
function renderEvolutionChart() {
    const years = Object.keys(DATA.expenditureByYear).map(Number);
    const totals = years.map(y => DATA.expenditureByYear[y].total / 1e9);

    new Chart(document.getElementById("chart-evolution"), {
        type: "bar",
        data: {
            labels: years,
            datasets: [{
                label: "D\u00e9penses (Md\u20ac)",
                data: totals,
                backgroundColor: years.map(y => y >= 2021 ? COLORS.purple : COLORS.purple + "66"),
                borderColor: COLORS.purple,
                borderWidth: 1,
                borderRadius: 4,
            }, {
                label: "Tendance",
                data: totals,
                type: "line",
                borderColor: COLORS.amber,
                borderWidth: 2,
                pointRadius: 0,
                tension: 0.3,
                fill: false,
            }],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: true, position: "top" },
                tooltip: {
                    callbacks: {
                        label: ctx => {
                            const y = years[ctx.dataIndex];
                            const d = DATA.expenditureByYear[y];
                            return [
                                `D\u00e9penses: ${formatBillions(d.total)}`,
                                `Patients: ${formatK(d.patients)}`,
                                `Co\u00fbt/patient: ${formatEur(d.costPerPatient)}`,
                            ];
                        },
                    },
                },
            },
            scales: {
                y: {
                    beginAtZero: false,
                    min: 12,
                    ticks: { callback: v => v + " Md\u20ac" },
                },
            },
        },
    });
}

// ---- Chart: Expenditure Breakdown (Doughnut) ----
function renderRepartitionChart() {
    const bd = DATA.expenditureBreakdown2023;

    // Group into categories
    const categories = [
        { label: "Hospi. psychiatrie", amount: bd.hospitalisationsPsyPublic.amount + bd.hospitalisationsPsyPrive.amount, color: COLORS.red },
        { label: "Hospi. SSR + MCO", amount: bd.hospitalisationsSSR.amount + bd.hospitalisationsMCO.amount, color: COLORS.pink },
        { label: "Soins de ville", amount: bd.soinsVilleSpecialistes.amount + bd.soinsVilleGeneralistes.amount + bd.soinsInfirmiers.amount + bd.biologie.amount + bd.dentaire.amount, color: COLORS.blue },
        { label: "M\u00e9dicaments", amount: bd.medicaments.amount, color: COLORS.cyan },
        { label: "Transports", amount: bd.transports.amount, color: COLORS.amber },
        { label: "Indemnit\u00e9s journali\u00e8res", amount: bd.indemnites.amount, color: COLORS.green },
        { label: "Invalidit\u00e9 + autres", amount: bd.invalidite.amount + bd.autresEspeces.amount, color: COLORS.slate },
    ];

    new Chart(document.getElementById("chart-repartition"), {
        type: "doughnut",
        data: {
            labels: categories.map(c => c.label),
            datasets: [{
                data: categories.map(c => c.amount),
                backgroundColor: categories.map(c => c.color),
                borderColor: COLORS.surface,
                borderWidth: 2,
            }],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "55%",
            plugins: {
                legend: {
                    position: "right",
                    labels: { font: { size: 11 }, padding: 12 },
                },
                tooltip: {
                    callbacks: {
                        label: ctx => {
                            const total = categories.reduce((s, c) => s + c.amount, 0);
                            const pct = (ctx.parsed / total * 100).toFixed(1);
                            return ` ${ctx.label}: ${formatBillions(ctx.parsed)} (${pct}%)`;
                        },
                    },
                },
            },
        },
    });
}

// ---- Chart: Categories Breakdown ----
function renderCategoriesChart() {
    const cats = DATA.categoriesBreakdown2023;

    categoriesChart = new Chart(document.getElementById("chart-categories"), {
        type: "bar",
        data: {
            labels: cats.map(c => c.label),
            datasets: [
                {
                    label: "D\u00e9penses (Md\u20ac)",
                    data: cats.map(c => c.total / 1e9),
                    backgroundColor: cats.map(c => c.color),
                    borderRadius: 4,
                    yAxisID: "y",
                },
                {
                    label: "Co\u00fbt/patient (\u20ac)",
                    data: cats.map(c => c.costPerPatient),
                    type: "line",
                    borderColor: COLORS.amber,
                    backgroundColor: COLORS.amber + "33",
                    borderWidth: 2,
                    pointRadius: 5,
                    pointBackgroundColor: COLORS.amber,
                    yAxisID: "y1",
                    tension: 0.2,
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                tooltip: {
                    callbacks: {
                        afterLabel: ctx => {
                            if (ctx.datasetIndex === 0) {
                                const c = cats[ctx.dataIndex];
                                return `Patients: ${formatK(c.patients)}\nCo\u00fbt/patient: ${formatEur(c.costPerPatient)}`;
                            }
                        },
                    },
                },
            },
            scales: {
                y: {
                    position: "left",
                    ticks: { callback: v => v + " Md\u20ac" },
                    title: { display: true, text: "D\u00e9penses" },
                },
                y1: {
                    position: "right",
                    grid: { drawOnChartArea: false },
                    ticks: { callback: v => formatEur(v) },
                    title: { display: true, text: "Co\u00fbt / patient" },
                },
            },
        },
    });
}

// ---- Chart: Patient Evolution ----
function renderPatientsChart() {
    const years = Object.keys(DATA.expenditureByYear).map(Number);
    const patients = years.map(y => DATA.expenditureByYear[y].patients / 1e6);
    const costs = years.map(y => DATA.expenditureByYear[y].costPerPatient);

    new Chart(document.getElementById("chart-patients"), {
        type: "line",
        data: {
            labels: years,
            datasets: [
                {
                    label: "Patients (millions)",
                    data: patients,
                    borderColor: COLORS.blue,
                    backgroundColor: COLORS.blue + "22",
                    borderWidth: 2,
                    fill: true,
                    tension: 0.3,
                    yAxisID: "y",
                },
                {
                    label: "Co\u00fbt/patient (\u20ac)",
                    data: costs,
                    borderColor: COLORS.red,
                    borderWidth: 2,
                    borderDash: [5, 5],
                    tension: 0.3,
                    pointRadius: 4,
                    pointBackgroundColor: COLORS.red,
                    yAxisID: "y1",
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                tooltip: {
                    callbacks: {
                        label: ctx => {
                            if (ctx.datasetIndex === 0) return `Patients: ${(ctx.parsed.y).toFixed(2)} M`;
                            return `Co\u00fbt/patient: ${formatEur(ctx.parsed.y)}`;
                        },
                    },
                },
            },
            scales: {
                y: {
                    position: "left",
                    ticks: { callback: v => v.toFixed(1) + " M" },
                    title: { display: true, text: "Patients" },
                },
                y1: {
                    position: "right",
                    grid: { drawOnChartArea: false },
                    ticks: { callback: v => formatEur(v) },
                    title: { display: true, text: "Co\u00fbt / patient" },
                },
            },
        },
    });
}

// ---- CoviPrev Map + Chart ----
let map, geojsonLayer, coviprevChart;
const GEOJSON_URL = "data/regions.geojson";

function getColorScale(value, indicator) {
    const ranges = {
        anxiete: { min: 10, max: 35 },
        depression: { min: 8, max: 30 },
        pbsommeil: { min: 45, max: 80 },
    };
    const r = ranges[indicator];
    const t = Math.max(0, Math.min(1, (value - r.min) / (r.max - r.min)));

    // Interpolate from green to yellow to red
    if (t < 0.5) {
        const s = t * 2;
        return `rgb(${Math.round(34 + s * 211)}, ${Math.round(197 - s * 39)}, ${Math.round(94 - s * 94)})`;
    } else {
        const s = (t - 0.5) * 2;
        return `rgb(${Math.round(245 - s * 6)}, ${Math.round(158 - s * 90)}, ${Math.round(0 + s * 68)})`;
    }
}

function getNationalAverage(waveId, indicator) {
    const waveData = DATA.coviprevData[waveId];
    if (!waveData) return null;
    const values = Object.values(waveData).map(d => d[indicator]).filter(v => v != null);
    if (values.length === 0) return null;
    return values.reduce((a, b) => a + b, 0) / values.length;
}

// Compute average across all waves for a given region and indicator
function getRegionAverage(regionCode, indicator) {
    const waveIds = Object.keys(DATA.coviprevData);
    const values = [];
    for (const wid of waveIds) {
        const d = DATA.coviprevData[wid][regionCode];
        if (d && d[indicator] != null) values.push(d[indicator]);
    }
    if (values.length === 0) return null;
    return +(values.reduce((a, b) => a + b, 0) / values.length).toFixed(1);
}

function initMap() {
    map = L.map("map", {
        center: [46.8, 2.5],
        zoom: 5.5,
        zoomControl: true,
        scrollWheelZoom: false,
        attributionControl: false,
    });

    // Dark background without external tiles
    const darkBg = L.rectangle([[-90, -180], [90, 180]], {
        fillColor: "#1e293b",
        fillOpacity: 1,
        stroke: false,
        interactive: false,
    }).addTo(map);

    // Try to add tile layer but don't block if it fails
    try {
        L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}{r}.png", {
            maxZoom: 10,
        }).addTo(map);
    } catch (e) { /* tiles optional */ }

    fetch(GEOJSON_URL)
        .then(r => r.json())
        .then(geojson => {
            geojsonLayer = L.geoJSON(geojson, {
                style: feature => getRegionStyle(feature),
                onEachFeature: (feature, layer) => {
                    layer.on({
                        mouseover: e => highlightRegion(e),
                        mouseout: e => resetRegion(e),
                    });
                },
            }).addTo(map);
            updateMap();
        })
        .catch(err => {
            console.warn("GeoJSON load failed:", err);
        });

    // Add legend
    const legend = L.control({ position: "bottomright" });
    legend.onAdd = () => {
        const div = L.DomUtil.create("div", "map-legend");
        div.innerHTML = `
            <div class="legend-title">Intensit\u00e9</div>
            <div class="legend-item"><span class="legend-color" style="background:#22c55e"></span> Faible</div>
            <div class="legend-item"><span class="legend-color" style="background:#f59e0b"></span> Mod\u00e9r\u00e9</div>
            <div class="legend-item"><span class="legend-color" style="background:#ef4444"></span> \u00c9lev\u00e9</div>
        `;
        return div;
    };
    legend.addTo(map);
}

function getRegionCode(feature) {
    const name = feature.properties.nom;
    for (const [code, rName] of Object.entries(DATA.regionMapping)) {
        if (rName === name) return code;
    }
    return null;
}

function getRegionStyle(feature) {
    const indicator = document.getElementById("filter-indicator").value;
    const code = getRegionCode(feature);

    if (!code) {
        return { fillColor: "#334155", fillOpacity: 0.5, weight: 1, color: "#475569" };
    }

    const value = getRegionAverage(code, indicator);
    if (value == null) {
        return { fillColor: "#334155", fillOpacity: 0.5, weight: 1, color: "#475569" };
    }

    return {
        fillColor: getColorScale(value, indicator),
        fillOpacity: 0.75,
        weight: 1,
        color: "#475569",
    };
}

function highlightRegion(e) {
    const layer = e.target;
    const feature = layer.feature;
    const code = getRegionCode(feature);
    const indicator = document.getElementById("filter-indicator").value;

    layer.setStyle({ weight: 2, color: "#f1f5f9", fillOpacity: 0.9 });
    layer.bringToFront();

    if (code) {
        const avgAnx = getRegionAverage(code, "anxiete");
        const avgDep = getRegionAverage(code, "depression");
        const avgSom = getRegionAverage(code, "pbsommeil");
        const indicatorLabels = { anxiete: "Anxi\u00e9t\u00e9", depression: "D\u00e9pression", pbsommeil: "Sommeil" };
        const val = getRegionAverage(code, indicator);
        const content = `
            <strong>${feature.properties.nom}</strong><br>
            <em>Moyennes toutes vagues</em><br>
            ${avgAnx != null ? "Anxi\u00e9t\u00e9: " + avgAnx + "%" : ""}<br>
            ${avgDep != null ? "D\u00e9pression: " + avgDep + "%" : ""}<br>
            ${avgSom != null ? "Sommeil: " + avgSom + "%" : ""}
        `;
        layer.bindPopup(content).openPopup();
    }
}

function resetRegion(e) {
    geojsonLayer.resetStyle(e.target);
    e.target.closePopup();
}

function updateMap() {
    if (geojsonLayer) {
        geojsonLayer.eachLayer(layer => {
            layer.setStyle(getRegionStyle(layer.feature));
        });
    }
}

// ---- CoviPrev temporal chart ----
function renderCoviprevChart() {
    const availableWaves = [1, 2, 5, 10, 17, 22, 28];
    const labels = availableWaves.map(id => {
        const w = DATA.coviprevWaves.find(w => w.id === id);
        return w ? w.label.replace(/^V\d+ : /, "") : `V${id}`;
    });

    const avgAnx = availableWaves.map(id => getNationalAverage(id, "anxiete"));
    const avgDep = availableWaves.map(id => getNationalAverage(id, "depression"));
    const avgSom = availableWaves.map(id => getNationalAverage(id, "pbsommeil"));

    const ctx = document.getElementById("chart-coviprev");
    if (coviprevChart) coviprevChart.destroy();

    coviprevChart = new Chart(ctx, {
        type: "line",
        data: {
            labels,
            datasets: [
                {
                    label: "Anxi\u00e9t\u00e9 (%)",
                    data: avgAnx,
                    borderColor: COLORS.red,
                    backgroundColor: COLORS.red + "22",
                    borderWidth: 2,
                    fill: true,
                    tension: 0.3,
                },
                {
                    label: "D\u00e9pression (%)",
                    data: avgDep,
                    borderColor: COLORS.purple,
                    backgroundColor: COLORS.purple + "22",
                    borderWidth: 2,
                    fill: true,
                    tension: 0.3,
                },
                {
                    label: "Probl\u00e8mes de sommeil (%)",
                    data: avgSom,
                    borderColor: COLORS.amber,
                    backgroundColor: COLORS.amber + "22",
                    borderWidth: 2,
                    fill: true,
                    tension: 0.3,
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                tooltip: {
                    callbacks: {
                        label: ctx => ` ${ctx.dataset.label}: ${ctx.parsed.y != null ? ctx.parsed.y.toFixed(1) + "%" : "N/D"}`,
                    },
                },
            },
            scales: {
                y: {
                    min: 0,
                    max: 85,
                    ticks: { callback: v => v + "%" },
                },
                x: {
                    ticks: { maxRotation: 45 },
                },
            },
        },
    });
}

// ---- Prevention Section ----
function renderPreventionSection() {
    const saving = DATA.prevention.totalHospi2023 * DATA.prevention.hospiReductionRate;
    document.getElementById("prev-hospi-saving").textContent = formatBillions(saving);

    const hospiDetails = [
        { label: "Hospi. psychiatrie publique", saving: DATA.expenditureBreakdown2023.hospitalisationsPsyPublic.amount * 0.20 },
        { label: "Hospi. psychiatrie priv\u00e9e", saving: DATA.expenditureBreakdown2023.hospitalisationsPsyPrive.amount * 0.20 },
        { label: "Hospi. SSR", saving: DATA.expenditureBreakdown2023.hospitalisationsSSR.amount * 0.20 },
        { label: "Indemnit\u00e9s journali\u00e8res", saving: DATA.expenditureBreakdown2023.indemnites.amount * 0.15 },
    ];

    document.getElementById("prev-hospi-list").innerHTML = hospiDetails.map(h => `
        <li><span>${h.label}</span><span class="saving">-${formatMillions(h.saving)}</span></li>
    `).join("");

    // Prevention comparison chart
    new Chart(document.getElementById("chart-prevention"), {
        type: "bar",
        data: {
            labels: ["Prise en charge\npr\u00e9coce", "Prise en charge\ntardive"],
            datasets: [{
                data: [DATA.prevention.costEarlyIntervention, DATA.prevention.costLateHospitalization],
                backgroundColor: [COLORS.green, COLORS.red],
                borderRadius: 6,
                barThickness: 60,
            }],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            indexAxis: "y",
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: ctx => ` Co\u00fbt annuel/patient: ${formatEur(ctx.parsed.x)}`,
                    },
                },
            },
            scales: {
                x: {
                    ticks: { callback: v => formatEur(v) },
                    title: { display: true, text: "Co\u00fbt annuel par patient" },
                },
            },
        },
    });

    // Levers list
    const levers = [
        { label: "D\u00e9pistage pr\u00e9coce en m\u00e9decine g\u00e9n\u00e9rale", impact: "Fort", color: COLORS.green },
        { label: "Remboursement des psychoth\u00e9rapies", impact: "Fort", color: COLORS.green },
        { label: "Programmes de pr\u00e9vention en entreprise", impact: "Mod\u00e9r\u00e9", color: COLORS.amber },
        { label: "T\u00e9l\u00e9consultation psy en zones sous-denses", impact: "Mod\u00e9r\u00e9", color: COLORS.amber },
        { label: "Accompagnement post-hospitalisation", impact: "Fort", color: COLORS.green },
        { label: "Formation des aidants et familles", impact: "Mod\u00e9r\u00e9", color: COLORS.amber },
    ];

    document.getElementById("levers-list").innerHTML = levers.map(l => `
        <li><span>${l.label}</span><span style="color:${l.color};font-weight:600;font-size:0.8rem;">${l.impact}</span></li>
    `).join("");
}

// ---- Projection Chart ----
function renderProjectionChart() {
    const p = DATA.prevention;
    const base = DATA.expenditureByYear[2023].total / 1e9;

    const trendData = p.projectionYears.map((y, i) => +(base * Math.pow(1 + p.trendGrowthRate, i)).toFixed(1));
    const preventionData = p.projectionYears.map((y, i) => +(base * Math.pow(1 + p.preventionGrowthRate, i)).toFixed(1));

    new Chart(document.getElementById("chart-projection"), {
        type: "line",
        data: {
            labels: p.projectionYears,
            datasets: [
                {
                    label: "Tendance actuelle (+4,5%/an)",
                    data: trendData,
                    borderColor: COLORS.red,
                    backgroundColor: COLORS.red + "15",
                    borderWidth: 2,
                    fill: true,
                    tension: 0.3,
                    borderDash: [6, 3],
                },
                {
                    label: "Avec pr\u00e9vention renforc\u00e9e (+1,5%/an)",
                    data: preventionData,
                    borderColor: COLORS.green,
                    backgroundColor: COLORS.green + "15",
                    borderWidth: 2,
                    fill: true,
                    tension: 0.3,
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                tooltip: {
                    callbacks: {
                        label: ctx => ` ${ctx.dataset.label}: ${ctx.parsed.y.toFixed(1)} Md\u20ac`,
                        afterBody: items => {
                            if (items.length === 2) {
                                const diff = items[0].parsed.y - items[1].parsed.y;
                                return `\u0394 \u00c9conomie: ${diff.toFixed(1)} Md\u20ac`;
                            }
                        },
                    },
                },
                annotation: {},
            },
            scales: {
                y: {
                    ticks: { callback: v => v + " Md\u20ac" },
                    title: { display: true, text: "D\u00e9penses rembours\u00e9es" },
                },
            },
        },
    });
}

// ---- Filters ----
let evolutionChart, repartitionChart, categoriesChart, patientsChart;

function onCategoryChange() {
    renderKPIs();
    // Highlight selected category in the bar chart
    if (categoriesChart) {
        const cat = getSelectedCategory();
        const cats = DATA.categoriesBreakdown2023;
        categoriesChart.data.datasets[0].backgroundColor = cats.map(c =>
            cat === "all" || c.code === cat ? c.color : c.color + "33"
        );
        categoriesChart.update();
    }
}

function initFilters() {
    document.getElementById("filter-indicator").addEventListener("change", () => {
        updateMap();
    });

    document.getElementById("filter-category").addEventListener("change", () => {
        onCategoryChange();
    });
}

// ---- Init ----
function initAll() {
    renderKPIs();
    renderEvolutionChart();
    renderRepartitionChart();
    renderCategoriesChart();
    renderPatientsChart();
    initFilters();
    initMap();
    renderCoviprevChart();
    renderPreventionSection();
    renderProjectionChart();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAll);
} else {
    initAll();
}
