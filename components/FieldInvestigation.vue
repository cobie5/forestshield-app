<script setup>
import { checklists, validateVisit } from "~/services/inspection";
import { label } from "~/services/catalog";
const props = defineProps({ incident: Object });
const store = useForestStore();
const error = ref(""),
  busy = ref(false),
  step = ref(0),
  notice = ref("");
const steps = ["Visit", "Assessment", "Action & evidence", "Visit outcome"];
const questions = computed(() => checklists[props.incident.category] || []);
const blank = () => ({
  visited_at: "",
  site: props.incident.location_description || props.incident.barangay || "",
  access: "",
  checks: {},
  findings: "",
  action: "",
  summary: "",
  outcome: "",
  follow_up_at: "",
  referral_to: "",
  photos: [],
});
const v = reactive(blank());
const draftKey =
  "forestshield-visit-" +
  JSON.stringify([
    store.user?.id,
    props.incident.id,
    props.incident.task_history?.[0]?.date,
    props.incident.visits?.length || 0,
  ]);
const draftError = ref("");
onMounted(() => {
  try {
    const draft = JSON.parse(localStorage.getItem(draftKey));
    if (draft) {
      Object.assign(v, blank(), draft.visit);
      step.value = Math.max(0, Math.min(3, Number(draft.step) || 0));
      notice.value = "Resume draft · Your saved answers are here.";
    }
  } catch {
    draftError.value = "The saved visit draft could not be restored.";
  }
});
watch(
  [v, step],
  () => {
    try {
      localStorage.setItem(
        draftKey,
        JSON.stringify({ visit: v, step: step.value }),
      );
      draftError.value = "";
    } catch {
      draftError.value =
        "Draft could not be saved on this device. Keep this form open.";
    }
  },
  { deep: true, flush: "sync" },
);

