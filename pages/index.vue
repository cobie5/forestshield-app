<script setup>
import { prompts } from "~/services/screen";
const nextSteps = {
  ACCEPTED:
    "Your report is ready for investigation. The admin will assign a field reporter.",
  ASSIGNED: "An officer has been assigned to check the site.",
  IN_PROGRESS: "Field work is underway. You can check back here for updates.",
  PENDING_DISPOSITION:
    "The admin will review the field findings and decide how to close the case.",
  CLOSED: "The admin has closed this report.",
  NOT_ACCEPTED: "The admin decided against investigation.",
};

import { taskStatus } from "~/services/assignment";
import { categories, label, roleLabel } from "~/services/catalog";
const store = useForestStore();
const workspaceLoading = computed(
  () => !!store.user && !store.initializing && store.activities.length > 0,
);
const page = ref("reports"),
  selected = ref(null),
  error = ref(""),
  notice = ref(""),
  search = ref(""),
  filter = ref(""),
  detailSource = ref("reports"),
  files = ref([]),
  notes = ref(""),
  assignee = ref("f1"),
  instructions = ref("");
const reasonChoice = ref("");
const intakeSource = ref("PHONE");
const reviewReasons = [
  "Clarify the map pin or nearest landmark.",
  "Describe what you observed and when.",
  "Explain what the attached photo shows.",
  "Other",
];
const assignmentTemplates = {
  TREE_CUTTING:
    "Confirm the location and record visible signs of cutting from a safe position.",
  WASTE_DUMPING:
    "Confirm the location and record the visible type and extent of the waste.",
  FALLEN_TREE: "Confirm the location and document what the tree obstructs.",
  FIRE_HAZARD:
    "Record the reported condition and whether the site can be safely assessed.",
  OTHER:
    "Confirm the location and describe the reported issue from a safe position.",
};
const scheduled = ref(""),
  due = ref("");
async function assignTask() {
  try {
    if (incident.value.follow_up_pending)
      await store.scheduleFollowUp(incident.value, scheduled.value, due.value);
    else
      await store.assign(
        incident.value,
        assignee.value,
        instructions.value,
        scheduled.value,
        due.value,
      );
    error.value = "";
    scheduled.value = "";
    due.value = "";
  } catch (e) {
    error.value = e.message;
  }
}
const step = ref(0),
  editing = ref(null),
  busy = ref(false),
  reviewReason = ref("");
const stages = ["Evidence", "Details", "Location", "Review"];
const blank = () => ({
  municipality: "",
  title: "",
  description: "",
  category: "",
  barangay: "",
  location_description: "",
  latitude: null,
  longitude: null,
  occurred_at: "",
  answer: "",
  confirmed: false,
});
const form = reactive(blank());
let refreshTimer;
let lastRefresh = 0;
async function refreshQueue() {
  const isQueue =
    [
      "dashboard",
      "review",
      "accepted",
      "dispositions",
      "operations",
      "reports",
    ].includes(page.value) ||
    (page.value === "detail" &&
      detailSource.value === "accepted" &&
      incident.value?.status === "ACCEPTED");
  if (
    !isQueue ||
    !store.user ||
    store.loading ||
    document.hidden ||
    Date.now() - lastRefresh < 1500
  )
    return;
  lastRefresh = Date.now();
  try {
    await store.run("load", null, [], { quiet: true });
  } catch {
    // Keep the last usable list. The next refresh can retry.
  }
}
onMounted(async () => {
  document.addEventListener("visibilitychange", refreshQueue);
  window.addEventListener("focus", refreshQueue);
  refreshTimer = window.setInterval(refreshQueue, 30000);
  await store.init();
  if (store.user) login(store.user.id);
});
onBeforeUnmount(() => {
  document.removeEventListener("visibilitychange", refreshQueue);
  window.removeEventListener("focus", refreshQueue);
  window.clearInterval(refreshTimer);
});
watch(
  () => [form.latitude, form.longitude],
  () => (form.confirmed = false),
  { flush: "sync" },
);
watch(
  () => form.category,
  () => (form.answer = ""),
  { flush: "sync" },
);
const menuOpen = ref(false);
const signOutOpen = ref(false);
function openSignOut() { signOutOpen.value = true; }
function cancelSignOut() { signOutOpen.value = false; }
function confirmSignOut() {
  signOutOpen.value = false;
  store.logout();
}
const accountInitials = computed(() =>
  (store.user?.full_name || "ForestShield")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join(""),
);
const role = computed(() => store.user?.role);
const showGuide = ref(false);
const guideTarget = ref("");
const guideView = ref(null);
const guideKey = computed(() =>
  store.user?.id ? "forestshield-guide-role:" + store.user.id : "",
);

