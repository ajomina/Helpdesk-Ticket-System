const API = "http://localhost:5000/api/tickets";
let allTickets = [];
let categoryBarChart, monthlyTrendChart, priorityMixChart;
let kpiSparkCharts = [];
let categoryDonutCharts = [];

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

document.addEventListener("DOMContentLoaded", function() {
  loadTickets();
});

async function loadTickets() {
  try {
    const response = await fetch(API);
    const tickets = await response.json();
    allTickets = tickets;
    populateCategoryTrendFilter(tickets);
    updateDashboard(tickets);
    renderKpiSparklines(tickets);
    renderCharts(tickets);
    renderReports(tickets);
    updateCategoryStats();
    updateAvgResolutionTime();
    renderReceivedTable(tickets);
    applyFilters();
    return tickets;
  } catch (error) {
    console.error("Error loading tickets:", error);
    return null;
  }
}

async function refreshDashboard() {
  const tickets = await loadTickets();
  if (tickets) {
    showToast(`Dashboard refreshed: ${tickets.length} tickets loaded`);
  } else {
    showToast("Refresh failed. Check the console.", true);
  }
}

function showNotificationsSummary() {
  const total = allTickets.length;
  const open = allTickets.filter((t) => t.status === "Open").length;
  const progress = allTickets.filter((t) => t.status === "In Progress").length;
  const resolved = allTickets.filter((t) => t.status === "Resolved").length;
  showToast(`Notifications: ${open} open, ${progress} in progress, ${resolved} resolved`, false, 4500);
}

function showToast(message, isError = false, duration = 2500) {
  let toast = document.getElementById("adminToast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "adminToast";
    toast.style.position = "fixed";
    toast.style.right = "18px";
    toast.style.bottom = "18px";
    toast.style.zIndex = "2000";
    toast.style.padding = "12px 16px";
    toast.style.fontSize = "13px";
    toast.style.fontWeight = "600";
    toast.style.color = "#fff";
    toast.style.boxShadow = "0 16px 32px rgba(15, 23, 42, 0.18)";
    toast.style.borderRadius = "0";
    document.body.appendChild(toast);
  }

  toast.style.background = isError ? "#dc2626" : "#3b82c4";
  toast.textContent = message;
  toast.style.display = "block";

  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toast.style.display = "none";
  }, duration);
}

function switchTab(tabName) {
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.tab === tabName);
  });
  document.querySelectorAll(".tab-panel").forEach((panel) => {
    panel.classList.toggle("active", panel.id === `tab-${tabName}`);
  });

  if (tabName === "raised") applyFilters();
  if (tabName === "received") renderReceivedTable(allTickets);
}

function getCategoryColor(name) {
  const key = (name || "").toLowerCase();
  const colors = {
    software: "#8b5cf6",
    hardware: "#f97316",
    network: "#0ea5e9",
    security: "#ef4444",
    it: "#22c55e",
    accounts: "#ef4444",
    hr: "#6366f1",
    feedback: "#f59e0b",
    recruitment: "#06b6d4"
  };
  return colors[key] || "#64748b";
}

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function isToday(dateStr) {
  return startOfDay(dateStr).getTime() === startOfDay(new Date()).getTime();
}

function isLast30Days(dateStr) {
  const d = new Date(dateStr);
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 30);
  return d >= cutoff;
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.innerText = value;
}

function updateDashboard(tickets) {
  const total = tickets.length;
  const open = tickets.filter((t) => t.status === "Open").length;
  const progress = tickets.filter((t) => t.status === "In Progress").length;
  const resolved = tickets.filter((t) => t.status === "Resolved").length;

  const closedToday = tickets.filter(
    (t) => t.status === "Resolved" && isToday(t.updatedAt || t.createdAt)
  ).length;
  const raisedToday = tickets.filter((t) => isToday(t.createdAt)).length;

  const resolved30 = tickets.filter(
    (t) => t.status === "Resolved" && isLast30Days(t.updatedAt || t.createdAt)
  );
  let avgDays = "—";
  if (resolved30.length > 0) {
    let totalDays = 0;
    resolved30.forEach((ticket) => {
      const created = new Date(ticket.createdAt);
      const updated = new Date(ticket.updatedAt || ticket.createdAt);
      totalDays += Math.floor((updated - created) / (1000 * 60 * 60 * 24));
    });
    avgDays = (totalDays / resolved30.length).toFixed(1) + "d";
  }

  setText("kpiAvgResponse", avgDays);
  setText("kpiClosedToday", String(closedToday).padStart(2, "0"));
  setText("kpiOpen", String(open).padStart(2, "0"));
  setText("kpiProgress", String(progress).padStart(2, "0"));
  setText("kpiTotal", String(total).padStart(2, "0"));
  setText("kpiRaisedToday", String(raisedToday).padStart(2, "0"));
  setText("kpiOpenCompact", `${open} open`);
  setText("openTicketsCompact", open);

  setText("totalTickets", total);
  setText("openTickets", open);
  setText("progressTickets", progress);
  setText("resolvedTickets", resolved);

  renderDashboardEnhancements(tickets);
}

function renderDashboardEnhancements(tickets) {
  renderPriorityMixChart(tickets);
  renderRecentActivity(tickets);

  const resolvedTickets = tickets.filter((t) => t.status === "Resolved");
  const slaMetCount = resolvedTickets.filter((t) => {
    const created = new Date(t.createdAt);
    const updated = new Date(t.updatedAt || t.createdAt);
    const hours = (updated - created) / (1000 * 60 * 60);
    return hours <= 24;
  }).length;
  const slaPct = resolvedTickets.length ? Math.round((slaMetCount / resolvedTickets.length) * 100) : 0;
  setText("opsSlaMet", `${slaPct}%`);

  const counts = getCategoryCounts(tickets);
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const topCategory = entries[0];
  setText("opsTopCategory", topCategory ? topCategory[0] : "—");
  setText(
    "opsTopCategoryMeta",
    topCategory ? `${topCategory[1]} tickets in the queue` : "No category data yet"
  );

  const lastTicket = [...tickets].sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt))[0];
  if (lastTicket) {
    const lastDate = new Date(lastTicket.updatedAt || lastTicket.createdAt);
    setText("opsLastActivity", lastDate.toLocaleDateString());
    setText("opsLastActivityMeta", `${lastTicket.ticketId} · ${lastTicket.status}`);
  } else {
    setText("opsLastActivity", "—");
    setText("opsLastActivityMeta", "Waiting for updates");
  }
}

