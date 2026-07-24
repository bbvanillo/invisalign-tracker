const STORAGE_KEY = "aligner-tracker-v1";

const state = loadState();

const els = {
  toggleBtn: document.getElementById("toggle-btn"),
  toggleIcon: document.getElementById("toggle-icon"),
  toggleLabel: document.getElementById("toggle-label"),
  toggleTimer: document.getElementById("toggle-timer"),
  wornToday: document.getElementById("worn-today"),
  removedToday: document.getElementById("removed-today"),
  statusValue: document.getElementById("status-value"),
  progressFill: document.getElementById("progress-fill"),
  historyList: document.getElementById("history-list"),
  todayDate: document.getElementById("today-date"),
  resetBtn: document.getElementById("reset-btn"),
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return { removedSince: null, days: {} };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function dateKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function startOfNextDay(d) {
  const n = new Date(d);
  n.setHours(24, 0, 0, 0);
  return n;
}

// Adds removed-duration between two timestamps to state.days, splitting at midnight.
function addRemovedInterval(startMs, endMs) {
  let cursor = new Date(startMs);
  const end = new Date(endMs);
  while (cursor < end) {
    const dayEnd = startOfNextDay(cursor);
    const segEnd = dayEnd < end ? dayEnd : end;
    const key = dateKey(cursor);
    const ms = segEnd - cursor;
    state.days[key] = (state.days[key] || 0) + ms;
    cursor = segEnd;
  }
}

function formatHM(ms) {
  const totalMin = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h} h ${String(m).padStart(2, "0")} min`;
}

function formatHMS(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function removedTodayMs(now) {
  const key = dateKey(now);
  let ms = state.days[key] || 0;
  if (state.removedSince) {
    const sinceDate = new Date(state.removedSince);
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const segStart = sinceDate > todayStart ? sinceDate : todayStart;
    ms += Math.max(0, now - segStart);
  }
  return ms;
}

function wornLevel(hours) {
  if (hours >= 20) return "good";
  if (hours >= 18) return "warn";
  return "bad";
}

function render() {
  const now = new Date();

  els.todayDate.textContent = now.toLocaleDateString("de-DE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const removedMs = removedTodayMs(now);
  const wornMs = Math.max(0, 24 * 3600 * 1000 - removedMs);
  const wornHours = wornMs / 3600000;

  els.wornToday.textContent = formatHM(wornMs);
  els.removedToday.textContent = formatHM(removedMs);

  const pct = Math.min(100, (wornMs / (24 * 3600 * 1000)) * 100);
  els.progressFill.style.width = pct + "%";
  els.progressFill.style.background =
    wornLevel(wornHours) === "good"
      ? "var(--good)"
      : wornLevel(wornHours) === "warn"
      ? "var(--warn)"
      : "var(--bad)";

  if (state.removedSince) {
    els.toggleBtn.classList.add("removed");
    els.toggleIcon.textContent = "\u23F1\uFE0F";
    els.toggleLabel.textContent = "Aligner wieder eingesetzt";
    els.toggleTimer.textContent =
      "Drau\u00DFen seit " + formatHMS(now - state.removedSince);
    els.statusValue.textContent = "Aligner sind drau\u00DFen";
  } else {
    els.toggleBtn.classList.remove("removed");
    els.toggleIcon.textContent = "\u{1F9B7}";
    els.toggleLabel.textContent = "Aligner ausgezogen";
    els.toggleTimer.textContent = "";
    els.statusValue.textContent = "Aligner werden getragen";
  }

  renderHistory(now);
}

function renderHistory(now) {
  const todayKey = dateKey(now);
  const keys = Object.keys(state.days)
    .filter((k) => k !== todayKey)
    .sort((a, b) => (a < b ? 1 : -1))
    .slice(0, 14);

  if (keys.length === 0) {
    els.historyList.innerHTML = '<div class="history-empty">Noch keine vergangenen Tage erfasst.</div>';
    return;
  }

  els.historyList.innerHTML = keys
    .map((key) => {
      const removedMs = state.days[key];
      const wornHours = Math.max(0, 24 - removedMs / 3600000);
      const level = wornLevel(wornHours);
      const d = new Date(key + "T00:00:00");
      const label = d.toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "short" });
      return `<div class="history-item">
        <span class="hi-date">${label}</span>
        <span class="hi-hours ${level}">${wornHours.toFixed(1)} h</span>
      </div>`;
    })
    .join("");
}

els.toggleBtn.addEventListener("click", () => {
  const now = Date.now();
  if (state.removedSince) {
    addRemovedInterval(state.removedSince, now);
    state.removedSince = null;
  } else {
    state.removedSince = now;
  }
  saveState();
  render();
});

els.resetBtn.addEventListener("click", () => {
  if (confirm("Wirklich alle gespeicherten Daten l\u00F6schen?")) {
    localStorage.removeItem(STORAGE_KEY);
    state.removedSince = null;
    state.days = {};
    render();
  }
});

setInterval(render, 1000);
render();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}