watch(
  [guideKey, role, () => store.initializing, () => store.recoveringPassword],
  ([key, currentRole, initializing, recovering]) => {
    if (!key || !currentRole || initializing || recovering) {
      showGuide.value = false;
      guideTarget.value = "";
      if (key && recovering) go("profile");
      return;
    }
    try {
      showGuide.value = localStorage.getItem(key) !== currentRole;
    } catch {
      showGuide.value = true;
    }
  },
  { flush: "post" },
);
function finishGuide() {
  if (guideKey.value && role.value) {
    try {
      localStorage.setItem(guideKey.value, role.value);
    } catch {}
  }
  showGuide.value = false;
  guideTarget.value = "";
  menuOpen.value = false;
}
function startGuide() {
  showGuide.value = true;
}
function pointGuideAt(pageName) {
  guideTarget.value = pageName;
  menuOpen.value = true;
}
function selectNavigation(pageName) {
  if (!showGuide.value) {
    go(pageName);
    return;
  }
  const highlighted = pageName === guideTarget.value;
  go(pageName, true);
  if (highlighted) guideView.value?.advance();
}
function toggleMenu() {
  if (menuOpen.value && showGuide.value) finishGuide();
  else menuOpen.value = !menuOpen.value;
}
const fieldReporters = computed(() =>
  store.users.filter(
    (u) => u.role === "FIELD_PERSONNEL" && u.office === store.user?.office,
  ),
);
const assignableReporters = computed(() =>
  fieldReporters.value.filter((u) => u.id),
);
const pendingReporters = computed(() =>
  fieldReporters.value.filter((u) => !u.id),
);
const roleNav = computed(() =>
  role.value === "REPORTER"
    ? [
        ["submit", "Submit incident"],
        ["reports", "My reports"],
      ]
    : role.value === "ADMIN"
      ? [["users", "Accounts and area"]]
      : role.value === "COORDINATOR"
        ? [
            ["submit", "Log a report"],
            ["reports", "All reports"],
            ["review", "Review reports"],
            ["accepted", "Assign reports"],
            ["dispositions", "Close reports"],
            ["operations", "Field tasks"],
            ["map", "Incident map"],
            ...(store.user.admin ? [["users", "Accounts and area"]] : []),
          ]
        : [
            ["operations", "My tasks"],
            ["submit", "Submit field report"],
            ["reports", "My reports and tasks"],
          ],
);
const nav = computed(() => [["dashboard", "Dashboard"], ...roleNav.value]);
const rows = computed(() =>
  store.visible.filter(
    (i) =>
      (page.value !== "review" || i.status === "UNDER_REVIEW") &&
      (page.value !== "dispositions" || i.status === "PENDING_DISPOSITION") &&
      (page.value !== "accepted" ||
        i.status === "ACCEPTED" ||
        i.follow_up_pending) &&
      (!filter.value || i.status === filter.value) &&
      `${i.title} ${i.reference_no} ${i.barangay}`
        .toLowerCase()
        .includes(search.value.toLowerCase()),
  ),
);
const incident = computed(() =>
  store.visible.find((i) => i.id === selected.value),
);
function go(p, keepMenu = false) {
  if (!keepMenu && !showGuide.value) menuOpen.value = false;
  window.scrollTo(0, 0);
  page.value = p;
  selected.value = null;
  error.value = "";
  notice.value = "";
  filter.value = "";
  search.value = "";
  if (p === "submit") {
    if (!draftLoaded.value) loadDraft();
  } else {
    refreshQueue();
  }
}
function login(id) {
  void store.loadAvatar();
  Object.assign(form, blank());
  files.value = [];
  editing.value = null;
  draftLoaded.value = false;
  draftStatus.value = "";
  step.value = 0;
  go(store.recoveringPassword ? "profile" : "dashboard");
}
function open(i, source = page.value) {
  menuOpen.value = false;
  window.scrollTo(0, 0);
  // A coordinator opening an UNDER_REVIEW report from any list
  // (including Dashboard > Recent activity) should see the review workflow.
  detailSource.value =
    role.value === "COORDINATOR" && i.status === "UNDER_REVIEW"
      ? "review"
      : source;
  reviewReason.value = "";
  reasonChoice.value = "";
  assignee.value = "";
  instructions.value = assignmentTemplates[i.category] || "";
  scheduled.value = "";
  due.value = "";
  store.images(i);
  selected.value = i.id;
  page.value = "detail";
  notes.value = "";
  error.value = "";
}
async function upload(list) {
  if (busy.value) return;
  error.value = "";
  if (
    list.length + files.value.length > 5 ||
    list.some(
      (f) =>
        !["image/jpeg", "image/png", "image/webp"].includes(f.type) ||
        f.size > 5242880,
    )
  ) {
    error.value = "Use up to five JPEG, PNG or WebP photos, 5 MB each.";
    return;
  }
  if (!list.length) return;
  busy.value = true;
  const done = store.beginActivity("Preparing photos…");
  try {
    const photos = [];
    for (const file of list) {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 960 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas
        .getContext("2d")
        .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      photos.push({
        name: file.name,
        url: canvas.toDataURL("image/jpeg", 0.68),
      });
    }
    files.value.push(...photos);
  } catch {
    error.value = "Could not open this photo. Try a different image.";
  } finally {
    done();
    busy.value = false;
  }
}
const hasMapPin = computed(
  () =>
    Number.isFinite(form.latitude) &&
    Math.abs(form.latitude) <= 90 &&
    Number.isFinite(form.longitude) &&
    Math.abs(form.longitude) <= 180,
);
function locate() {
  error.value = "";
  if (!navigator.geolocation) {
    error.value =
      "Device location is unavailable. Tap the map to place the pin.";
    return;
  }
  const done = store.beginActivity("Getting your location…");
  navigator.geolocation.getCurrentPosition(
    (p) => {
      done();
      form.latitude = +p.coords.latitude.toFixed(6);
      form.longitude = +p.coords.longitude.toFixed(6);
    },
    () => {
      done();
      error.value =
        "Could not get your location. Tap the map to place the pin.";
    },
    { timeout: 10000 },
  );
}
function validateStep(n) {
  error.value = "";
  if (
    n === 1 &&
    (!form.title.trim() || !form.description.trim() || !form.category)
  )
    error.value =
      "Enter a title, select a category and describe what you observed.";
  if (n === 2) {
    if (!form.barangay.trim() || !form.municipality.trim())
      error.value = "Enter the municipality or city and barangay.";
    else if (!hasMapPin.value)
      error.value = "Tap the map or use your device location to place a pin.";
  }
  if (
    n === 1 &&
    !error.value &&
    form.category !== "OTHER" &&
    !form.answer.trim()
  )
    error.value = prompts[form.category];
  if (n === 2 && !error.value && !form.confirmed)
    error.value = "Confirm the incident pin before continuing.";
  return !error.value;
}
function next() {
  if (validateStep(step.value)) step.value++;
}
const draftLoaded = ref(false);
const draftStatus = ref("");
const draftHasContent = () =>
  Boolean(
    editing.value ||
    Object.keys(blank()).some((key) => form[key] !== blank()[key]),
  );