function renderPriorityMixChart(tickets) {
  const priorities = ["Low", "Medium", "High", "Critical"];
  const counts = priorities.map((priority) => tickets.filter((ticket) => ticket.priority === priority).length);
  const total = counts.reduce((sum, value) => sum + value, 0);

  const list = document.getElementById("priorityMixList");
  const totalEl = document.getElementById("priorityMixTotal");
  const topEl = document.getElementById("priorityMixTop");
  if (!list || !totalEl || !topEl) return;

  const meta = priorities.map((priority, index) => ({
    priority,
    count: counts[index],
    share: total ? Math.round((counts[index] / total) * 100) : 0,
    color: ["#94a3b8", "#5ba3e0", "#f97316", "#ef4444"][index]
  }));

  totalEl.textContent = String(total).padStart(2, "0");
  const top = [...meta].sort((a, b) => b.count - a.count)[0];
  topEl.textContent = top && top.count ? `${top.priority} · ${top.share}%` : "—";

  list.innerHTML = meta.map((item) => `
    <div class="priority-row">
      <div class="priority-row-head">
        <span class="priority-dot" style="--priority-color:${item.color}"></span>
        <span class="priority-name">${item.priority}</span>
        <span class="priority-count">${item.count}</span>
      </div>
      <div class="priority-track">
        <span class="priority-fill" style="width:${item.share}%; --priority-color:${item.color}"></span>
      </div>
      <span class="priority-share">${item.share}% of queue</span>
    </div>
  `).join("");
}

function renderRecentActivity(tickets) {
  const list = document.getElementById("recentActivityList");
  if (!list) return;

  const recent = [...tickets]
    .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt))
    .slice(0, 5);

  if (recent.length === 0) {
    list.innerHTML = '<p class="recent-empty">No recent activity yet.</p>';
    return;
  }

  list.innerHTML = recent.map((ticket) => `
    <article class="recent-activity-item">
      <div>
        <strong>${ticket.title}</strong>
        <p>${ticket.ticketId} · ${ticket.category} · ${ticket.createdBy}</p>
      </div>
      <div class="recent-activity-meta">
        <span class="recent-status ${ticket.status.toLowerCase().replace(/\s+/g, '-')}">${ticket.status}</span>
        <time>${new Date(ticket.updatedAt || ticket.createdAt).toLocaleDateString()}</time>
      </div>
    </article>
  `).join("");
}

// RENDER TABLE
function renderTable(tickets) {
  const tbody = document.getElementById("ticketTableBody");
  tbody.innerHTML = "";

  tickets.forEach(ticket => {
    const statusClass = ticket.status === "Resolved" ? "resolved" : 
                       ticket.status === "In Progress" ? "progress" : "open";
    const priorityClass = ticket.priority.toLowerCase();
    const slaStatus = checkSLA(ticket);
    const slaClass = (slaStatus === "Met" || slaStatus === "On Track") ? "sla-met" : slaStatus === "At Risk" ? "sla-risk" : "sla-missed";

    const row = document.createElement("tr");
    row.innerHTML = `
      <td><input type="checkbox" class="ticket-checkbox" data-ticket-id="${ticket._id}"></td>
      <td>${ticket.ticketId}</td>
      <td class="ticket-title"><a href="#" onclick="viewTicketDetail('${ticket._id}'); return false;" class="ticket-link">${ticket.title}</a></td>
      <td><span class="badge ${statusClass}">${ticket.status}</span></td>
      <td><span class="badge ${priorityClass}">${ticket.priority}</span></td>
      <td>${ticket.category}</td>
      <td>${ticket.createdBy}</td>
      <td>${new Date(ticket.createdAt).toLocaleDateString()}</td>
      <td>
        <div class="table-actions">
          <span class="badge ${slaClass}" title="SLA Status">${slaStatus}</span>
          <select onchange="updateStatus('${ticket._id}', this.value)">
            <option value="">Change</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
          </select>
          <button class="table-btn delete-btn" onclick="deleteTicket('${ticket._id}')">Delete</button>
        </div>
      </td>
    `;
    tbody.appendChild(row);
  });
}

function populateCategoryTrendFilter(tickets) {
  const sel = document.getElementById("categoryTrendFilter");
  if (!sel) return;
  const current = sel.value;
  const categories = [...new Set(tickets.map((t) => t.category).filter(Boolean))].sort();
  sel.innerHTML = '<option value="">All categories</option>';
  categories.forEach((c) => {
    sel.innerHTML += `<option value="${c}">${c}</option>`;
  });
  if (categories.includes(current)) sel.value = current;
}

function getLast7DayCounts(tickets, predicate) {
  const counts = [];
  for (let i = 6; i >= 0; i--) {
    const day = new Date();
    day.setDate(day.getDate() - i);
    day.setHours(0, 0, 0, 0);
    const next = new Date(day);
    next.setDate(next.getDate() + 1);
    counts.push(
      tickets.filter((t) => {
        const d = new Date(t.createdAt);
        return predicate(t) && d >= day && d < next;
      }).length
    );
  }
  return counts;
}

