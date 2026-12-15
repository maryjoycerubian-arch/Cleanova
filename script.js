/* =========================================================
   CLEANOVA — DORMITORY CLEANING MANAGEMENT SYSTEM
   Persistent LocalStorage Architecture & Multi-Tab Sync
   ========================================================= */

const STORAGE_KEYS = {
  USERS: "cleanova_users_v1",
  GROUPS: "cleanova_groups_v1",
  SESSION: "cleanova_session_user_id_v1",
  THEME: "cleanova_theme_v1"
};

let currentSection = "overview";
let currentStatusFilter = "all";
let currentPerfPeriod = "weekly";
let pendingPhotoDataUrl = "";
let pendingCompletionPhotoDataUrl = "";

/* =========================================================
   STORAGE & STATE HELPERS
   ========================================================= */
function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function getUsers() {
  return readJSON(STORAGE_KEYS.USERS, []);
}

function saveUsers(users) {
  writeJSON(STORAGE_KEYS.USERS, users);
}

function getGroups() {
  return readJSON(STORAGE_KEYS.GROUPS, []);
}

function saveGroups(groups) {
  writeJSON(STORAGE_KEYS.GROUPS, groups);
}

function getCurrentUser() {
  const userId = localStorage.getItem(STORAGE_KEYS.SESSION);
  if (!userId) return null;
  return getUsers().find((u) => u.id === userId) || null;
}

function setCurrentUserSession(userId) {
  if (userId) {
    localStorage.setItem(STORAGE_KEYS.SESSION, userId);
  } else {
    localStorage.removeItem(STORAGE_KEYS.SESSION);
  }
}

function getUserGroup(user) {
  if (!user || !user.groupId) return null;
  return getGroups().find((g) => g.id === user.groupId) || null;
}

function updateGroup(updatedGroup) {
  const groups = getGroups();
  const idx = groups.findIndex((g) => g.id === updatedGroup.id);
  if (idx !== -1) {
    groups[idx] = updatedGroup;
    saveGroups(groups);
  }
}