function saveDraft() {
  if (!store.user || !draftHasContent()) return;
  try {
    localStorage.setItem(
      "fs-draft-" + store.user.id,
      JSON.stringify({
        form: { ...form },
        source: intakeSource.value,
        editing: editing.value,
        step: Math.min(step.value, 2),
      }),
    );
    draftStatus.value =
      "Draft text saved on this device. Photos aren’t saved in drafts.";
  } catch {
    draftStatus.value =
      "Draft could not be saved on this device. Keep this tab open.";
  }
}
function loadDraft() {
  draftLoaded.value = true;
  try {
    const d = JSON.parse(localStorage.getItem("fs-draft-" + store.user.id));
    if (!d?.form) return;
    if (
      d.editing &&
      !store.visible.some(
        (i) => i.id === d.editing && i.status === "NEEDS_CORRECTION",
      )
    ) {
      draftStatus.value =
        "The report for this correction has changed. Open its latest version from your reports.";
      return;
    }
    Object.assign(form, blank(), d.form);
    intakeSource.value = d.source || "PHONE";
    editing.value = d.editing || null;
    files.value = [];
    step.value = Math.max(0, Math.min(Number(d.step) || 0, 2));
    notice.value =
      "Draft restored. If you had photos, add them again on the Evidence step.";
  } catch {
    draftStatus.value = "Could not restore the saved draft.";
  }
}
watch(
  [form, step, editing, intakeSource],
  () => {
    if (page.value === "submit" && draftLoaded.value) saveDraft();
  },
  { deep: true, flush: "post" },
);
async function submit() {
  if (busy.value || store.loading) return;
  for (let n = 0; n < 3; n++) {
    if (!validateStep(n)) {
      step.value = n;
      return;
    }
  }
  busy.value = true;
  try {
    const i = await store.submit(
      { ...form },
      files.value,
      editing.value,
      role.value === "COORDINATOR" ? intakeSource.value : undefined,
    );
    Object.assign(form, blank());
    files.value = [];
    editing.value = null;
    try {
      localStorage.removeItem("fs-draft-" + store.user.id);
    } catch {}
    step.value = 0;
    draftStatus.value = "";
    open(i, "reports");
  } catch (e) {
    error.value = e.message || "Unable to save report.";
  } finally {
    busy.value = false;
  }
}
async function change(s) {
  try {
    if (
      ["NOT_ACCEPTED", "NEEDS_CORRECTION"].includes(s) &&
      !reviewReason.value.trim()
    )
      throw Error("Enter a reason first.");
    await store.transition(incident.value, s, reviewReason.value);
    reviewReason.value = "";
    error.value = "";
  } catch (e) {
    error.value = e.message;
  }
}
function revise() {
  Object.assign(
    form,
    blank(),
    Object.fromEntries(
      Object.keys(blank())
        .filter((k) => incident.value[k] != null)
        .map((k) => [k, incident.value[k]]),
    ),
  );
  if (form.occurred_at) {
    const d = new Date(form.occurred_at);
    form.occurred_at = new Date(+d - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  }
  files.value = [...(incident.value.photos || [])];
  if (role.value === "COORDINATOR")
    intakeSource.value = incident.value.intake_source;
  editing.value = incident.value.id;
  draftLoaded.value = true;
  page.value = "submit";
  step.value = 0;
  selected.value = null;
  notice.value = "Correct the existing report and submit it again.";
}
async function addUpdate() {
  if (notes.value.trim()) {
    try {
      await store.update(incident.value, notes.value.trim());
    } catch {
      return;
    }
    notes.value = "";
  }
}
</script>
<template>
  <div v-if="store.initializing" class="forest-start brand">ForestShield</div>
  <SignIn v-else-if="!store.user" @sign-in="login" />
  <div v-else class="shell">
    <WorkspaceGuide
      v-if="showGuide && !store.recoveringPassword"
      ref="guideView"
      :role="role"
      @finish="finishGuide"
      @target="pointGuideAt"
      @select="selectNavigation"
    />
    <aside
      class="sidebar"
      :class="{ 'sidebar-open': menuOpen }"
      @keydown.esc="menuOpen = false"
    >
      <div class="sidebar-header">
        <ForestBrand />
        <button
          class="menu-toggle"
          type="button"
          aria-controls="forest-nav"
          :aria-expanded="menuOpen"
          @click="toggleMenu"
        >
          {{ menuOpen ? "Close menu" : "Menu" }}
        </button>
      </div>
      <div class="sidebar-role">
        <span class="sidebar-role-dot"></span>{{ roleLabel(role) }} workspace
      </div>
      <nav id="forest-nav" aria-label="Main menu">
        <button
          v-for="n in nav"
          :key="n[0]"
          :class="{
            active: page === n[0],
            'guide-target': showGuide && guideTarget === n[0],
          }"
          :data-guide-target="n[0]"
          :aria-current="page === n[0] ? 'page' : undefined"
          @click="selectNavigation(n[0])"
        >
          {{ n[1] }}
        </button>
      </nav>
      <div class="mobile-account-tools" aria-label="Account menu">
        <div class="mobile-account-identity">
          <ProfileAvatar :picture="store.avatar" :initials="accountInitials" />
          <span>
            <strong>{{ store.user.full_name }}</strong>
            <small>{{ roleLabel(role) }}</small>
          </span>
        </div>
        <button type="button" class="mobile-account-link" @click="go('profile'); menuOpen = false">
          <span class="mobile-account-link-icon">◎</span>
          My profile
        </button>
        <button type="button" class="mobile-account-link" @click="startGuide">
          <span class="mobile-account-link-icon">▤</span>
          Quick guide
        </button>
        <button
          type="button"
          class="mobile-account-link"
          :disabled="store.loading"
          @click="store.run('load').then(() => incident && store.images(incident)).catch(() => {}); menuOpen = false"
        >
          <span class="mobile-account-link-icon">↻</span>
          {{ store.loading ? "Refreshing…" : "Refresh data" }}
        </button>
        <button type="button" class="mobile-account-link mobile-account-logout" @click="openSignOut(); menuOpen = false">
          <span class="mobile-account-link-icon">⇥</span>
          Sign out
        </button>
      </div>
      <div class="sidebar-footer">
        <div class="sidebar-footer-art" aria-hidden="true">
          <svg viewBox="0 0 180 82" fill="none">
            <path d="M18 72V48M18 55C7 53 4 45 5 37c9 1 15 6 13 18ZM18 48c0-13 7-21 18-24 2 12-5 22-18 24Z" />
            <path d="M52 72V31M52 48C37 46 33 36 35 25c12 2 20 10 17 23ZM52 35c1-16 11-25 24-27 1 15-8 25-24 27Z"/>
            <path d="M88 72V42M88 53C77 51 73 44 74 35c9 1 15 7 14 18ZM88 43c1-12 8-19 18-20 1 11-6 18-18 20Z"/>
            <path d="M0 72h180"/>
            <path d="M120 72V29M120 46c-14-2-19-11-17-22 12 2 19 10 17 22Zm0-14c1-15 10-23 22-24 1 14-7 23-22 24Z"/>
            <path d="M151 72V45M151 56c-9-1-13-7-12-15 8 1 13 6 12 15Zm0-10c1-10 7-16 16-17 1 10-5 16-16 17Z"/>
          </svg>
        </div>
        <span class="sidebar-footer-kicker">ROOTED IN COMMUNITY</span>
        <p>Small actions today.<br />Healthier forests tomorrow.</p>
        <span class="sidebar-footer-rule"></span>
        <small>ForestShield <span>·</span> Butuan</small>
      </div>
    </aside>
        <main
      class="workspace"
      :class="{ 'workspace-loading': workspaceLoading }"
      :aria-busy="workspaceLoading"
    >
      <div class="top">
        <span class="top-breadcrumb">
          ForestShield /
          {{
            nav.find(([key]) => key === page)?.[1] ||
            (page === "profile" ? "My profile" : "Incident details")
          }}
        </span>
        <Teleport to="body">
          <div class="top-account-bar" aria-label="Account controls">
            <button
              type="button"
              class="top-dock-action top-dock-profile"
              :aria-label="`My profile: ${store.user.full_name}`"
              :title="`My profile — ${store.user.full_name} (${roleLabel(role)})`"
              :aria-current="page === 'profile' ? 'page' : undefined"
              @click="go('profile')"
            >
              <ProfileAvatar :picture="store.avatar" :initials="accountInitials" />
            </button>
            <span class="top-dock-divider" aria-hidden="true"></span>
            <button type="button" class="top-dock-action" aria-label="Quick guide" title="Quick guide" @click="startGuide">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 5.5v16M8 7h8M8 11h7"/></svg>
            </button>
            <button
              type="button"
              class="top-dock-action"
              aria-label="Refresh data"
              :title="store.loading ? 'Refreshing…' : 'Refresh data'"
              :disabled="store.loading"
              @click="
                store
                  .run('load')
                  .then(() => incident && store.images(incident))
                  .catch(() => {})
              "
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.4-3"/></svg>
            </button>
            <button type="button" class="top-dock-action top-dock-signout" aria-label="Sign out" title="Sign out" @click="openSignOut">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></svg>
            </button>
          </div>
        </Teleport>
      </div>
      <WorkspaceSkeleton v-if="workspaceLoading" />
      <p v-if="store.problem" role="alert">{{ store.problem }}</p>
      <section v-if="page === 'dashboard'">
        <p class="eyebrow">ACTIVITY SUMMARY</p>
        <h1>
          {{
            role === "REPORTER"
              ? "My reports"
              : role === "FIELD_PERSONNEL"
                ? "Field assignments"
                : "Incident overview"
          }}
        </h1>
        <div class="stats">
          <div
            v-for="s in [
              ['Total reports', store.visible.length],
              [
                'Awaiting review',
                store.visible.filter((i) => i.status === 'UNDER_REVIEW').length,
              ],
              [
                'Active assignments',
                store.visible.filter((i) =>
                  ['ASSIGNED', 'IN_PROGRESS'].includes(i.status),
                ).length,
              ],
              [
                'Resolved',
                store.visible.filter((i) => i.disposition === 'RESOLVED')
                  .length,
              ],
            ]"
            :key="s[0]"
            class="panel"
          >
            <small>{{ s[0] }}</small>
            <h2>{{ s[1] }}</h2>
          </div>
        </div>
        <button
          v-if="['REPORTER', 'COORDINATOR', 'FIELD_PERSONNEL'].includes(role)"
          @click="go('submit')"
        >
          {{
            role === "REPORTER"
              ? "Submit incident"
              : role === "FIELD_PERSONNEL"
                ? "Submit field report"
                : "Log a report"
          }}
        </button>
        <h2>Recent activity</h2>
        <IncidentList :items="store.visible.slice(0, 5)" @open="open" />
      </section>
      <AccountProfile
        v-else-if="page === 'profile'"
        :recovery="store.recoveringPassword"
      />
      <Administration v-else-if="store.user.admin && page === 'users'" />
      <section
        v-else-if="
          page === 'submit' &&
          ['REPORTER', 'COORDINATOR', 'FIELD_PERSONNEL'].includes(role)
        "
      >
        <h1>Submit an incident</h1>
        <p>
          Office staff may send your title, description, any category answer and
          first photo to an AI service for review. Leave out names, contact
          details and identifiable faces.
        </p>
        <p class="intake-safety">
          For non-emergencies only. If anyone is in immediate danger, contact
          emergency services. Stay at a safe distance.
        </p>
        <p v-if="editing">
          {{ store.visible.find((i) => i.id === editing)?.reference_no }} ·
          {{
            store.visible.find((i) => i.id === editing)?.history.at(-1)?.reason
          }}
        </p>
        <form
          class="panel form"
          @submit.prevent="step === 3 ? submit() : next()"
        >
          <div class="wizard-progress">
            <span
              v-for="(stage, i) in stages"
              :class="{ current: i === step, complete: i < step }"
              >{{ i + 1 }}. {{ stage }}</span
            >
          </div>
          <div class="draft-actions">
            <small role="status">{{
              draftStatus ||
              "Your draft text saves automatically on this device. Photos stay in this tab until you submit."
            }}</small>
          </div>
          <div v-if="step === 1">
            <h2>Incident details</h2>
            <label v-if="role === 'COORDINATOR'"
              >Intake source<select v-model="intakeSource">
                <option value="PHONE">Phone</option>
                <option value="WALK_IN">Walk-in</option>
              </select></label
            ><label
              >Title<input
                v-model="form.title"
                maxlength="150"
                required /></label
            ><label
              >Category<select v-model="form.category" required>
                <option value="">Select category</option>
                <option v-for="c in categories" :value="c">
                  {{ label(c) }}
                </option>
              </select></label
            ><label
              >What did you observe?<textarea
                v-model="form.description"
                maxlength="5000"
                required
                rows="4"
              /></label
            ><label v-if="form.category && form.category !== 'OTHER'">
              {{ prompts[form.category] }}
              <input
                v-model="form.answer"
                required
                placeholder="If unsure, enter Unknown"
              /> </label
            ><ForestDateField
              v-model="form.occurred_at"
              label="When did it occur?"
              hint="Leave blank if unknown."
            />
          </div>
          <div v-if="step === 2">
            <h2>Location</h2>
            <label
              >Municipality / city<input
                v-model="form.municipality"
                required /></label
            ><small
              >Reports from outside the configured service area go to manual
              review.</small
            ><label>Barangay<input v-model="form.barangay" required /></label
            ><label>Landmark<input v-model="form.location_description" /></label
            ><button type="button" class="secondary" @click="locate">
              Use device location
            </button>
            <p class="list-intro">
              Tap the map where the incident happened. To adjust the pin, tap a
              different spot.
            </p>
            <IncidentMap
              :latitude="form.latitude"
              :longitude="form.longitude"
              editable
              @pick="
                (p) => {
                  form.latitude = p.lat;
                  form.longitude = p.lng;
                }
              "
            />
            <label class="check">
              <input
                type="checkbox"
                v-model="form.confirmed"
                :disabled="!hasMapPin"
              />
              I confirm this pin marks the incident location.
            </label>
          </div>
          <div v-if="step === 0">
            <h2>Evidence</h2>
            <EvidenceDropzone
              title="Add evidence photos"
              hint="Drag and drop up to 5 JPEG, PNG or WebP photos, 5 MB each. Optional."
              :disabled="busy || files.length >= 5"
              @files="upload"
            />
            <p class="upload-count">{{ files.length }} of 5 photos added</p>
            <div class="photos">
              <div v-for="(f, i) in files" :key="i">
                <img :src="f.url" :alt="f.name" /><button
                  type="button"
                  class="link"
                  @click="files.splice(i, 1)"
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
          <div v-if="step === 3">
            <h2>Review report</h2>
            <p>
              <strong>{{ form.title }}</strong> · {{ label(form.category) }}
            </p>
            <p>{{ form.description }}</p>
            <p>
              {{ form.barangay }}, {{ form.municipality }} · Map pin confirmed
            </p>
            <p>{{ files.length }} photo(s) attached</p>
            <p v-if="form.answer">
              {{
                form.category === "OTHER"
                  ? "Additional detail:"
                  : prompts[form.category]
              }}
              {{ form.answer }}
            </p>
          </div>
          <p v-if="error" role="alert" class="error">{{ error }}</p>
          <p v-if="notice" role="status">{{ notice }}</p>
          <div class="wizard-actions">
            <button
              v-if="step > 0"
              type="button"
              class="secondary"
              @click="
                step--;
                error = '';
              "
            >
              Back</button
            ><button
              v-if="step < 3"
              type="button"
              :disabled="busy"
              @click="next"
            >
              Continue</button
            ><button v-else :disabled="busy">
              {{ busy ? "Submitting…" : "Submit report" }}
            </button>
          </div>
        </form>
      </section>
      <section v-else-if="page === 'detail' && incident">
        <button class="link" @click="go(detailSource)">← Back</button>
        <p>{{ incident.reference_no }}</p>
        <h1>{{ incident.title }}</h1>
        <StatusBadge :status="incident.status" />
        <section class="callout" role="status">
          <h2>What happens next</h2>
          <p>
            {{
              incident.follow_up_pending
                ? "The admin will schedule another visit."
                : nextSteps[incident.status] ||
                  incident.history.at(-1)?.reason ||
                  "A coordinator will check this report."
            }}
          </p>
          <p v-if="incident.status === 'ACCEPTED'">
            Acceptance starts an investigation. A violation has yet to be
            established.
          </p>
          <button
            v-if="
              (incident.intake_by === store.user.id ||
                incident.reporter_id === store.user.id) &&
              incident.status === 'NEEDS_CORRECTION'
            "
            @click="revise"
          >
            Correct this report
          </button>
        </section>
        <button
          v-if="
            role === 'COORDINATOR' &&
            incident.status === 'ACCEPTED' &&
            detailSource !== 'accepted'
          "
          class="link"
          @click="
            open(incident, 'accepted');
            refreshQueue();
          "
        >
          Assign field reporter →
        </button>
        <button
          v-if="
            role === 'COORDINATOR' &&
            incident.status === 'UNDER_REVIEW' &&
            detailSource !== 'review'
          "
          class="link"
          @click="go('review')"
        >
          Open Review reports →
        </button>
        <div class="detailgrid">
          <div class="panel">
            <h2>Incident information</h2>
            <p>{{ incident.description }}</p>
            <p v-if="incident.answer">
              {{
                incident.category === "OTHER"
                  ? "Additional detail:"
                  : prompts[incident.category]
              }}
              {{ incident.answer }}
            </p>
            <p>
              {{ label(incident.category) }} · {{ incident.barangay }},
              {{ incident.municipality }}
            </p>
            <p>{{ incident.location_description }}</p>
            <p>{{ incident.latitude }}, {{ incident.longitude }}</p>
            <div class="photos">
              <img v-for="f in incident.photos" :src="f.url" :alt="f.name" />
            </div>
            <h2>Investigation updates</h2>
            <p v-if="!incident.updates.length">No updates yet.</p>
            <p v-for="u in incident.updates">
              {{ u.notes }}
              <small>{{ new Date(u.date).toLocaleString() }}</small>
            </p>
          </div>
          <div class="panel">
            <h2>Status history</h2>
            <div v-for="h in incident.history" class="timeline">
              <StatusBadge :status="h.status" /><small>{{
                new Date(h.date).toLocaleString()
              }}</small>
              <p
                v-if="
                  h.reason && (role !== 'REPORTER' || h.status !== 'ASSIGNED')
                "
              >
                {{ h.reason }}
              </p>
            </div>
          </div>
        </div>
        <div
          class="panel actions"
          v-if="
            role === 'COORDINATOR' &&
            detailSource === 'review' &&
            incident.status === 'UNDER_REVIEW'
          "
        >
          <h2>Review report</h2>
          <AiReview
            :key="incident.id"
            :incident="incident"
            @suggest="
              reviewReason = $event;
              reasonChoice = 'Other';
            "
          />
          <label
            >Suggested reason
            <select
              v-model="reasonChoice"
              @change="
                reviewReason = reasonChoice === 'Other' ? '' : reasonChoice
              "
            >
              <option value="">Choose a reason</option>
              <option v-for="reason in reviewReasons" :key="reason">
                {{ reason }}
              </option>
            </select>
          </label>
          <label
            >Message to reporter<textarea
              v-model="reviewReason"
              placeholder="Required for correction or rejection"
            />
          </label>
          <p v-if="error" class="error">{{ error }}</p>
          <button @click="change('ACCEPTED')">Accept for investigation</button
          ><button class="secondary" @click="change('NEEDS_CORRECTION')">
            Request correction</button
          ><button class="danger" @click="change('NOT_ACCEPTED')">
            Do not accept
          </button>
        </div>
        <div
          class="panel"
          v-if="
            role === 'COORDINATOR' &&
            detailSource === 'accepted' &&
            (incident.status === 'ACCEPTED' || incident.follow_up_pending)
          "
        >
          <h2>
            {{
              incident.follow_up_pending
                ? "Schedule follow-up"
                : "Assign field reporter"
            }}
          </h2>
          <template v-if="!incident.follow_up_pending">
            <label
              >Instructions template
              <select @change="instructions = $event.target.value">
                <option value="">Write custom instructions</option>
                <option :value="assignmentTemplates[incident.category]">
                  Use the category checklist
                </option>
              </select> </label
            ><label>
              Field Reporter
              <select
                v-model="assignee"
                :disabled="!assignableReporters.length"
              >
                <option value="">Select a Field Reporter</option>
                <option
                  v-for="u in assignableReporters"
                  :key="u.id"
                  :value="u.id"
                >
                  {{ u.full_name }}
                </option>
              </select>
            </label>
            <p v-if="!assignableReporters.length" class="callout" role="status">
              {{
                pendingReporters.length
                  ? "Waiting for first sign-in: " +
                    pendingReporters.map((u) => u.full_name).join(", ") +
                    ". Ask them to sign in with their registered email before assigning."
                  : "No Field Reporters are available. Ask an Admin to assign the Field Reporter role and have them sign in once."
              }}
            </p>
            <p v-else-if="pendingReporters.length" class="list-intro">
              Waiting for first sign-in:
              {{ pendingReporters.map((u) => u.full_name).join(", ") }}.
            </p>
            <button
              v-if="!assignableReporters.length && store.user.admin"
              class="link"
              @click="go('users')"
            >
              Open accounts</button
            ><label>Instructions<textarea v-model="instructions" /></label
          ></template>
          <div class="twocol">
            <ForestDateField
              v-model="scheduled"
              label="Scheduled visit"
            /><ForestDateField
              v-model="due"
              label="Due by"
              :min="scheduled || undefined"
            />
          </div>
          <p v-if="error" class="error">{{ error }}</p>
          <button
            :disabled="
              store.loading || (!incident.follow_up_pending && !assignee)
            "
            @click="assignTask"
          >
            {{
              incident.follow_up_pending
                ? "Save follow-up schedule"
                : "Assign incident"
            }}
          </button>
        </div>
        <FieldDirections
          v-if="
            role === 'FIELD_PERSONNEL' && incident.assignee === store.user.id
          "
          :key="incident.id"
          :incident="incident"
        /><AssignmentProgress
          v-if="incident.assignee && role !== 'REPORTER'"
          :key="incident.id"
          :incident="incident"
        /><FieldVisitHistory
          :key="incident.id"
          :incident="incident"
          :internal="role !== 'REPORTER'"
          :can-close="detailSource === 'dispositions'"
        /><FieldInvestigation
          v-if="
            role === 'FIELD_PERSONNEL' &&
            incident.assignee === store.user.id &&
            taskStatus(incident) === 'ONGOING'
          "
          :key="incident.id"
          :incident="incident"
        />
      </section>
      <section v-else-if="page === 'operations' && role !== 'REPORTER'">
        <AssignmentBoard
          :items="store.visible.filter((i) => i.assignee)"
          @open="open"
        />
      </section>
      <section v-else-if="page === 'map' && role === 'COORDINATOR'">
        <h1>Incident map</h1>
        <p>
          Explore the locations of reports. Markers are not verified
          environmental violations.
        </p>
        <IncidentMap :incidents="store.visible" @open="open" /><IncidentList
          :items="store.visible"
          @open="open"
        />
      </section>
      <section v-else>
        <h1>
          {{
            page === "review"
              ? "Review reports"
              : page === "dispositions"
                ? "Close reports"
                : page === "accepted"
                  ? "Assign reports"
                  : role === "FIELD_PERSONNEL"
                    ? "My reports and tasks"
                    : role === "COORDINATOR"
                      ? "All reports"
                      : "My reports"
          }}
        </h1>
        <p class="list-intro">
          {{
            page === "review"
              ? "Check reports that need a decision before field work can start."
              : page === "accepted"
                ? "Assign a field reporter or schedule the next visit."
                : page === "dispositions"
                  ? "Review field findings and record the final decision."
                  : "Open a report to see its status and next steps."
          }}
        </p>
        <div class="filters">
          <input
            v-model="search"
            aria-label="Search reports"
            placeholder="Search reports"
          /><select aria-label="Filter by status" v-model="filter">
            <option value="">All statuses</option>
            <option
              v-for="s in [
                'SUBMITTED',
                'UNDER_REVIEW',
                'ACCEPTED',
                'NEEDS_CORRECTION',
                'ASSIGNED',
                'IN_PROGRESS',
                'PENDING_DISPOSITION',
                'CLOSED',
                'NOT_ACCEPTED',
              ]"
              :value="s"
            >
              {{ label(s) }}
            </option>
          </select>
        </div>
        <IncidentList :items="rows" @open="open" />
      </section>
    </main>
    <Teleport to="body">
      <div
        v-if="signOutOpen"
        class="signout-overlay"
        role="presentation"
        @click.self="cancelSignOut"
        @keydown.esc="cancelSignOut"
      >
        <section
          class="signout-dialog"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="signout-title"
          aria-describedby="signout-description"
        >
          <div class="signout-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></svg>
          </div>
          <h2 id="signout-title">Are you sure you want to sign out?</h2>
          <p id="signout-description">You will need to sign in again to access your ForestShield workspace.</p>
          <div class="signout-actions">
            <button type="button" class="signout-cancel" @click="cancelSignOut">Cancel</button>
            <button type="button" class="signout-confirm" @click="confirmSignOut">Yes, sign out</button>
          </div>
        </section>
      </div>
    </Teleport>
  </div>
</template>