function renderKpiSparklines(tickets) {
  kpiSparkCharts.forEach((c) => c.destroy());
  kpiSparkCharts = [];

  const series = [
    getLast7DayCounts(tickets, (t) => t.status === "Resolved"),
    getLast7DayCounts(tickets, (t) => t.status === "Resolved"),
    getLast7DayCounts(tickets, (t) => t.status === "Open"),
    getLast7DayCounts(tickets, (t) => t.status === "In Progress"),
    getLast7DayCounts(tickets, () => true),
    getLast7DayCounts(tickets, () => true)
  ];

  const colors = ["#5ba3e0", "#62c08c", "#f59e0b", "#ef7b7b", "#7c93ff", "#d28cff"];

  series.forEach((data, i) => {
    const canvas = document.getElementById(`spark${i}`);
    if (!canvas) return;
    const chart = new Chart(canvas.getContext("2d"), {
      type: "line",
      data: {
        labels: data.map((_, idx) => idx),
        datasets: [{
          data,
          borderColor: colors[i],
          backgroundColor: colors[i] + "22",
          fill: true,
          tension: 0.4,
          pointRadius: 0,
          borderWidth: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
        scales: {
          x: { display: false },
          y: { display: false, min: 0 }
        }
      }
    });
    kpiSparkCharts.push(chart);
  });
}

function getCategoryCounts(tickets) {
  const counts = {};
  tickets.forEach((t) => {
    const cat = t.category || "Other";
    counts[cat] = (counts[cat] || 0) + 1;
  });
  return counts;
}

function renderCategoryBarChart(tickets, canvasId, isAlt) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  const counts = getCategoryCounts(tickets);
  const entries = Object.entries(counts)
    .map(([label, value]) => ({ label, value, color: getCategoryColor(label) }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  const total = entries.reduce((sum, item) => sum + item.value, 0);
  const top = entries[0] || null;
  const bottom = entries[entries.length - 1] || null;
  const maxValue = Math.max(1, ...entries.map((item) => item.value));

  if (!isAlt) {
    setText("categoryChartTotal", String(total).padStart(2, "0"));
    setText("categoryChartTop", top ? `${top.label} (${top.value})` : "—");
    setText("categoryChartBottom", bottom ? `${bottom.label} (${bottom.value})` : "—");
    setText("categoryChartActive", String(entries.length).padStart(2, "0"));
  }

  canvas.innerHTML = entries.length
    ? entries.map((item, index) => {
        const share = total ? Math.round((item.value / total) * 100) : 0;
        const width = Math.max(12, Math.round((item.value / maxValue) * 100));
        const badge = String(item.value).padStart(2, "0");
        return `
          <div class="leaderboard-row ${index === 0 ? "leaderboard-row-top" : ""}">
            <div class="leaderboard-head">
              <span class="leaderboard-rank">${String(index + 1).padStart(2, "0")}</span>
              <div class="leaderboard-copy">
                <strong>${item.label}</strong>
                <span>${share}% of queue</span>
              </div>
              <span class="leaderboard-count">${badge}</span>
            </div>
            <div class="leaderboard-track">
              <span class="leaderboard-fill" style="width:${width}%; --row-color:${item.color};"></span>
            </div>
          </div>
        `;
      }).join("")
    : '<p class="chart-empty-note">No category data yet.</p>';
}

function renderMonthlyTrendChart(tickets) {
  const canvas = document.getElementById("monthlyTrendChart");
  if (!canvas) return;

  const filter = document.getElementById("categoryTrendFilter")?.value || "";
  const year = new Date().getFullYear();
  const monthly = new Array(12).fill(0);

  tickets.forEach((t) => {
    if (filter && t.category !== filter) return;
    const d = new Date(t.createdAt);
    if (d.getFullYear() === year) monthly[d.getMonth()]++;
  });

  const total = monthly.reduce((sum, value) => sum + value, 0);
  const average = total ? (total / 12).toFixed(1) : "0.0";
  const peakValue = Math.max(...monthly);
  const peakIndex = monthly.indexOf(peakValue);
  const peakLabel = peakValue ? `${MONTH_LABELS[peakIndex]} (${peakValue})` : "—";
  const zeroMonths = monthly.filter((value) => value === 0).length;
  const currentMonthIndex = new Date().getMonth();
  const currentMonthValue = monthly[currentMonthIndex] || 0;
  const previousMonthValue = currentMonthIndex > 0 ? monthly[currentMonthIndex - 1] : 0;
  const changeValue = currentMonthValue - previousMonthValue;
  const changeSign = changeValue > 0 ? "+" : "";

  setText("trendChartTotal", String(total).padStart(2, "0"));
  setText("trendChartPeak", peakLabel);
  setText("trendChartAverage", average);
  setText("trendChartZeroMonths", String(zeroMonths).padStart(2, "0"));
  setText("trendChartCurrent", String(currentMonthValue).padStart(2, "0"));
  setText("trendChartChange", `${changeSign}${changeValue}`);

  const maxValue = Math.max(1, ...monthly);
  canvas.innerHTML = `
    <div class="trend-grid">
      ${MONTH_LABELS.map((month, index) => {
        const value = monthly[index];
        const height = value ? Math.max(12, Math.round((value / maxValue) * 100)) : 4;
        const active = value === peakValue && value > 0 ? "trend-month-active" : "";
        return `
          <div class="trend-month ${active}">
            <span class="trend-month-value">${value}</span>
            <span class="trend-month-bar-wrap">
              <span class="trend-month-bar" style="height:${height}%;"></span>
            </span>
            <span class="trend-month-label">${month}</span>
          </div>
        `;
      }).join("")}
    </div>
    <div class="trend-note">${filter ? `Filtered to ${filter}` : `All categories in ${year}`}</div>
  `;
}

function renderCategoryDonuts(tickets) {
  const grid = document.getElementById("categoryDonutGrid");
  if (!grid) return;

  categoryDonutCharts.forEach((c) => c.destroy());
  categoryDonutCharts = [];
  grid.innerHTML = "";

  const categories = [...new Set(tickets.map((t) => t.category).filter(Boolean))].sort().slice(0, 5);

  if (categories.length === 0) {
    grid.innerHTML = '<p style="padding:20px;color:#64748b;grid-column:1/-1;">No category data yet.</p>';
    return;
  }

  const maxVisibleScale = Math.max(
    10,
    ...categories.map((cat) => tickets.filter((t) => t.category === cat && isLast30Days(t.createdAt)).length)
  );

  categories.forEach((cat, index) => {
    const todayCount = tickets.filter((t) => t.category === cat && isToday(t.createdAt)).length;
    const last30 = tickets.filter((t) => t.category === cat && isLast30Days(t.createdAt)).length;
    const visibleValue = Math.max(last30, 1);
    const remainder = Math.max(maxVisibleScale - visibleValue, 0);
    const color = getCategoryColor(cat);

    const card = document.createElement("div");
    card.className = "donut-card";
    card.innerHTML = `
      <h4>${cat} Helpdesk</h4>
      <div class="donut-chart-wrap">
        <canvas id="donutChart${index}"></canvas>
        <div class="donut-center">
          <strong>${last30}</strong>
          <span>Last 30 days</span>
        </div>
      </div>
      <div class="donut-stats">
        <div><span>Today</span><strong>${todayCount}</strong></div>
        <div><span>Last 30 days</span><strong>${last30}</strong></div>
      </div>
    `;
    grid.appendChild(card);

    const ctx = document.getElementById(`donutChart${index}`).getContext("2d");
    const chart = new Chart(ctx, {
      type: "doughnut",
      data: {
        datasets: [{
          data: [visibleValue, remainder || 0.001],
          backgroundColor: [color, "#e2e8f0"],
          borderWidth: 0,
          cutout: "76%"
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { enabled: false } }
      }
    });
    categoryDonutCharts.push(chart);
  });
}

// ===== REPORTS VIEW =====
function renderReports(tickets) {
  const summaryEl = document.getElementById('reportsSummary');
  const listEl = document.getElementById('reportsList');
  if (!summaryEl || !listEl) return;

  const total = tickets.length;
  const open = tickets.filter(t => t.status === 'Open').length;
  const progress = tickets.filter(t => t.status === 'In Progress').length;
  const resolved = tickets.filter(t => t.status === 'Resolved').length;

  // Avg resolution
  const resolved30 = tickets.filter(t => t.status === 'Resolved' && isLast30Days(t.updatedAt || t.createdAt));
  let avgDays = '—';
  if (resolved30.length > 0) {
    let totalDays = 0;
    resolved30.forEach((ticket) => {
      const created = new Date(ticket.createdAt);
      const updated = new Date(ticket.updatedAt || ticket.createdAt);
      totalDays += Math.floor((updated - created) / (1000 * 60 * 60 * 24));
    });
    avgDays = (totalDays / resolved30.length).toFixed(1) + 'd';
  }

  summaryEl.innerHTML = `
    <div class="kpi-card"><p class="kpi-value">${String(total).padStart(2, '0')}</p><p class="kpi-label">Total tickets</p></div>
    <div class="kpi-card"><p class="kpi-value">${String(open).padStart(2,'0')}</p><p class="kpi-label">Open</p></div>
    <div class="kpi-card"><p class="kpi-value">${String(resolved).padStart(2,'0')}</p><p class="kpi-label">Resolved</p></div>
    <div class="kpi-card"><p class="kpi-value">${avgDays}</p><p class="kpi-label">Avg. resolution (30d)</p></div>
  `;

  const reports = [
    { key: 'tickets_by_category', title: 'Tickets by category', desc: 'Counts of tickets grouped by category' },
    { key: 'monthly_trend', title: 'Monthly ticket trend', desc: 'Ticket count per month (current year)' },
    { key: 'sla_details', title: 'SLA details', desc: 'Per-ticket SLA status and timings' },
    { key: 'all_tickets', title: 'Full tickets export', desc: 'CSV export of all tickets' }
  ];

  listEl.innerHTML = '<table style="width:100%;border-collapse:collapse"><thead><tr style="text-align:left"><th style="padding:8px">Report</th><th style="padding:8px">Description</th><th style="padding:8px;width:180px">Action</th></tr></thead><tbody>' +
    reports.map(r => `
      <tr>
        <td style="padding:10px 8px">${r.title}</td>
        <td style="padding:10px 8px;color:var(--text-muted)">${r.desc}</td>
        <td style="padding:10px 8px"><button class="btn-outline" onclick="downloadReport('${r.key}')">Download</button></td>
      </tr>
    `).join('') + '</tbody></table>';
}

function downloadCSV(filename, csv) {
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.URL.revokeObjectURL(url);
}

function downloadReport(key) {
  if (!allTickets || !allTickets.length) return alert('No data');

  const { jsPDF } = window.jspdf || {};
  if (!jsPDF) return alert('PDF library not loaded');

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  doc.setFontSize(14);

  if (key === 'tickets_by_category') {
    doc.text('Tickets by category', 40, 40);
    const counts = {};
    allTickets.forEach(t => { const c = t.category || 'Other'; counts[c] = (counts[c]||0)+1; });
    const body = Object.keys(counts).sort().map(cat => [cat, counts[cat]]);
    doc.autoTable({ head: [['Category','Count']], body, startY: 60, styles: { fontSize: 10 } });
    doc.save('tickets_by_category.pdf');
    return;
  }

  if (key === 'monthly_trend') {
    doc.text('Monthly ticket trend', 40, 40);
    const year = new Date().getFullYear();
    const months = new Array(12).fill(0);
    allTickets.forEach(t => { const d = new Date(t.createdAt); if (d.getFullYear()===year) months[d.getMonth()]++; });
    const body = MONTH_LABELS.map((m,i) => [m, months[i]]);
    doc.autoTable({ head: [['Month','Count']], body, startY: 60, styles: { fontSize: 10 } });
    doc.save('monthly_trend.pdf');
    return;
  }

  if (key === 'sla_details') {
    doc.text('SLA details', 40, 40);
    const body = allTickets.map(t => [t.ticketId, t.title || '', t.status, checkSLA(t), t.createdAt || '', t.updatedAt || '']);
    doc.autoTable({ head: [['Ticket ID','Title','Status','SLA','Created At','Updated At']], body, startY: 60, styles: { fontSize: 9 } });
    doc.save('sla_details.pdf');
    return;
  }

  if (key === 'all_tickets') {
    doc.text('All tickets', 40, 40);
    const body = allTickets.map(t => [t.ticketId, t.title || '', t.status, t.priority || '', t.category || '', new Date(t.createdAt).toLocaleDateString()]);
    doc.autoTable({ head: [['Ticket ID','Title','Status','Priority','Category','Created']], body, startY: 60, styles: { fontSize: 9 } });
    doc.save('all_tickets.pdf');
    return;
  }

  alert('Unknown report type');
}

// Download all reports as separate PDFs packaged in a ZIP
async function downloadAllAsPDFs() {
  if (!allTickets || !allTickets.length) return alert('No tickets to export');

  const reports = [
    { key: 'tickets_by_category', title: 'Tickets by category' },
    { key: 'monthly_trend', title: 'Monthly ticket trend' },
    { key: 'sla_details', title: 'SLA details' },
    { key: 'all_tickets', title: 'Full tickets export' }
  ];

  const zip = new JSZip();

  // Ensure jsPDF available
  const { jsPDF } = window.jspdf || {};
  if (!jsPDF) return alert('PDF library not loaded');

  for (const r of reports) {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    doc.text(r.title, 40, 40);

    if (r.key === 'tickets_by_category') {
      const counts = {};
      allTickets.forEach(t => { const c = t.category || 'Other'; counts[c] = (counts[c]||0)+1; });
      const body = Object.keys(counts).sort().map(cat => [cat, counts[cat]]);
      doc.autoTable({ head: [['Category','Count']], body, startY: 60, styles: { fontSize: 10 } });
    }

    if (r.key === 'monthly_trend') {
      const year = new Date().getFullYear();
      const months = new Array(12).fill(0);
      allTickets.forEach(t => { const d = new Date(t.createdAt); if (d.getFullYear()===year) months[d.getMonth()]++; });
      const body = MONTH_LABELS.map((m,i) => [m, months[i]]);
      doc.autoTable({ head: [['Month','Count']], body, startY: 60, styles: { fontSize: 10 } });
    }

    if (r.key === 'sla_details') {
      const body = allTickets.map(t => [t.ticketId, t.title || '', t.status, checkSLA(t), t.createdAt || '', t.updatedAt || '']);
      doc.autoTable({ head: [['Ticket ID','Title','Status','SLA','Created At','Updated At']], body, startY: 60, styles: { fontSize: 9 } });
    }

    if (r.key === 'all_tickets') {
      const body = allTickets.map(t => [t.ticketId, t.title || '', t.status, t.priority || '', t.category || '', new Date(t.createdAt).toLocaleDateString()]);
      doc.autoTable({ head: [['Ticket ID','Title','Status','Priority','Category','Created']], body, startY: 60, styles: { fontSize: 9 } });
    }

    const pdfBlob = doc.output('blob');
    zip.file(`${r.key}.pdf`, pdfBlob);
  }

  try {
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(zipBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `helpdesk-reports-${new Date().toISOString().slice(0,10)}.zip`;
    a.click();
    URL.revokeObjectURL(url);
  } catch (err) {
    console.error('Error creating zip:', err);
    alert('Failed to create PDF bundle');
  }
}

function renderCharts(tickets) {
  renderCategoryBarChart(tickets, "categoryBarChart", false);
  renderMonthlyTrendChart(tickets);
  renderCategoryDonuts(tickets);
}

function renderReceivedTable(tickets) {
  const tbody = document.getElementById("receivedTableBody");
  if (!tbody) return;

  const search = (document.getElementById("searchFilter")?.value || "").toLowerCase();
  let received = tickets.filter(
    (t) => t.status === "Open" || t.status === "In Progress"
  );

  if (search) {
    received = received.filter(
      (t) =>
        t.ticketId.toLowerCase().includes(search) ||
        t.title.toLowerCase().includes(search) ||
        (t.description && t.description.toLowerCase().includes(search))
    );
  }

  tbody.innerHTML = "";
  received.forEach((ticket) => {
    const statusClass =
      ticket.status === "Resolved"
        ? "resolved"
        : ticket.status === "In Progress"
          ? "progress"
          : "open";
    const priorityClass = ticket.priority.toLowerCase();
    const slaStatus = checkSLA(ticket);
    const slaClass = (slaStatus === "Met" || slaStatus === "On Track")
      ? "sla-met"
      : slaStatus === "At Risk"
        ? "sla-risk"
        : "sla-missed";

    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${ticket.ticketId}</td>
      <td><a href="#" onclick="viewTicketDetail('${ticket._id}'); return false;" class="ticket-link">${ticket.title}</a></td>
      <td><span class="badge ${statusClass}">${ticket.status}</span></td>
      <td><span class="badge ${priorityClass}">${ticket.priority}</span></td>
      <td>${ticket.category}</td>
      <td>${ticket.createdBy}</td>
      <td>${new Date(ticket.createdAt).toLocaleDateString()}</td>
      <td>
        <div class="table-actions">
          <span class="badge ${slaClass}" title="SLA">${slaStatus}</span>
          <select onchange="updateStatus('${ticket._id}', this.value)">
            <option value="">Change</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
          </select>
          <button class="table-btn delete-btn" onclick="deleteTicket('${ticket._id}')">Delete</button>
        </div>
      </td>
    `;
    tbody.appendChild(row);
  });
}

// UPDATE TICKET STATUS
async function updateStatus(ticketId, status) {
  if (!status) return;
  
  try {
    await fetch(`${API}/${ticketId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status })
    });
    loadTickets();
  } catch (error) {
    console.error("Error updating status:", error);
  }
}

// DELETE TICKET
async function deleteTicket(ticketId) {
  if (!confirm("Are you sure?")) return;
  
  try {
    await fetch(`${API}/${ticketId}`, { method: "DELETE" });
    loadTickets();
  } catch (error) {
    console.error("Error deleting ticket:", error);
  }
}

// APPLY FILTERS
function applyFilters() {
  const search = document.getElementById("searchFilter").value.toLowerCase();
  const status = document.getElementById("statusFilter").value;
  const priority = document.getElementById("priorityFilter").value;
  const sort = document.getElementById("sortFilter").value;
  const dateFrom = document.getElementById("dateFrom").value;
  const dateTo = document.getElementById("dateTo").value;

  let filtered = allTickets.filter(t => {
    // Search filter
    const matchesSearch = (t.ticketId.toLowerCase().includes(search) || 
     t.title.toLowerCase().includes(search) || 
     t.description.toLowerCase().includes(search));
    
    // Status filter
    const matchesStatus = !status || t.status === status;
    
    // Priority filter
    const matchesPriority = !priority || t.priority === priority;
    
    // Date range filter
    const ticketDate = new Date(t.createdAt);
    let matchesDate = true;
    if (dateFrom) {
      matchesDate = matchesDate && ticketDate >= new Date(dateFrom);
    }
    if (dateTo) {
      const endDate = new Date(dateTo);
      endDate.setHours(23, 59, 59, 999);
      matchesDate = matchesDate && ticketDate <= endDate;
    }
    
    return matchesSearch && matchesStatus && matchesPriority && matchesDate;
  });

  // Apply sorting
  if (sort === "oldest") {
    filtered.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  } else {
    filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  renderTable(filtered);
  renderReceivedTable(allTickets);
}

// MODAL FUNCTIONS
function openCreateModal() {
  const modal = document.getElementById("ticketModal");
  modal.style.display = "flex";
}

function closeCreateModal() {
  const modal = document.getElementById("ticketModal");
  modal.style.display = "none";
  document.getElementById("ticketForm").reset();
}

// CLOSE DETAIL MODAL
function closeDetailModal() {
  document.getElementById("detailModal").style.display = "none";
}

// VIEW TICKET DETAIL
async function viewTicketDetail(ticketId) {
  try {
    const response = await fetch(`${API}/${ticketId}`);
    const ticket = await response.json();
    
    // Populate ticket details
    document.getElementById("detailId").innerText = ticket.ticketId;
    document.getElementById("detailTitle").innerText = ticket.title;
    document.getElementById("detailStatus").innerHTML = `<span class="badge ${ticket.status === 'Resolved' ? 'resolved' : ticket.status === 'In Progress' ? 'progress' : 'open'}">${ticket.status}</span>`;
    document.getElementById("detailPriority").innerHTML = `<span class="badge ${ticket.priority.toLowerCase()}">${ticket.priority}</span>`;
    document.getElementById("detailCategory").innerText = ticket.category;
    document.getElementById("detailCreatedBy").innerText = ticket.createdBy;
    document.getElementById("detailDescription").innerText = ticket.description;

    // Store current ticket ID
    window.currentTicketId = ticketId;

    // Display comments
    displayComments(ticket.comments || []);

    // Open modal
    document.getElementById("detailModal").style.display = "flex";
  } catch (error) {
    console.error("Error loading ticket details:", error);
    alert("Error loading ticket details");
  }
}

// DISPLAY COMMENTS
function displayComments(comments) {
  const commentsList = document.getElementById("commentsList");
  commentsList.innerHTML = "";

  if (comments.length === 0) {
    commentsList.innerHTML = "<p class='no-comments'>No comments yet. Be the first to comment!</p>";
    return;
  }

  comments.forEach(comment => {
    const commentDiv = document.createElement("div");
    commentDiv.className = "comment";
    commentDiv.innerHTML = `
      <div class="comment-header">
        <strong>${comment.user}</strong> <span class="comment-type">${comment.userType}</span>
      </div>
      <div class="comment-text">${comment.text}</div>
      <div class="comment-time">${new Date(comment.createdAt).toLocaleDateString()} ${new Date(comment.createdAt).toLocaleTimeString()}</div>
    `;
    commentsList.appendChild(commentDiv);
  });
}

// ADD COMMENT
async function addCommentToTicket() {
  const user = document.getElementById("commentUser").value.trim();
  const text = document.getElementById("commentText").value.trim();

  if (!user || !text) {
    alert("Please enter your name and comment");
    return;
  }

  try {
    const response = await fetch(`${API}/${window.currentTicketId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user,
        userType: "Admin",
        text
      })
    });

    if (response.ok) {
      document.getElementById("commentUser").value = "";
      document.getElementById("commentText").value = "";
      
      // Reload ticket details to show new comment
      viewTicketDetail(window.currentTicketId);
    } else {
      alert("Error adding comment");
    }
  } catch (error) {
    console.error("Error adding comment:", error);
    alert("Error adding comment");
  }
}

// Close modal when clicking outside
window.addEventListener('click', function(event) {
  const detailModal = document.getElementById("detailModal");
  
  if (event.target === detailModal) {
    closeDetailModal();
  }
});

// ========== EASY FEATURES ==========

// FEATURE #6: CLEAR ALL FILTERS
function clearAllFilters() {
  document.getElementById("searchFilter").value = "";
  document.getElementById("statusFilter").value = "";
  document.getElementById("priorityFilter").value = "";
  document.getElementById("sortFilter").value = "newest";
  document.getElementById("dateFrom").value = "";
  document.getElementById("dateTo").value = "";
  document.getElementById("bulkStatusSelect").value = "";
  const allCheckboxes = document.querySelectorAll(".ticket-checkbox");
  allCheckboxes.forEach(cb => cb.checked = false);
  document.getElementById("selectAllCheckbox").checked = false;
  renderTable(allTickets);
}

// FEATURE #5: EXPORT TO CSV
function exportToCSV() {
  let csv = "Ticket ID,Title,Status,Priority,Category,Employee,Created Date\n";
  
  allTickets.forEach(ticket => {
    const date = new Date(ticket.createdAt).toLocaleDateString();
    csv += `"${ticket.ticketId}","${ticket.title}","${ticket.status}","${ticket.priority}","${ticket.category}","${ticket.createdBy}","${date}"\n`;
  });
  
  // Create blob and download
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tickets-${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  window.URL.revokeObjectURL(url);
}

// FEATURE #7: CATEGORY SPOTLIGHT
function updateCategoryStats() {
  const container = document.getElementById("categoryStats");

  if (!container) return;

  container.innerHTML = "";

  const categoryMap = new Map();

  allTickets.forEach((ticket) => {
    const name = ticket.category || "Other";
    if (!categoryMap.has(name)) {
      categoryMap.set(name, {
        total: 0,
        open: 0,
        progress: 0,
        resolved: 0,
        lastActivity: null
      });
    }

    const entry = categoryMap.get(name);
    entry.total += 1;
    if (ticket.status === "Open") entry.open += 1;
    if (ticket.status === "In Progress") entry.progress += 1;
    if (ticket.status === "Resolved") entry.resolved += 1;

    const activityDate = new Date(ticket.updatedAt || ticket.createdAt);
    if (!entry.lastActivity || activityDate > entry.lastActivity) {
      entry.lastActivity = activityDate;
    }
  });

  const categories = [...categoryMap.entries()].sort((a, b) => b[1].total - a[1].total);

  if (categories.length === 0) {
    container.innerHTML = '<p class="category-empty">No category data yet.</p>';
    return;
  }

  const total = allTickets.length || 1;
  const busiest = categories[0];

  categories.slice(0, 4).forEach(([name, stats]) => {
    const color = getCategoryColor(name);
    const share = Math.round((stats.total / total) * 100);
    const lastActivity = stats.lastActivity
      ? stats.lastActivity.toLocaleDateString(undefined, { month: "short", day: "numeric" })
      : "—";

    container.innerHTML += `
      <article class="category-card category-card-spotlight">
        <div class="category-card-head">
          <div>
            <div class="category-name-row">
              <span class="category-dot" style="background:${color}"></span>
              <span class="category-name">${name}</span>
            </div>
            <p class="category-subline">${stats.total} tickets • ${share}% of all tickets</p>
          </div>
          <div class="category-count-badge">${stats.total}</div>
        </div>

        <div class="category-stack" aria-hidden="true">
          <span class="stack-open" style="width:${stats.total ? Math.round((stats.open / stats.total) * 100) : 0}%;background:${color}"></span>
          <span class="stack-progress" style="width:${stats.total ? Math.round((stats.progress / stats.total) * 100) : 0}%;background:${color}cc"></span>
          <span class="stack-resolved" style="width:${stats.total ? Math.round((stats.resolved / stats.total) * 100) : 0}%;background:${color}66"></span>
        </div>

        <div class="category-metrics">
          <div><span>Open</span><strong>${stats.open}</strong></div>
          <div><span>In progress</span><strong>${stats.progress}</strong></div>
          <div><span>Resolved</span><strong>${stats.resolved}</strong></div>
        </div>

        <div class="category-foot">
          <span>Last activity</span>
          <strong>${lastActivity}</strong>
        </div>
      </article>
    `;
  });

  if (categories.length > 4) {
    const [busiestName, busiestStats] = busiest;
    const moreCard = document.createElement("article");
    moreCard.className = "category-card category-card-spotlight category-card-more";
    moreCard.innerHTML = `
      <div class="category-card-head">
        <div>
          <div class="category-name-row">
            <span class="category-dot" style="background:${getCategoryColor(busiestName)}"></span>
            <span class="category-name">Busiest category</span>
          </div>
          <p class="category-subline">${busiestName} is handling the highest volume right now</p>
        </div>
        <div class="category-count-badge">${Math.round((busiestStats.total / total) * 100)}%</div>
      </div>
      <div class="category-insight-grid">
        <div><span>Total tickets</span><strong>${busiestStats.total}</strong></div>
        <div><span>Open backlog</span><strong>${busiestStats.open}</strong></div>
        <div><span>Resolved</span><strong>${busiestStats.resolved}</strong></div>
      </div>
    `;
    container.appendChild(moreCard);
  }
}

// FEATURE #8: AVERAGE RESOLUTION TIME
function updateAvgResolutionTime() {
  const el = document.getElementById("avgResolutionTime");
  if (!el) return;

  const resolvedTickets = allTickets.filter(t => t.status === "Resolved");

  if (resolvedTickets.length === 0) {
    el.innerText = "—";
    const kpiEmpty = document.getElementById("kpiAvgResponse");
    if (kpiEmpty) kpiEmpty.innerText = "—";
    return;
  }

  let totalDays = 0;
  resolvedTickets.forEach(ticket => {
    const created = new Date(ticket.createdAt);
    const updated = new Date(ticket.updatedAt);
    const days = Math.floor((updated - created) / (1000 * 60 * 60 * 24));
    totalDays += days;
  });

  const avgDays = (totalDays / resolvedTickets.length).toFixed(1);
  el.innerText = `${avgDays}d`;
  const kpi = document.getElementById("kpiAvgResponse");
  if (kpi) kpi.innerText = `${avgDays}d`;
}

// FEATURE #10: DARK MODE TOGGLE
function toggleDarkMode() {
  const pageBody = document.getElementById("pageBody");
  pageBody.classList.toggle("dark-mode");
  
  // Save preference
  localStorage.setItem("darkMode", pageBody.classList.contains("dark-mode"));
}

// Initialize dark mode from saved preference
window.addEventListener('load', function() {
  const darkMode = localStorage.getItem("darkMode") === "true";
  if (darkMode) {
    document.getElementById("pageBody").classList.add("dark-mode");
  }
});

// ========== MEDIUM FEATURES ==========

// FEATURE #17: REAL-TIME AUTO-REFRESH
function startAutoRefresh() {
  if (autoRefreshInterval) clearInterval(autoRefreshInterval);
  autoRefreshInterval = setInterval(() => {
    loadTickets();
    autoEscalateTickets(); // #15 Auto-escalation
    showRefreshNotification();
  }, AUTO_REFRESH_INTERVAL);
}

function stopAutoRefresh() {
  if (autoRefreshInterval) clearInterval(autoRefreshInterval);
  autoRefreshInterval = null;
}

function showRefreshNotification() {
  const notification = document.createElement("div");
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    background: #4caf50;
    color: white;
    padding: 12px 20px;
    border-radius: 6px;
    font-size: 12px;
    z-index: 9999;
    animation: slideIn 0.3s ease-out;
  `;
  notification.innerText = "✓ Dashboard updated";
  document.body.appendChild(notification);
  setTimeout(() => notification.remove(), 2000);
}

// FEATURE #22: ADVANCED DATE RANGE FILTER
function applyDateRangeFilter(startDate, endDate) {
  const filtered = allTickets.filter(ticket => {
    if (!startDate && !endDate) return true;
    const ticketDate = new Date(ticket.createdAt);
    if (startDate && ticketDate < new Date(startDate)) return false;
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      if (ticketDate > end) return false;
    }
    return true;
  });
  renderTable(filtered);
}

// FEATURE #16: SLA TRACKING
function checkSLA(ticket) {
  const createdDate = new Date(ticket.createdAt);
  const currentDate = new Date();
  const hoursElapsed = (currentDate - createdDate) / (1000 * 60 * 60);
  const SLA_HOURS = 24;
  
  if (ticket.status === "Resolved") {
    const resolvedDate = new Date(ticket.updatedAt);
    const hoursToResolve = (resolvedDate - createdDate) / (1000 * 60 * 60);
    return hoursToResolve <= SLA_HOURS ? "Met" : "Missed";
  }
  return hoursElapsed <= SLA_HOURS ? "On Track" : "At Risk";
}

// FEATURE #14: ADMIN NOTES VISIBILITY (for employee portal)
function hideAdminNotesFromEmployees() {
  // This is implemented on employee.html - admin notes won't display there
  return true;
}

// FEATURE #11: TICKET ASSIGNMENT
function assignTicketToAdmin(ticketId, adminName) {
  const ticket = allTickets.find(t => t._id === ticketId);
  if (ticket) {
    ticket.assignedTo = adminName;
    updateTicketAssignment(ticketId, adminName);
  }
}

async function updateTicketAssignment(ticketId, adminName) {
  try {
    const response = await fetch(`${API}/${ticketId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assignedTo: adminName })
    });
    if (response.ok) {
      loadTickets();
      alert("Ticket assigned successfully!");
    }
  } catch (error) {
    console.error("Error assigning ticket:", error);
  }
}

// FEATURE #18: BULK STATUS UPDATE
function getBulkSelectedTickets() {
  const checkboxes = document.querySelectorAll(".ticket-checkbox:checked");
  return Array.from(checkboxes).map(cb => cb.dataset.ticketId);
}

async function bulkUpdateStatus(newStatus) {
  const ticketIds = getBulkSelectedTickets();
  if (ticketIds.length === 0) {
    alert("Please select at least one ticket");
    return;
  }

  if (!confirm(`Update ${ticketIds.length} tickets to ${newStatus}?`)) return;

  for (const ticketId of ticketIds) {
    try {
      await fetch(`${API}/${ticketId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus })
      });
    } catch (error) {
      console.error("Error updating ticket:", error);
    }
  }
  
  loadTickets();
  alert(`${ticketIds.length} tickets updated!`);
}

// FEATURE #18: SELECT ALL TICKETS
function toggleSelectAll(checkbox) {
  const allCheckboxes = document.querySelectorAll(".ticket-checkbox");
  allCheckboxes.forEach(cb => cb.checked = checkbox.checked);
}

function executeBulkAction() {
  const select = document.getElementById("bulkStatusSelect");
  const action = select.value;
  if (!action) {
    alert("Please select an action");
    return;
  }
  bulkUpdateStatus(action);
  select.value = "";
}

// FEATURE #23: DUPLICATE TICKET DETECTION
function checkDuplicateTickets(title, description) {
  const similarities = allTickets.filter(ticket => {
    const titleSimilarity = calculateSimilarity(title.toLowerCase(), ticket.title.toLowerCase());
    const descSimilarity = calculateSimilarity(description.toLowerCase(), ticket.description.toLowerCase());
    return titleSimilarity > 0.7 || descSimilarity > 0.6;
  });
  return similarities;
}

function calculateSimilarity(str1, str2) {
  const longer = str1.length > str2.length ? str1 : str2;
  const shorter = str1.length > str2.length ? str2 : str1;
  if (longer.length === 0) return 1;
  
  const editDistance = getEditDistance(longer, shorter);
  return (longer.length - editDistance) / longer.length;
}

function getEditDistance(s1, s2) {
  const costs = [];
  for (let i = 0; i <= s1.length; i++) {
    let lastValue = i;
    for (let j = 0; j <= s2.length; j++) {
      if (i === 0) {
        costs[j] = j;
      } else if (j > 0) {
        let newValue = costs[j - 1];
        if (s1.charAt(i - 1) !== s2.charAt(j - 1)) {
          newValue = Math.min(Math.min(newValue, lastValue), costs[j]) + 1;
        }
        costs[j - 1] = lastValue;
        lastValue = newValue;
      }
    }
    if (i > 0) costs[s2.length] = lastValue;
  }
  return costs[s2.length];
}

// FEATURE #24: TICKET TAGS
function addTagToTicket(ticketId, tag) {
  const ticket = allTickets.find(t => t._id === ticketId);
  if (ticket) {
    if (!ticket.tags) ticket.tags = [];
    if (!ticket.tags.includes(tag)) {
      ticket.tags.push(tag);
      updateTicketTags(ticketId, ticket.tags);
    }
  }
}

async function updateTicketTags(ticketId, tags) {
  try {
    await fetch(`${API}/${ticketId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tags })
    });
    loadTickets();
  } catch (error) {
    console.error("Error updating tags:", error);
  }
}

// FEATURE #21: ACTIVITY LOG
function getTicketActivityLog(ticket) {
  // This would be populated from backend
  const log = [
    `Created on ${new Date(ticket.createdAt).toLocaleString()}`,
    `Status: ${ticket.status}`,
    `Priority: ${ticket.priority}`
  ];
  if (ticket.updatedAt) {
    log.push(`Last updated: ${new Date(ticket.updatedAt).toLocaleString()}`);
  }
  return log;
}

// FEATURE #19: COMMENT EDIT/DELETE
async function editComment(ticketId, commentIndex, newText) {
  try {
    const ticket = allTickets.find(t => t._id === ticketId);
    if (ticket && ticket.comments && ticket.comments[commentIndex]) {
      ticket.comments[commentIndex].text = newText;
      await fetch(`${API}/${ticketId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ comments: ticket.comments })
      });
      loadTickets();
    }
  } catch (error) {
    console.error("Error editing comment:", error);
  }
}

