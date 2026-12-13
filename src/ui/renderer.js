const loginView = document.getElementById("loginView");
const employeeView = document.getElementById("employeeView");
const adminView = document.getElementById("adminView");

const loginForm = document.getElementById("loginForm");
const emailInput = document.getElementById("emailInput");
const passwordInput = document.getElementById("passwordInput");
const loginError = document.getElementById("loginError");
const loginBtn = document.getElementById("loginBtn");

const empLogoutBtn = document.getElementById("empLogoutBtn");
const adminLogoutBtn = document.getElementById("adminLogoutBtn");
const adminRefreshBtn = document.getElementById("adminRefreshBtn");
const applyFilterBtn = document.getElementById("applyFilterBtn");
const deviceFilterInput = document.getElementById("deviceFilterInput");

let currentState = null;
let tickerId = null;

function formatDuration(totalSeconds) {
  const hrs = String(Math.floor(totalSeconds / 3600)).padStart(2, "0");
  const mins = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0");
  const secs = String(totalSeconds % 60).padStart(2, "0");
  return `${hrs}:${mins}:${secs}`;
}

function formatMinutesSummary(totalSeconds) {
  const mins = Math.round(totalSeconds / 60);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
}

function updateShiftTimer() {
  if (!currentState || !currentState.authenticated) return;

  const startMs = new Date(currentState.shiftStartedAt).getTime();
  const elapsedSec = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
  const targetSec = (currentState.dailyTargetMinutes || 480) * 60;

  document.getElementById("shiftElapsed").textContent =
    formatDuration(elapsedSec);

  const pct = Math.min(100, Math.round((elapsedSec / targetSec) * 100));
  document.getElementById("shiftProgressBar").style.width = `${pct}%`;

  const remainingSec = Math.max(0, targetSec - elapsedSec);
  const remH = Math.floor(remainingSec / 3600);
  const remM = Math.floor((remainingSec % 3600) / 60);

  document.getElementById("remainingText").textContent =
    remainingSec === 0
      ? "Standard daily shift completed"
      : `${remH}h ${String(remM).padStart(2, "0")}m remaining in standard shift`;
}

const windowHoursSelect = document.getElementById("windowHoursSelect");
const userSummaryList = document.getElementById("userSummaryList");

function formatReadableTime(totalSeconds) {
  const sec = Math.max(0, Math.round(totalSeconds || 0));
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const remSec = sec % 60;
  if (hrs > 0) return `${hrs}h ${String(mins).padStart(2, "0")}m`;
  if (mins > 0) return `${mins}m ${String(remSec).padStart(2, "0")}s`;
  return `${remSec}s`;
}