function generateId(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .substring(2, 6)
    .toUpperCase()}`;
}

function generateUniqueJoinCode(existingGroups) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  let exists = true;
  while (exists) {
    let suffix = "";
    for (let i = 0; i < 4; i++) {
      suffix += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
    }
    code = `CLNV-${suffix}`;
    exists = existingGroups.some((g) => g.joinCode === code);
  }
  return code;
}

function escapeHTML(value) {
  const div = document.createElement("div");
  div.textContent = value == null ? "" : String(value);
  return div.innerHTML;
}

function getTodayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatReadableDate(isoDate) {
  if (!isoDate) return "—";
  const [y, m, d] = isoDate.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

function showToast(message) {
  const container = document.getElementById("toastContainer");
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 3000);
}

function copyTextToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => {
      showToast(`Copied joining code: ${text}`);
    });
  } else {
    const temp = document.createElement("textarea");
    temp.value = text;
    document.body.appendChild(temp);
    temp.select();
    document.execCommand("copy");
    document.body.removeChild(temp);
    showToast(`Copied joining code: ${text}`);
  }
}

/* =========================================================
   THEME MANAGEMENT (LIGHT & DARK MODE)
   ========================================================= */
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem(STORAGE_KEYS.THEME, theme);

  document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
    const sun = btn.querySelector(".theme-icon-sun");
    const moon = btn.querySelector(".theme-icon-moon");
    const label = btn.querySelector(".theme-toggle-text");
    if (sun && moon) {
      sun.classList.toggle("hidden", theme !== "dark");
      moon.classList.toggle("hidden", theme === "dark");
    }
    if (label) {
      label.textContent = theme === "dark" ? "Light Mode" : "Dark Mode";
    }
  });
}

document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
  });
});

applyTheme(localStorage.getItem(STORAGE_KEYS.THEME) || "light");

/* =========================================================
   MODAL & NAVIGATION CONTROLS
   ========================================================= */
function openModal(modalId) {
  document.getElementById(modalId)?.classList.remove("hidden");
}

function closeModal(modalId) {
  document.getElementById(modalId)?.classList.add("hidden");
}

document.querySelectorAll("[data-close-modal]").forEach((btn) => {
  btn.addEventListener("click", () => {
    closeModal(btn.dataset.closeModal);
  });
});

document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) {
      backdrop.classList.add("hidden");
    }
  });
});

const SECTION_META = {
  overview: {
    title: "Overview",
    subtitle: "Dormitory cleaning summary, joining code, and active alerts"
  },
  members: {
    title: "Dormitory Members",
    subtitle: "Owners and tenants sharing this dormitory workspace"
  },
  rooms: {
    title: "Rooms",
    subtitle: "Manage dormitory rooms, tenant assignments, and room cleaning histories"
  },
  schedule: {
    title: "Cleaning Schedule",
    subtitle: "Automatic fair rotation generator and drag-and-drop duty scheduler"
  },
  status: {
    title: "Cleaning Status",
    subtitle: "Real-time Pending, Completed, and Reported task board"
  },
  reports: {
    title: "Reports",
    subtitle: "Submit and review cleaning issues with photo evidence"
  },
  performance: {
    title: "Performance Report",
    subtitle: "Weekly and monthly cleaning completion analytics"
  },
  settings: {
    title: "Settings",
    subtitle: "Account profile, theme preferences, and group administration"
  }
};

function switchSection(sectionKey) {
  currentSection = sectionKey;

  document.querySelectorAll(".nav-item").forEach((item) => {
    item.classList.toggle("active", item.dataset.section === sectionKey);
  });

  document.querySelectorAll(".page-section").forEach((sec) => {
    sec.classList.toggle("hidden", sec.id !== `section-${sectionKey}`);
  });

  const meta = SECTION_META[sectionKey] || SECTION_META.overview;
  document.getElementById("pageTitle").textContent = meta.title;
  document.getElementById("pageSubtitle").textContent = meta.subtitle;

  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("sidebarBackdrop").classList.add("hidden");
}

document.querySelectorAll(".nav-item").forEach((btn) => {
  btn.addEventListener("click", () => switchSection(btn.dataset.section));
});

document.querySelectorAll("[data-nav-jump]").forEach((btn) => {
  btn.addEventListener("click", () => switchSection(btn.dataset.navJump));
});

document.getElementById("openSidebarBtn").addEventListener("click", () => {
  document.getElementById("sidebar").classList.add("open");
  document.getElementById("sidebarBackdrop").classList.remove("hidden");
});

document.getElementById("closeSidebarBtn").addEventListener("click", () => {
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("sidebarBackdrop").classList.add("hidden");
});

document.getElementById("sidebarBackdrop").addEventListener("click", () => {
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("sidebarBackdrop").classList.add("hidden");
});

/* =========================================================
   AUTHENTICATION (SIGN UP, LOG IN, LOG OUT)
   ========================================================= */
const tabLogin = document.getElementById("tabLogin");
const tabSignup = document.getElementById("tabSignup");
const loginForm = document.getElementById("loginForm");
const signupForm = document.getElementById("signupForm");
const loginAlert = document.getElementById("loginAlert");
const signupAlert = document.getElementById("signupAlert");

tabLogin.addEventListener("click", () => {
  loginAlert.classList.add("hidden");
  tabLogin.classList.add("active");
  tabSignup.classList.remove("active");
  loginForm.classList.remove("hidden");
  signupForm.classList.add("hidden");
});

tabSignup.addEventListener("click", () => {
  signupAlert.classList.add("hidden");
  tabSignup.classList.add("active");
  tabLogin.classList.remove("active");
  signupForm.classList.remove("hidden");
  loginForm.classList.add("hidden");
});

document.querySelectorAll(".toggle-password").forEach((btn) => {
  btn.addEventListener("click", () => {
    const input = document.getElementById(btn.dataset.target);
    if (input.type === "password") {
      input.type = "text";
      btn.textContent = "Hide";
    } else {
      input.type = "password";
      btn.textContent = "Show";
    }
  });
});

signupForm.addEventListener("submit", (e) => {
  e.preventDefault();
  signupAlert.classList.add("hidden");

  const role = document.querySelector('input[name="signupRole"]:checked').value;
  const fullName = document.getElementById("signupFullName").value.trim();
  const username = document.getElementById("signupUsername").value.trim();
  const password = document.getElementById("signupPassword").value;

  if (!fullName || !username || !password) {
    signupAlert.textContent = "Please complete all fields to create your account.";
    signupAlert.classList.remove("hidden");
    return;
  }

  if (password.length < 4) {
    signupAlert.textContent = "Password must be at least 4 characters.";
    signupAlert.classList.remove("hidden");
    return;
  }

  const users = getUsers();
  if (users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
    signupAlert.textContent = "Username is already taken. Choose a different username.";
    signupAlert.classList.remove("hidden");
    return;
  }

  const newUser = {
    id: generateId("USR"),
    role,
    fullName,
    username,
    password,
    groupId: null,
    createdAt: new Date().toISOString()
  };

  users.push(newUser);
  saveUsers(users);
  setCurrentUserSession(newUser.id);
  signupForm.reset();
  showToast(`Account created! Welcome to Cleanova, ${newUser.fullName}.`);
  renderApp();
});

loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  loginAlert.classList.add("hidden");

  const username = document.getElementById("loginUsername").value.trim();
  const password = document.getElementById("loginPassword").value;

  if (!username || !password) {
    loginAlert.textContent = "Please enter your username and password.";
    loginAlert.classList.remove("hidden");
    return;
  }

  const user = getUsers().find(
    (u) =>
      u.username.toLowerCase() === username.toLowerCase() &&
      u.password === password
  );

  if (!user) {
    loginAlert.textContent = "Invalid username or password.";
    loginAlert.classList.remove("hidden");
    return;
  }

  setCurrentUserSession(user.id);
  loginForm.reset();
  showToast(`Welcome back, ${user.fullName}!`);
  renderApp();
});

document.getElementById("logoutBtn").addEventListener("click", () => {
  setCurrentUserSession(null);
  renderApp();
});

/* =========================================================
   DORMITORY GROUP CREATION & JOINING
   ========================================================= */
document.getElementById("openCreateGroupBtn").addEventListener("click", () => {
  openModal("createGroupModal");
});
document.getElementById("heroCreateGroupBtn").addEventListener("click", () => {
  openModal("createGroupModal");
});

document.getElementById("openJoinGroupBtn").addEventListener("click", () => {
  document.getElementById("joinGroupAlert").classList.add("hidden");
  openModal("joinGroupModal");
});
document.getElementById("heroJoinGroupBtn").addEventListener("click", () => {
  document.getElementById("joinGroupAlert").classList.add("hidden");
  openModal("joinGroupModal");
});

document.getElementById("createGroupForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const user = getCurrentUser();
  if (!user || user.role !== "owner") return;

  const dormName = document.getElementById("newDormName").value.trim();
  const address = document.getElementById("newDormAddress").value.trim();
  const notes = document.getElementById("newDormNotes").value.trim();

  if (!dormName) return;

  const groups = getGroups();
  const newGroup = {
    id: generateId("GRP"),
    name: dormName,
    address,
    notes,
    ownerId: user.id,
    joinCode: generateUniqueJoinCode(groups),
    createdAt: new Date().toISOString(),
    memberIds: [user.id],
    rooms: [],
    tasks: [],
    reports: []
  };

  groups.push(newGroup);
  saveGroups(groups);

  const users = getUsers();
  const uIdx = users.findIndex((u) => u.id === user.id);
  users[uIdx].groupId = newGroup.id;
  saveUsers(users);

  document.getElementById("createGroupForm").reset();
  closeModal("createGroupModal");
  showToast(`Dormitory "${newGroup.name}" created! Code: ${newGroup.joinCode}`);
  renderApp();
});

document.getElementById("joinGroupForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const user = getCurrentUser();
  if (!user || user.role !== "tenant") return;

  const alertBox = document.getElementById("joinGroupAlert");
  alertBox.classList.add("hidden");

  const code = document.getElementById("joinCodeInput").value.trim().toUpperCase();
  const groups = getGroups();
  const targetGroup = groups.find((g) => g.joinCode === code);

  if (!targetGroup) {
    alertBox.textContent = "Invalid joining code. Please check with your dormitory owner.";
    alertBox.classList.remove("hidden");
    return;
  }

  if (!targetGroup.memberIds.includes(user.id)) {
    targetGroup.memberIds.push(user.id);
    saveGroups(groups);
  }

  const users = getUsers();
  const uIdx = users.findIndex((u) => u.id === user.id);
  users[uIdx].groupId = targetGroup.id;
  saveUsers(users);

  document.getElementById("joinGroupForm").reset();
  closeModal("joinGroupModal");
  showToast(`Joined "${targetGroup.name}" successfully!`);
  renderApp();
});

document.getElementById("copyJoinCodeBtn").addEventListener("click", () => {
  const group = getUserGroup(getCurrentUser());
  if (group) copyTextToClipboard(group.joinCode);
});

document.querySelectorAll(".copy-code-trigger").forEach((btn) => {
  btn.addEventListener("click", () => {
    const group = getUserGroup(getCurrentUser());
    if (group) copyTextToClipboard(group.joinCode);
  });
});

document.getElementById("deleteDormGroupBtn").addEventListener("click", () => {
  const user = getCurrentUser();
  const group = getUserGroup(user);
  if (!user || !group || group.ownerId !== user.id) return;

  if (!confirm(`Delete "${group.name}" permanently? All rooms, schedules, and reports will be erased.`)) {
    return;
  }

  const remainingGroups = getGroups().filter((g) => g.id !== group.id);
  saveGroups(remainingGroups);

  const users = getUsers().map((u) =>
    u.groupId === group.id ? { ...u, groupId: null } : u
  );
  saveUsers(users);

  showToast("Dormitory group deleted.");
  renderApp();
});

document.getElementById("leaveDormGroupBtn").addEventListener("click", () => {
  const user = getCurrentUser();
  const group = getUserGroup(user);
  if (!user || !group || user.role !== "tenant") return;

  if (!confirm(`Leave "${group.name}"?`)) return;

  group.memberIds = group.memberIds.filter((id) => id !== user.id);
  group.rooms.forEach((room) => {
    room.tenantIds = room.tenantIds.filter((id) => id !== user.id);
  });
  updateGroup(group);

  const users = getUsers().map((u) =>
    u.id === user.id ? { ...u, groupId: null } : u
  );
  saveUsers(users);

  showToast("You left the dormitory group.");
  renderApp();
});

/* =========================================================
   ROOM MANAGEMENT & CLICKABLE ROOM DETAILS
   ========================================================= */
function getGroupMembers(group) {
  const allUsers = getUsers();
  return group.memberIds
    .map((id) => allUsers.find((u) => u.id === id))
    .filter(Boolean);
}

function getGroupTenants(group) {
  return getGroupMembers(group).filter((m) => m.role === "tenant");
}

function computeRoomCleaningStatus(group, roomId) {
  const roomTasks = group.tasks.filter((t) => t.roomId === roomId);
  if (roomTasks.length === 0) return "No Tasks";
  if (roomTasks.some((t) => t.status === "Reported")) return "Reported";
  if (roomTasks.some((t) => t.status === "Pending")) return "Pending";
  return "Completed";
}

function renderStatusBadgeHTML(status) {
  if (status === "Completed") {
    return `<span class="status-badge status-completed">✅ Completed</span>`;
  }
  if (status === "Reported") {
    return `<span class="status-badge status-reported">🚨 Reported</span>`;
  }
  if (status === "Pending") {
    return `<span class="status-badge status-pending">⏳ Pending</span>`;
  }
  return `<span class="badge-lavender">No Duties Yet</span>`;
}

document.getElementById("openAddRoomBtn").addEventListener("click", () => {
  const user = getCurrentUser();
  const group = getUserGroup(user);
  if (!user || user.role !== "owner" || !group) return;

  document.getElementById("roomModalTitle").textContent = "Add Room";
  document.getElementById("editRoomId").value = "";
  document.getElementById("roomNameInput").value = `Room ${group.rooms.length + 1}`;
  document.getElementById("roomAreaType").value = "Bedroom";

  populateRoomTenantCheckboxes(group, []);
  openModal("roomFormModal");
});

function populateRoomTenantCheckboxes(group, selectedIds) {
  const container = document.getElementById("roomTenantCheckboxes");
  const tenants = getGroupTenants(group);

  if (tenants.length === 0) {
    container.innerHTML = `<span class="muted-text">No tenants have joined your dormitory group yet.</span>`;
    return;
  }

  container.innerHTML = tenants
    .map(
      (t) => `
      <label class="checkbox-item">
        <input type="checkbox" name="roomTenantOption" value="${escapeHTML(t.id)}" ${
        selectedIds.includes(t.id) ? "checked" : ""
      } />
        <span>${escapeHTML(t.fullName)} (@${escapeHTML(t.username)})</span>
      </label>
    `
    )
    .join("");
}

document.getElementById("roomForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const user = getCurrentUser();
  const group = getUserGroup(user);
  if (!user || user.role !== "owner" || !group) return;

  const editId = document.getElementById("editRoomId").value;
  const name = document.getElementById("roomNameInput").value.trim();
  const areaType = document.getElementById("roomAreaType").value;
  const tenantIds = Array.from(
    document.querySelectorAll('input[name="roomTenantOption"]:checked')
  ).map((cb) => cb.value);

  if (!name) return;

  if (editId) {
    const room = group.rooms.find((r) => r.id === editId);
    if (room) {
      room.name = name;
      room.areaType = areaType;
      room.tenantIds = tenantIds;
    }
    showToast(`Updated ${name}.`);
  } else {
    group.rooms.push({
      id: generateId("RM"),
      name,
      areaType,
      tenantIds
    });
    showToast(`Added ${name}.`);
  }

  updateGroup(group);
  closeModal("roomFormModal");
  renderApp();
});

function openRoomDetailModal(roomId) {
  const user = getCurrentUser();
  const group = getUserGroup(user);
  if (!group) return;

  const room = group.rooms.find((r) => r.id === roomId);
  if (!room) return;

  const allMembers = getGroupMembers(group);
  const status = computeRoomCleaningStatus(group, room.id);

  document.getElementById("detailRoomTypeBadge").textContent = room.areaType;
  document.getElementById("detailRoomTitle").textContent = room.name;
  document.getElementById("detailRoomStatusBadge").innerHTML = renderStatusBadgeHTML(status);

  const tenantsWrap = document.getElementById("detailRoomTenants");
  if (room.tenantIds.length === 0) {
    tenantsWrap.innerHTML = `<span class="muted-text">No tenants assigned</span>`;
  } else {
    tenantsWrap.innerHTML = room.tenantIds
      .map((tid) => {
        const t = allMembers.find((m) => m.id === tid);
        return t ? `<span class="badge-lavender">${escapeHTML(t.fullName)}</span>` : "";
      })
      .join("");
  }

  const roomTasks = group.tasks.filter((t) => t.roomId === room.id);
  const dutiesWrap = document.getElementById("detailRoomDuties");
  if (roomTasks.length === 0) {
    dutiesWrap.innerHTML = `<div class="empty-inline">No cleaning duties assigned to ${escapeHTML(room.name)} yet.</div>`;
  } else {
    dutiesWrap.innerHTML = roomTasks
      .map((task) => {
        const assignee = allMembers.find((m) => m.id === task.assignedTo);
        return `
          <div class="list-item-card">
            <div>
              <strong>${escapeHTML(task.description)}</strong>
              <div class="muted-text">Assigned to: ${escapeHTML(
                assignee ? assignee.fullName : "Unassigned"
              )} • Due: ${formatReadableDate(task.scheduledDate)}</div>
            </div>
            <div style="display:flex; align-items:center; gap:0.5rem;">
              ${
                task.completionPhotoDataUrl
                  ? `<button type="button" class="btn btn-outline btn-sm" data-detail-proof="${escapeHTML(
                      task.id
                    )}">View Photo</button>`
                  : ""
              }
              ${renderStatusBadgeHTML(task.status)}
            </div>
          </div>
        `;
      })
      .join("");

    dutiesWrap.querySelectorAll("[data-detail-proof]").forEach((btn) => {
      btn.addEventListener("click", () => openTaskProofLightbox(btn.dataset.detailProof));
    });
  }

  const completedTasks = roomTasks.filter((t) => t.status === "Completed");
  const roomReports = group.reports.filter((r) => r.roomId === room.id);
  const historyWrap = document.getElementById("detailRoomHistory");

  const historyItems = [
    ...completedTasks.map((t) => {
      const assignee = allMembers.find((m) => m.id === t.assignedTo);
      const completer = t.completedBy || (assignee ? assignee.fullName : "Tenant");
      return `<div class="list-item-card">
        <div>
          <strong>✅ Completed: ${escapeHTML(t.description)}</strong>
          <div class="muted-text">By ${escapeHTML(completer)} on ${formatReadableDate(
        t.completedAt || t.scheduledDate
      )}${t.completionNote ? ` • "${escapeHTML(t.completionNote)}"` : ""}</div>
        </div>
        ${
          t.completionPhotoDataUrl
            ? `<button type="button" class="btn btn-secondary btn-sm" data-history-proof="${escapeHTML(
                t.id
              )}">View Proof</button>`
            : ""
        }
      </div>`;
    }),
    ...roomReports.map(
      (r) => `<div class="list-item-card">
        <div>
          <strong>🚨 Report (${escapeHTML(r.issueType)}): ${escapeHTML(r.description)}</strong>
          <div class="muted-text">Reported by ${escapeHTML(r.reporterName)} on ${escapeHTML(
        r.timestamp
      )} • ${escapeHTML(r.reviewStatus)}</div>
        </div>
      </div>`
    )
  ];

  historyWrap.innerHTML =
    historyItems.length > 0
      ? historyItems.join("")
      : `<div class="empty-inline">No completed cleaning or report history for this room yet.</div>`;

  historyWrap.querySelectorAll("[data-history-proof]").forEach((btn) => {
    btn.addEventListener("click", () => openTaskProofLightbox(btn.dataset.historyProof));
  });

  openModal("roomDetailModal");
}

/* =========================================================
   AUTOMATIC CLEANING SCHEDULE GENERATOR & MANUAL / DND EDITOR
   ========================================================= */
document.getElementById("genStartDate").value = getTodayISO();

document.getElementById("scheduleGeneratorForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const user = getCurrentUser();
  const group = getUserGroup(user);
  if (!user || user.role !== "owner" || !group) return;

  const tenants = getGroupTenants(group);
  if (tenants.length === 0) {
    showToast("At least one tenant must join the dormitory group before generating a schedule.");
    return;
  }

  if (group.rooms.length === 0) {
    showToast("Please add at least one room before generating a cleaning schedule.");
    return;
  }

  const frequency = document.getElementById("genFrequency").value;
  const startDateStr = document.getElementById("genStartDate").value || getTodayISO();
  const rounds = parseInt(document.getElementById("genRounds").value, 10) || 1;
  const dutiesRaw = document.getElementById("genDutiesList").value;
  const duties = dutiesRaw
    .split(",")
    .map((d) => d.trim())
    .filter(Boolean);

  if (duties.length === 0) {
    showToast("Enter at least one cleaning duty to rotate.");
    return;
  }

  const [sy, sm, sd] = startDateStr.split("-").map(Number);
  const baseDate = new Date(sy, sm - 1, sd);
  const stepDays = frequency === "weekly" ? 7 : 1;

  const totalSlots = tenants.length * rounds;
  for (let i = 0; i < totalSlots; i++) {
    const tenant = tenants[i % tenants.length];
    const tenantRooms = group.rooms.filter((r) => r.tenantIds.includes(tenant.id));
    const targetRoom =
      tenantRooms.length > 0
        ? tenantRooms[i % tenantRooms.length]
        : group.rooms[i % group.rooms.length];
    const duty = duties[i % duties.length];

    const slotDate = new Date(baseDate);
    slotDate.setDate(baseDate.getDate() + i * stepDays);
    const isoDate = `${slotDate.getFullYear()}-${String(slotDate.getMonth() + 1).padStart(
      2,
      "0"
    )}-${String(slotDate.getDate()).padStart(2, "0")}`;

    group.tasks.push({
      id: generateId("TSK"),
      assignedTo: tenant.id,
      roomId: targetRoom.id,
      description: duty,
      scheduledDate: isoDate,
      status: "Pending",
      createdAt: new Date().toISOString()
    });
  }

  updateGroup(group);
  showToast(`Generated ${totalSlots} fairly rotated cleaning tasks!`);
  renderApp();
});

document.getElementById("openManualTaskBtn").addEventListener("click", () => {
  openTaskModal(null);
});

function openTaskModal(taskId) {
  const user = getCurrentUser();
  const group = getUserGroup(user);
  if (!user || user.role !== "owner" || !group) return;

  const tenants = getGroupTenants(group);
  if (tenants.length === 0 || group.rooms.length === 0) {
    showToast("Add at least one room and have a tenant join first.");
    return;
  }

  const tenantSelect = document.getElementById("taskTenantSelect");
  tenantSelect.innerHTML = tenants
    .map((t) => `<option value="${escapeHTML(t.id)}">${escapeHTML(t.fullName)}</option>`)
    .join("");

  const roomSelect = document.getElementById("taskRoomSelect");
  roomSelect.innerHTML = group.rooms
    .map((r) => `<option value="${escapeHTML(r.id)}">${escapeHTML(r.name)}</option>`)
    .join("");

  if (taskId) {
    const task = group.tasks.find((t) => t.id === taskId);
    if (!task) return;
    document.getElementById("taskModalTitle").textContent = "Edit / Reassign Cleaning Duty";
    document.getElementById("editTaskId").value = task.id;
    tenantSelect.value = task.assignedTo;
    roomSelect.value = task.roomId;
    document.getElementById("taskDescriptionInput").value = task.description;
    document.getElementById("taskDateInput").value = task.scheduledDate;
    document.getElementById("taskStatusSelect").value = task.status;
  } else {
    document.getElementById("taskModalTitle").textContent = "Assign Cleaning Duty";
    document.getElementById("editTaskId").value = "";
    document.getElementById("taskDescriptionInput").value = "";
    document.getElementById("taskDateInput").value = getTodayISO();
    document.getElementById("taskStatusSelect").value = "Pending";
  }

  openModal("taskModal");
}

document.getElementById("taskForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const user = getCurrentUser();
  const group = getUserGroup(user);
  if (!user || user.role !== "owner" || !group) return;

  const editId = document.getElementById("editTaskId").value;
  const assignedTo = document.getElementById("taskTenantSelect").value;
  const roomId = document.getElementById("taskRoomSelect").value;
  const description = document.getElementById("taskDescriptionInput").value.trim();
  const scheduledDate = document.getElementById("taskDateInput").value;
  const status = document.getElementById("taskStatusSelect").value;

  if (!description || !scheduledDate) return;

  if (editId) {
    const task = group.tasks.find((t) => t.id === editId);
    if (task) {
      task.assignedTo = assignedTo;
      task.roomId = roomId;
      task.description = description;
      task.scheduledDate = scheduledDate;
      task.status = status;
      if (status === "Completed") task.completedAt = getTodayISO();
    }
    showToast("Cleaning duty updated.");
  } else {
    group.tasks.push({
      id: generateId("TSK"),
      assignedTo,
      roomId,
      description,
      scheduledDate,
      status,
      completedAt: status === "Completed" ? getTodayISO() : null,
      createdAt: new Date().toISOString()
    });
    showToast("Cleaning duty assigned.");
  }

  updateGroup(group);
  closeModal("taskModal");
  renderApp();
});

/* =========================================================
   TENANT TASK COMPLETION WITH REQUIRED PHOTO PROOF
   ========================================================= */
function openCompleteTaskModal(taskId) {
  const user = getCurrentUser();
  const group = getUserGroup(user);
  if (!user || !group) return;

  const task = group.tasks.find((t) => t.id === taskId);
  if (!task) return;

  const members = getGroupMembers(group);
  const assignee = members.find((m) => m.id === task.assignedTo);
  const room = group.rooms.find((r) => r.id === task.roomId);

  pendingCompletionPhotoDataUrl = "";
  document.getElementById("completeTaskForm").reset();
  document.getElementById("completeTaskId").value = task.id;
  document.getElementById("completeTaskAlert").classList.add("hidden");
  document.getElementById("completionPhotoPreviewWrap").classList.add("hidden");
  document.getElementById("submitCompletionBtn").disabled = true;

  document.getElementById("completeTaskSummary").textContent = `${task.description} (${
    room ? room.name : "Room"
  })`;
  document.getElementById("completeTaskMeta").textContent = `Scheduled for ${
    assignee ? assignee.fullName : "Tenant"
  } • Date: ${formatReadableDate(task.scheduledDate)}`;

  openModal("completeTaskModal");
}

document.getElementById("completionPhotoInput").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  const alertBox = document.getElementById("completeTaskAlert");
  const submitBtn = document.getElementById("submitCompletionBtn");
  alertBox.classList.add("hidden");

  if (!file) {
    pendingCompletionPhotoDataUrl = "";
    document.getElementById("completionPhotoPreviewWrap").classList.add("hidden");
    submitBtn.disabled = true;
    return;
  }

  try {
    pendingCompletionPhotoDataUrl = await compressImageFile(file);
    document.getElementById("completionPhotoPreview").src = pendingCompletionPhotoDataUrl;
    document.getElementById("completionPhotoPreviewWrap").classList.remove("hidden");
    submitBtn.disabled = false;
  } catch {
    pendingCompletionPhotoDataUrl = "";
    submitBtn.disabled = true;
    alertBox.textContent = "Could not load the selected image. Please choose a valid photo.";
    alertBox.classList.remove("hidden");
  }
});

document.getElementById("clearCompletionPhotoBtn").addEventListener("click", () => {
  pendingCompletionPhotoDataUrl = "";
  document.getElementById("completionPhotoInput").value = "";
  document.getElementById("completionPhotoPreviewWrap").classList.add("hidden");
  document.getElementById("submitCompletionBtn").disabled = true;
});

document.getElementById("completeTaskForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const user = getCurrentUser();
  const group = getUserGroup(user);
  if (!user || !group) return;

  const taskId = document.getElementById("completeTaskId").value;
  const alertBox = document.getElementById("completeTaskAlert");
  alertBox.classList.add("hidden");

  if (!pendingCompletionPhotoDataUrl) {
    alertBox.textContent = "You must upload a photo of the completed cleaning task before marking it done.";
    alertBox.classList.remove("hidden");
    return;
  }

  const task = group.tasks.find((t) => t.id === taskId);
  if (!task) return;

  task.status = "Completed";
  task.completedAt = getTodayISO();
  task.completedBy = user.fullName;
  task.completionPhotoDataUrl = pendingCompletionPhotoDataUrl;
  task.completionNote = document.getElementById("completionNoteInput").value.trim();

  updateGroup(group);
  pendingCompletionPhotoDataUrl = "";
  closeModal("completeTaskModal");
  showToast("Photo proof uploaded! Task marked as Completed.");
  renderApp();
});

function openTaskProofLightbox(taskId) {
  const group = getUserGroup(getCurrentUser());
  if (!group) return;
  const task = group.tasks.find((t) => t.id === taskId);
  if (!task || !task.completionPhotoDataUrl) return;

  const room = group.rooms.find((r) => r.id === task.roomId);
  const members = getGroupMembers(group);
  const assignee = members.find((m) => m.id === task.assignedTo);
  const completer = task.completedBy || (assignee ? assignee.fullName : "Tenant");

  document.getElementById("lightboxTitle").textContent = `Completed Task Proof — ${
    room ? room.name : "Room"
  }`;
  document.getElementById("lightboxImg").src = task.completionPhotoDataUrl;
  document.getElementById("lightboxCaption").textContent = `${
    task.description
  } • Completed by ${completer} on ${formatReadableDate(
    task.completedAt || task.scheduledDate
  )}${task.completionNote ? ` — Note: "${task.completionNote}"` : ""}`;

  openModal("photoLightboxModal");
}

function changeTaskStatus(taskId, newStatus) {
  const user = getCurrentUser();
  const group = getUserGroup(user);
  if (!user || !group) return;

  const task = group.tasks.find((t) => t.id === taskId);
  if (!task) return;

  // Enforce photo upload requirement for tenants before marking any task Completed
  if (user.role === "tenant" && newStatus === "Completed") {
    openCompleteTaskModal(taskId);
    return;
  }

  if (user.role === "tenant" && newStatus !== "Completed" && newStatus !== "Reported") {
    showToast("Only the dormitory owner can reset tasks to Pending.");
    return;
  }

  task.status = newStatus;
  if (newStatus === "Completed") {
    task.completedAt = getTodayISO();
  }

  updateGroup(group);
  showToast(`Task marked as ${newStatus}.`);
  renderApp();
}

function deleteTask(taskId) {
  const user = getCurrentUser();
  const group = getUserGroup(user);
  if (!user || user.role !== "owner" || !group) return;

  group.tasks = group.tasks.filter((t) => t.id !== taskId);
  updateGroup(group);
  showToast("Cleaning task removed.");
  renderApp();
}

/* =========================================================
   CLEANING REMINDERS ENGINE
   ========================================================= */
function computeReminders(group, user) {
  const todayStr = getTodayISO();
  const [ty, tm, td] = todayStr.split("-").map(Number);
  const todayDate = new Date(ty, tm - 1, td);
  const members = getGroupMembers(group);

  const alerts = [];

  group.tasks.forEach((task) => {
    if (task.status === "Completed") return;
    const [sy, sm, sd] = task.scheduledDate.split("-").map(Number);
    const schedDate = new Date(sy, sm - 1, sd);
    const diffDays = Math.round((schedDate - todayDate) / (1000 * 60 * 60 * 24));

    const assignee = members.find((m) => m.id === task.assignedTo);
    const room = group.rooms.find((r) => r.id === task.roomId);
    const isMine = task.assignedTo === user.id;

    let level = null;
    let label = "";

    if (diffDays < 0) {
      level = "overdue";
      label = `Overdue by ${Math.abs(diffDays)} day(s)`;
    } else if (diffDays === 0) {
      level = "ending";
      label = "Due Today — Ending Soon";
    } else if (diffDays <= 2) {
      level = "upcoming";
      label = diffDays === 1 ? "Approaching — Tomorrow" : "Approaching — In 2 Days";
    }

    if (level) {
      alerts.push({
        task,
        level,
        label,
        isMine,
        assigneeName: assignee ? assignee.fullName : "Unassigned",
        roomName: room ? room.name : "General Area"
      });
    }
  });

  const priority = { overdue: 0, ending: 1, upcoming: 2 };
  alerts.sort((a, b) => priority[a.level] - priority[b.level]);
  return alerts;
}

document.getElementById("reminderBellBtn").addEventListener("click", (e) => {
  e.stopPropagation();
  document.getElementById("reminderDropdown").classList.toggle("hidden");
});

document.addEventListener("click", (e) => {
  const dropdown = document.getElementById("reminderDropdown");
  if (!dropdown.classList.contains("hidden") && !e.target.closest(".notification-wrapper")) {
    dropdown.classList.add("hidden");
  }
});

/* =========================================================
   REPORT WITH PHOTO EVIDENCE (WITH IMAGE COMPRESSION)
   ========================================================= */
function compressImageFile(file, maxWidth = 800, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = event.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

document.getElementById("reportPhotoInput").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    pendingPhotoDataUrl = await compressImageFile(file);
    document.getElementById("reportPhotoPreview").src = pendingPhotoDataUrl;
    document.getElementById("reportPhotoPreviewWrap").classList.remove("hidden");
  } catch {
    showToast("Could not process the selected image.");
  }
});

document.getElementById("clearPhotoBtn").addEventListener("click", () => {
  pendingPhotoDataUrl = "";
  document.getElementById("reportPhotoInput").value = "";
  document.getElementById("reportPhotoPreviewWrap").classList.add("hidden");
});

document.getElementById("reportForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const user = getCurrentUser();
  const group = getUserGroup(user);
  if (!user || !group) return;

  const issueType = document.getElementById("reportIssueType").value;
  const roomId = document.getElementById("reportRoomSelect").value;
  const taskId = document.getElementById("reportTaskSelect").value;
  const description = document.getElementById("reportDescription").value.trim();

  if (!roomId || !description || !pendingPhotoDataUrl) {
    showToast("Please select a room, enter a description, and attach photo evidence.");
    return;
  }

  const room = group.rooms.find((r) => r.id === roomId);
  let relatedTaskDesc = "General Cleaning Area";

  if (taskId) {
    const task = group.tasks.find((t) => t.id === taskId);
    if (task) {
      task.status = "Reported";
      relatedTaskDesc = task.description;
    }
  }

  const now = new Date();
  const timestamp = now.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });

  group.reports.unshift({
    id: generateId("RPT"),
    reporterId: user.id,
    reporterName: user.fullName,
    issueType,
    roomId,
    roomName: room ? room.name : "Room",
    taskId: taskId || null,
    relatedTaskDesc,
    description,
    photoDataUrl: pendingPhotoDataUrl,
    timestamp,
    dateISO: getTodayISO(),
    reviewStatus: "Pending Review"
  });

  updateGroup(group);

  document.getElementById("reportForm").reset();
  pendingPhotoDataUrl = "";
  document.getElementById("reportPhotoPreviewWrap").classList.add("hidden");

  showToast("Cleaning report submitted with photo evidence!");
  renderApp();
});

function updateReportReviewStatus(reportId, newReviewStatus) {
  const user = getCurrentUser();
  const group = getUserGroup(user);
  if (!user || user.role !== "owner" || !group) return;

  const report = group.reports.find((r) => r.id === reportId);
  if (!report) return;

  report.reviewStatus = newReviewStatus;

  if (newReviewStatus === "Resolved" && report.taskId) {
    const linkedTask = group.tasks.find((t) => t.id === report.taskId);
    if (linkedTask && linkedTask.status === "Reported") {
      linkedTask.status = "Completed";
      linkedTask.completedAt = getTodayISO();
    }
  }

  updateGroup(group);
  showToast(`Report marked as ${newReviewStatus}.`);
  renderApp();
}

function openPhotoLightbox(reportId) {
  const group = getUserGroup(getCurrentUser());
  if (!group) return;
  const report = group.reports.find((r) => r.id === reportId);
  if (!report) return;

  document.getElementById("lightboxTitle").textContent = `${report.roomName} — ${report.issueType}`;
  document.getElementById("lightboxImg").src = report.photoDataUrl;
  document.getElementById(
    "lightboxCaption"
  ).textContent = `Reported by ${report.reporterName} on ${report.timestamp}: ${report.description}`;
  openModal("photoLightboxModal");
}

/* =========================================================
   STATUS FILTERS & PERFORMANCE FILTERS
   ========================================================= */
document.querySelectorAll("[data-status-filter]").forEach((btn) => {
  btn.addEventListener("click", () => {
    currentStatusFilter = btn.dataset.statusFilter;
    document.querySelectorAll("[data-status-filter]").forEach((b) => {
      b.classList.toggle("active", b === btn);
    });
    renderApp();
  });
});

document.querySelectorAll("[data-perf-period]").forEach((btn) => {
  btn.addEventListener("click", () => {
    currentPerfPeriod = btn.dataset.perfPeriod;
    document.querySelectorAll("[data-perf-period]").forEach((b) => {
      b.classList.toggle("active", b === btn);
    });
    renderApp();
  });
});

["perfFilterTenant", "perfFilterRoom", "perfFilterDate"].forEach((id) => {
  document.getElementById(id).addEventListener("change", () => renderApp());
});

document.getElementById("resetPerfFiltersBtn").addEventListener("click", () => {
  document.getElementById("perfFilterTenant").value = "all";
  document.getElementById("perfFilterRoom").value = "all";
  document.getElementById("perfFilterDate").value = "";
  renderApp();
});

/* =========================================================
   MAIN RENDER PIPELINE
   ========================================================= */
function renderApp() {
  const user = getCurrentUser();
  const authScreen = document.getElementById("authScreen");
  const appShell = document.getElementById("appShell");

  if (!user) {
    authScreen.classList.remove("hidden");
    appShell.classList.add("hidden");
    return;
  }

  authScreen.classList.add("hidden");
  appShell.classList.remove("hidden");

  const isOwner = user.role === "owner";
  document.querySelectorAll(".owner-only").forEach((el) => {
    el.classList.toggle("hidden", !isOwner);
  });
  document.querySelectorAll(".tenant-only").forEach((el) => {
    el.classList.toggle("hidden", isOwner);
  });

  document.getElementById("userAvatar").textContent = user.fullName.charAt(0).toUpperCase();
  document.getElementById("sidebarUserName").textContent = user.fullName;
  document.getElementById("sidebarUserRole").textContent = isOwner
    ? "Dormitory Owner"
    : "Tenant";

  document.getElementById("settingFullName").textContent = user.fullName;
  document.getElementById("settingUserMeta").textContent = `@${user.username} (${user.id})`;
  document.getElementById("settingRole").textContent = isOwner
    ? "Dormitory Owner / Landlady / Landlord"
    : "Tenant";

  const group = getUserGroup(user);
  const noGroupView = document.getElementById("noGroupView");
  const groupWorkspace = document.getElementById("groupWorkspace");

  if (!group) {
    document.getElementById("sidebarGroupLabel").textContent = "No Group Assigned";
    noGroupView.classList.remove("hidden");
    groupWorkspace.classList.add("hidden");

    document.getElementById("openCreateGroupBtn").classList.toggle("hidden", !isOwner);
    document.getElementById("openJoinGroupBtn").classList.toggle("hidden", isOwner);
    document.getElementById("ownerNoGroupActions").classList.toggle("hidden", !isOwner);
    document.getElementById("tenantNoGroupActions").classList.toggle("hidden", isOwner);

    document.getElementById("noGroupTitle").textContent = isOwner
      ? "Create Your Dormitory Group"
      : "Join Your Dormitory Group";
    document.getElementById("noGroupDescription").textContent = isOwner
      ? "Set up your shared dormitory workspace to generate a unique joining code, add rooms, and organize cleaning schedules."
      : "Enter the unique joining code provided by your landlady or landlord to access your dormitory's cleaning workspace.";
    return;
  }

  noGroupView.classList.add("hidden");
  groupWorkspace.classList.remove("hidden");
  document.getElementById("openCreateGroupBtn").classList.add("hidden");
  document.getElementById("openJoinGroupBtn").classList.add("hidden");

  document.getElementById("sidebarGroupLabel").textContent = group.name;

  const members = getGroupMembers(group);
  const tenants = getGroupTenants(group);
  const owner = members.find((m) => m.id === group.ownerId);

  const unresolvedReports = group.reports.filter((r) => r.reviewStatus !== "Resolved").length;
  const navReportBadge = document.getElementById("navReportBadge");
  navReportBadge.textContent = unresolvedReports;
  navReportBadge.classList.toggle("hidden", unresolvedReports === 0);

  renderOverview(group, user, owner, tenants);
  renderMembers(group, user, members);
  renderRooms(group, user, tenants);
  renderSchedule(group, user, members, tenants);
  renderStatusBoard(group, user, members);
  renderReports(group, user);
  renderPerformance(group, user, tenants);
  renderGroupSettings(group);
}

function renderOverview(group, user, owner, tenants) {
  document.getElementById("overviewDormName").textContent = group.name;
  document.getElementById("overviewDormDetails").textContent = `Managed by ${
    owner ? owner.fullName : "Dormitory Owner"
  }${group.address ? ` • ${group.address}` : ""}`;
  document.getElementById("overviewJoinCode").textContent = group.joinCode;

  const pendingCount = group.tasks.filter((t) => t.status === "Pending").length;
  const completedCount = group.tasks.filter((t) => t.status === "Completed").length;
  const reportedCount = group.tasks.filter((t) => t.status === "Reported").length;

  document.getElementById("kpiTotalTenants").textContent = tenants.length;
  document.getElementById("kpiTotalRooms").textContent = group.rooms.length;
  document.getElementById("kpiPendingTasks").textContent = pendingCount;
  document.getElementById("kpiCompletedTasks").textContent = completedCount;
  document.getElementById("kpiReportedTasks").textContent = reportedCount;

  const reminders = computeReminders(group, user);
  const bellBadge = document.getElementB... (31 KB left)