async function deleteComment(ticketId, commentIndex) {
  if (!confirm("Delete this comment?")) return;
  try {
    const ticket = allTickets.find(t => t._id === ticketId);
    if (ticket && ticket.comments) {
      ticket.comments.splice(commentIndex, 1);
      await fetch(`${API}/${ticketId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ comments: ticket.comments })
      });
      loadTickets();
    }
  } catch (error) {
    console.error("Error deleting comment:", error);
  }
}

// ===== FEATURE #13: CATEGORIES MANAGEMENT =====

// UPDATE CATEGORY DROPDOWN (removed - no backend API)

// OPEN CATEGORIES MODAL (removed - no backend API)

// CLOSE CATEGORIES MODAL (removed - no backend API)

// RENDER CATEGORIES LIST (removed - no backend API)

// ADD NEW CATEGORY (removed - no backend API)

// DELETE CATEGORY (removed - no backend API)

// ===== FEATURE #15: AUTO-ESCALATION =====

// CHECK FOR TICKETS TO ESCALATE
async function autoEscalateTickets() {
  const hoursThreshold = 24; // Escalate if open for 24 hours
  const now = new Date();

  for (let ticket of allTickets) {
    // Only escalate Open tickets
    if (ticket.status !== "Open") continue;

    const createdDate = new Date(ticket.createdAt);
    const hoursPassed = (now - createdDate) / (1000 * 60 * 60);

    // If ticket is open for more than threshold hours and not already Critical
    if (hoursPassed > hoursThreshold && ticket.priority !== "Critical") {
      try {
        await fetch(`${API}/${ticket._id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ priority: "Critical" })
        });
        console.log(`Auto-escalated ticket ${ticket.ticketId} to Critical`);
      } catch (error) {
        console.error("Error escalating ticket:", error);
      }
    }
  }
}