async function loadAdminSummary() {
  const statusEl = document.getElementById("adminStatusMsg");
  const deviceId = deviceFilterInput.value.trim();
  const hours = Number(windowHoursSelect.value) || 24;

  statusEl.textContent = "Calculating user usage summary...";

  const res = await window.workspaceApi.getAdminSummary({
    deviceId: deviceId || undefined,
    hours,
  });

  if (!res.ok) {
    statusEl.textContent = res.message || "Could not load usage summary.";
    return;
  }

  const users = res.users || [];
  let totalActiveSec = 0;
  let totalIdleSec = 0;

  for (const u of users) {
    totalActiveSec += u.activeDurationSec || 0;
    totalIdleSec += u.idleDurationSec || 0;
  }

  document.getElementById("kpiUsers").textContent = String(users.length);
  document.getElementById("kpiActiveTime").textContent =
    formatReadableTime(totalActiveSec);
  document.getElementById("kpiIdleTime").textContent =
    formatReadableTime(totalIdleSec);
  statusEl.textContent = `Summary across ${users.length} user(s) in the last ${hours}h`;

  if (users.length === 0) {
    userSummaryList.innerHTML =
      '<div class="empty-cell">No usage records found for this filter.</div>';
    return;
  }

  userSummaryList.innerHTML = users
    .map((u) => {
      const devicesText = u.devices?.length ? u.devices.join(", ") : "—";
      const appRows = (u.apps || [])
        .map((app) => {
          const appLabel = app.domain
            ? `${app.appName} — ${app.domain}`
            : app.appName;
          return `
            <tr>
              <td>${escapeHtml(appLabel)}</td>
              <td>${escapeHtml(app.source)}</td>
              <td class="num">${formatReadableTime(app.activeSec)}</td>
              <td class="num">${formatReadableTime(app.idleSec)}</td>
              <td class="num"><strong>${formatReadableTime(app.durationSec)}</strong></td>
            </tr>
          `;
        })
        .join("");

      return `
        <article class="user-card">
          <div class="user-card-header">
            <div>
              <div class="user-name-row">
                <span class="user-title">${escapeHtml(u.userName)}</span>
                <span class="user-email">${escapeHtml(u.email)}</span>
                <span class="role-tag">${escapeHtml(u.role)}</span>
              </div>
              <div class="user-devices">Devices: <span class="mono">${escapeHtml(devicesText)}</span></div>
            </div>
            <div class="user-totals">
              <div>
                <div class="mini-stat-label">Active</div>
                <div class="mini-stat-val">${formatReadableTime(u.activeDurationSec)}</div>
              </div>
              <div>
                <div class="mini-stat-label">Idle</div>
                <div class="mini-stat-val">${formatReadableTime(u.idleDurationSec)}</div>
              </div>
              <div>
                <div class="mini-stat-label">Total</div>
                <div class="mini-stat-val">${formatReadableTime(u.totalDurationSec)}</div>
              </div>
            </div>
          </div>

          <table class="app-table">
            <thead>
              <tr>
                <th>Application / Site</th>
                <th>Source</th>
                <th class="num">Active</th>
                <th class="num">Idle</th>
                <th class="num">Total Time</th>
              </tr>
            </thead>
            <tbody>
              ${
                appRows ||
                '<tr><td colspan="5" class="empty-cell">No app breakdown available.</td></tr>'
              }
            </tbody>
          </table>
        </article>
      `;
    })
    .join("");
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderState(state) {
  currentState = state;

  document.getElementById("loginCompanyName").textContent = state.companyName;
  document.getElementById("loginDeviceName").textContent = state.deviceName;

  if (tickerId) {
    clearInterval(tickerId);
    tickerId = null;
  }

  if (!state.authenticated) {
    employeeView.classList.add("hidden");
    adminView.classList.add("hidden");
    loginView.classList.remove("hidden");
    emailInput.focus();
    return;
  }

  loginView.classList.add("hidden");

  const isAdminView = state.role === "admin" || state.role === "manager";

  if (isAdminView) {
    employeeView.classList.add("hidden");
    adminView.classList.remove("hidden");

    document.getElementById("adminCompanyName").textContent = state.companyName;
    document.getElementById("adminUserMeta").textContent =
      `${state.email} • ${state.role}`;
    void loadAdminSummary();
  } else {
    adminView.classList.add("hidden");
    employeeView.classList.remove("hidden");

    document.getElementById("empCompanyName").textContent = state.companyName;
    document.getElementById("empUserMeta").textContent =
      `${state.email} • ${state.deviceName}`;
    document.getElementById("detailCompany").textContent = state.companyName;
    document.getElementById("detailEmail").textContent = state.email;
    document.getElementById("detailRole").textContent = state.role || "user";
    document.getElementById("detailDevice").textContent = state.deviceName;

    const startTimeFormatted = new Date(
      state.shiftStartedAt,
    ).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    document.getElementById("shiftStartTime").textContent = startTimeFormatted;

    const targetH = Math.floor((state.dailyTargetMinutes || 480) / 60);
    const targetM = (state.dailyTargetMinutes || 480) % 60;
    document.getElementById("dailyTarget").textContent =
      `${String(targetH).padStart(2, "0")}h ${String(targetM).padStart(2, "0")}m`;

    updateShiftTimer();
    tickerId = setInterval(updateShiftTimer, 1000);
  }
}

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginError.textContent = "";

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    loginError.textContent = "Enter both your email and password.";
    return;
  }

  loginBtn.disabled = true;
  loginBtn.textContent = "Signing in...";

  try {
    const res = await window.workspaceApi.login({ email, password });
    if (!res.ok) {
      loginError.textContent = res.message || "Sign in failed.";
      return;
    }
    passwordInput.value = "";
    renderState(res.state);
  } finally {
    loginBtn.disabled = false;
    loginBtn.textContent = "Sign In";
  }
});

async function handleLogout() {
  const nextState = await window.workspaceApi.logout();
  renderState(nextState);
}

empLogoutBtn.addEventListener("click", handleLogout);
adminLogoutBtn.addEventListener("click", handleLogout);
adminRefreshBtn.addEventListener("click", () => void loadAdminSummary());
applyFilterBtn.addEventListener("click", () => void loadAdminSummary());

window.workspaceApi.getInitialState().then(renderState);