async function addPhotos(list, kind) {
  if (busy.value) return;
  error.value = "";
  if (
    v.photos.length + list.length > 6 ||
    list.some(
      (f) =>
        !["image/jpeg", "image/png", "image/webp"].includes(f.type) ||
        f.size > 5 * 1024 * 1024,
    )
  ) {
    error.value =
      "Use up to six JPEG, PNG or WebP images of at most 5 MB each.";
    return;
  }
  if (!list.length) return;
  busy.value = true;
  const done = store.beginActivity("Preparing field photos…");
  try {
    for (const f of list) {
      const bitmap = await createImageBitmap(f);
      try {
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        canvas
          .getContext("2d")
          .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        v.photos.push({
          name: f.name,
          kind,
          url: canvas.toDataURL("image/jpeg", 0.72),
          caption: "",
          taken_at: "",
        });
      } finally {
        bitmap.close();
      }
    }
  } catch {
    error.value = "Unable to read a photo. Try another image.";
  } finally {
    done();
    busy.value = false;
  }
}
const issues = ref({});
const formRoot = ref(null);
const stepHelp = [
  "Record when you visited, where you went and whether it was safe.",
  "Answer each question based on what you observed. Choose Not assessed if you could not check.",
  "Describe what you did and attach captioned photographs. Resolution requires both before and after evidence.",
  "Choose what happens next. The admin reviews the visit and decides the next action.",
];
function checkStage(n) {
  const e = {};
  if (n === 0) {
    if (
      !v.visited_at ||
      !Number.isFinite(Date.parse(v.visited_at)) ||
      Date.parse(v.visited_at) > Date.now()
    )
      e.visited_at = "Enter the actual visit date and time, not a future time.";
    if (!v.site.trim()) e.site = "Enter the site or nearest landmark.";
    if (!v.access) e.access = "Choose whether the site was safe to inspect.";
  }
  if (n === 1) {
    questions.value.forEach((q, i) => {
      if (!v.checks[q]) e["check-" + i] = "Choose Yes, No or Not assessed.";
    });
    if (!v.findings.trim())
      e.findings = "Describe what you observed, or why you could not inspect.";
  }
  if (n === 2) {
    if (!v.action.trim())
      e.action = "Describe the action taken, or explain why none was taken.";
    v.photos.forEach((p, i) => {
      if (!p.caption.trim())
        e["caption-" + i] = "Describe what this photo shows.";
      if (
        !p.taken_at ||
        !Number.isFinite(Date.parse(p.taken_at)) ||
        Date.parse(p.taken_at) > Date.now()
      )
        e["time-" + i] =
          "Enter the actual photo capture time, not a future time.";
    });
  }
  if (n === 3) {
    if (!v.outcome) e.outcome = "Choose the result of this visit.";
    if (v.access !== "SAFE" && v.outcome !== "COULD_NOT_ASSESS")
      e.outcome = "Choose Unsafe / blocked access.";
    if (
      v.outcome === "FOLLOW_UP" &&
      v.follow_up_at &&
      (!Number.isFinite(Date.parse(v.follow_up_at)) ||
        Date.parse(v.follow_up_at) <= Date.now())
    )
      e.follow_up_at = "Choose a future date for the next visit.";
    if (v.outcome === "REFERRAL_REQUESTED" && !v.referral_to.trim())
      e.referral_to =
        "Enter the organization that should receive the referral.";
    if (!v.summary.trim())
      e.summary =
        "Summarize the outcome for the reporter without sensitive details.";
  }
  return e;
}
async function showIssues(e, n) {
  step.value = n;
  issues.value = e;
  error.value = "";
  await nextTick();
  formRoot.value?.querySelector('[aria-invalid="true"]')?.focus();
}
function next() {
  error.value = "";
  const e = checkStage(step.value);
  if (Object.keys(e).length) {
    showIssues(e, step.value);
    return;
  }
  issues.value = {};
  step.value++;
}
async function submit() {
  error.value = "";
  for (let n = 0; n < 4; n++) {
    const e = checkStage(n);
    if (Object.keys(e).length) {
      showIssues(e, n);
      return;
    }
  }
  if (
    v.outcome === "RESOLVED" &&
    (!v.photos.some((p) => p.kind === "INSPECTION") ||
      !v.photos.some((p) => p.kind === "RESOLUTION"))
  ) {
    showIssues(
      {
        evidence:
          "To document a resolution, attach at least one inspection photo and one resolution photo.",
      },
      2,
    );
    return;
  }
  try {
    validateVisit(v, props.incident.category);
    await store.recordVisit(props.incident, v);
    Object.assign(v, blank());
    step.value = 0;
    issues.value = {};
    try {
      localStorage.removeItem(draftKey);
    } catch {}
    notice.value = "Visit recorded.";
  } catch (e) {
    error.value = e.message;
  }
}
</script>
<template>
  <section id="field-inspection" ref="formRoot" class="panel form field-form">
    <h2>Field visit</h2>
    <p class="callout" role="status" v-if="notice">
      {{ notice }} Step {{ step + 1 }} of 4
    </p>
    <p>
      Assignment instructions:
      {{
        incident.instructions ||
        "Inspect reported conditions and document findings."
      }}
    </p>
    <div class="wizard-progress">
      <span
        v-for="(s, i) in steps"
        :class="{ current: i === step, complete: i < step }"
        >{{ i + 1 }}. {{ s }}</span
      >
    </div>
    <p class="callout">Step {{ step + 1 }} of 4 · {{ stepHelp[step] }}</p>
    <p v-if="draftError" role="alert">{{ draftError }}</p>
    <div v-if="Object.keys(issues).length" class="error-box" role="alert">
      <strong>Check the following before continuing:</strong>
      <ul>
        <li v-for="(message, key) in issues" :key="key">{{ message }}</li>
      </ul>
    </div>
    <div v-if="step === 0">
      <h3>Site visit</h3>
      <ForestDateField
        label="Actual visit time"
        v-model="v.visited_at"
        :aria-invalid="!!issues.visited_at"
      /><label
        >Site / landmark<input
          v-model="v.site"
          :aria-invalid="!!issues.site" /></label
      ><label
        >Access and safety<select
          v-model="v.access"
          :aria-invalid="!!issues.access"
        >
          <option value="">Select</option>
          <option value="SAFE">Safe to inspect</option>
          <option value="UNSAFE">Unsafe</option>
          <option value="INACCESSIBLE">Blocked access</option>
        </select></label
      >
      <p class="callout">
        Do not enter unsafe sites or confront suspected offenders. For immediate
        danger, contact appropriate emergency services.
      </p>
    </div>
    <div v-if="step === 1">
      <h3>{{ label(incident.category) }} checklist</h3>
      <label v-for="(q, qi) in questions" :key="q"
        >{{ q
        }}<select v-model="v.checks[q]" :aria-invalid="!!issues['check-' + qi]">
          <option value="">Select</option>
          <option value="YES">Yes</option>
          <option value="NO">No</option>
          <option value="NOT_ASSESSED">Not assessed</option>
        </select></label
      ><label
        >Factual observations<textarea
          rows="4"
          v-model="v.findings"
          :aria-invalid="!!issues.findings"
          placeholder="Record what was actually observed or why inspection was not possible."
        />
      </label>
    </div>
    <div v-if="step === 2">
      <h3>Actions and evidence</h3>
      <label
        >Action taken / limitations<textarea
          rows="3"
          v-model="v.action"
          :aria-invalid="!!issues.action"
          placeholder="Document authorized actions or why no action was taken."
        />
      </label>
      <p v-if="issues.evidence" class="error">{{ issues.evidence }}</p>
      <div class="evidence-pair">
        <EvidenceDropzone
          title="Inspection photos"
          hint="Drag photos here or browse."
          :disabled="busy || v.photos.length >= 6"
          @files="addPhotos($event, 'INSPECTION')"
        />
        <EvidenceDropzone
          title="Resolution photos"
          hint="Add photos showing the outcome."
          :disabled="busy || v.photos.length >= 6"
          @files="addPhotos($event, 'RESOLUTION')"
        />
      </div>
      <p class="upload-count">
        {{ v.photos.length }} of 6 photos added · JPEG, PNG or WebP, up to 5 MB
        each.
      </p>
      <div class="field-evidence" v-for="(p, i) in v.photos" :key="i">
        <img :src="p.url" :alt="p.caption || p.name" />
        <div>
          <strong>{{ label(p.kind) }} · {{ p.name }}</strong
          ><ForestDateField
            label="Capture time"
            v-model="p.taken_at"
            :aria-invalid="!!issues['time-' + i]"
          /><label
            >Caption<input
              v-model="p.caption"
              :aria-invalid="!!issues['caption-' + i]"
              placeholder="What this photo shows" /></label
          ><button class="secondary" @click="v.photos.splice(i, 1)">
            Remove
          </button>
        </div>
      </div>
    </div>
    <div v-if="step === 3">
      <h3>Visit outcome</h3>
      <label
        >Visit result<select
          v-model="v.outcome"
          :aria-invalid="!!issues.outcome"
        >
          <option value="">Select</option>
          <option value="COULD_NOT_ASSESS" :disabled="v.access === 'SAFE'">
            Unsafe / blocked access
          </option>
          <option value="RESOLVED" :disabled="v.access !== 'SAFE'">
            Resolved — evidence required
          </option>
          <option :disabled="v.access !== 'SAFE'" value="FOLLOW_UP">
            Follow-up needed
          </option>
          <option :disabled="v.access !== 'SAFE'" value="REFERRAL_REQUESTED">
            Recommend referral
          </option>
          <option value="NOT_OBSERVED" :disabled="v.access !== 'SAFE'">
            Reported condition not observed — coordinator review
          </option>
        </select></label
      ><ForestDateField
        v-if="v.outcome === 'FOLLOW_UP'"
        label="Suggested follow-up date (optional)"
        v-model="v.follow_up_at"
        :aria-invalid="!!issues.follow_up_at"
      /><label v-if="v.outcome === 'REFERRAL_REQUESTED'"
        >Recommended receiving organization<input
          v-model="v.referral_to"
          :aria-invalid="!!issues.referral_to" /></label
      ><label
        >Reporter-facing summary (no personal or sensitive details)<textarea
          rows="3"
          v-model="v.summary"
          :aria-invalid="!!issues.summary"
        />
      </label>
      <p>
        Submitting creates a permanent visit record. The admin schedules
        follow-ups and makes the final decision for all other visits.
      </p>
    </div>
    <p v-if="error" role="alert" class="error-box">{{ error }}</p>
    <div class="wizard-actions">
      <button
        v-if="step > 0"
        class="secondary"
        @click="
          step--;
          error = '';
          issues = {};
        "
      >
        Back</button
      ><button v-if="step < 3" :disabled="busy" @click="next">Continue</button
      ><button v-else :disabled="busy" @click="submit">
        Submit visit record
      </button>
    </div>
  </section>
</template>
