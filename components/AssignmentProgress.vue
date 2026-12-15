<script setup>
import {
  taskStatus,
  taskTransitions,
  overdue,
  taskGuide,
  coordinatorPending,
} from "~/services/assignment";
import { label } from "~/services/catalog";
const props = defineProps({ incident: Object });
const store = useForestStore();
const reason = ref(""),
  detail = ref(""),
  error = ref(""),
  notice = ref(""),
  pausing = ref(false),
  reasonInput = ref(null);
const status = computed(() => taskStatus(props.incident));
const guide = computed(() => taskGuide[status.value]);
const waiting = computed(
  () => props.incident.follow_up_pending || coordinatorPending(props.incident),
);
const canAct = computed(
  () =>
    store.user.role === "FIELD_PERSONNEL" &&
    props.incident.assignee === store.user.id,
);
const fmt = (d) => (d ? new Date(d).toLocaleString() : "Not set");
const lastHold = computed(() =>
  [...(props.incident.task_history || [])]
    .reverse()
    .find((h) => h.status === "ON_HOLD"),
);
const reasons = [
  "Unsafe site or weather",
  "Site inaccessible",
  "Waiting for equipment or assistance",
  "Follow-up visit needed",
  "Other",
];
async function change(next, note = "") {
  try {
    await store.taskChange(props.incident, next, note);
    reason.value = "";
    detail.value = "";
    error.value = "";
    pausing.value = false;
    notice.value =
      next === "ACKNOWLEDGED"
        ? "Assignment accepted. Start when you are ready."
        : next === "ONGOING"
          ? "Investigation is ongoing. Complete the inspection form below."
          : "Investigation paused. The case remains open.";
  } catch (e) {
    error.value = e.message;
  }
}
function pause() {
  if (!reason.value) {
    error.value = "Select why you need to pause.";
    reasonInput.value?.focus();
    return;
  }
  if (!detail.value.trim()) {
    error.value =
      "Explain what is blocking work and what needs to happen next.";
    return;
  }
  change("ON_HOLD", `${reason.value}: ${detail.value.trim()}`);
}
function jump() {
  document
    .getElementById("field-inspection")
    ?.scrollIntoView({ behavior: "smooth", block: "start" });
}
</script>
<template>
  <section class="panel assignment-guide">
    <h2>{{ guide.title }}</h2>
    <p>
      {{
        waiting
          ? "Your findings have been submitted. The admin must decide the next action."
          : guide.description
      }}
    </p>
    <ol class="task-steps" aria-label="Assignment progress">
      <li
        v-for="(s, n) in ['PENDING', 'ACKNOWLEDGED', 'ONGOING', 'COMPLETED']"
        :key="s"
        :class="{
          current: s === status || (s === 'ONGOING' && status === 'ON_HOLD'),
          complete:
            ['PENDING', 'ACKNOWLEDGED', 'ONGOING', 'COMPLETED'].indexOf(
              status,
            ) > n,
        }"
        :aria-current="s === status ? 'step' : undefined"
      >
        {{ ["Assigned", "Accepted", "Investigation", "Completed"][n] }}
      </li>
    </ol>
    <p>
      Assigned to:
      <strong>{{
        store.users.find((u) => u.id === incident.assignee)?.full_name ||
        "Field Reporter"
      }}</strong>
    </p>
    <p>
      Scheduled: {{ fmt(incident.scheduled_at) }} · Due:
      {{ fmt(incident.due_at) }}
      <strong v-if="overdue(incident)" class="error">Overdue</strong>
    </p>
    <p>
      <strong>Instructions:</strong>
      {{
        incident.instructions ||
        "Inspect the reported condition and document findings."
      }}
    </p>
    <div
      v-if="
        status === 'ON_HOLD' &&
        !incident.follow_up_pending &&
        incident.status !== 'PENDING_DISPOSITION'
      "
      class="callout"
    >
      <strong>{{
        waiting ? "Awaiting coordinator decision" : "Why work is paused"
      }}</strong>
      <p>{{ lastHold?.reason || "No reason recorded." }}</p>
      <p v-if="incident.visits?.at(-1)?.outcome === 'FOLLOW_UP'">
        Next visit: {{ fmt(incident.scheduled_at) }}
      </p>
      <small>{{
        waiting
          ? "Do not resume until the admin determines the disposition."
          : "Resume only when it is safe and the obstacle has been addressed."
      }}</small>
    </div>
    <div v-if="canAct && !waiting" class="task-actions">
      <button v-if="status === 'PENDING'" @click="change('ACKNOWLEDGED')">
        Accept assignment</button
      ><button v-if="status === 'ACKNOWLEDGED'" @click="change('ONGOING')">
        Start investigation</button
      ><button
        v-if="
          status === 'ON_HOLD' &&
          !incident.follow_up_pending &&
          incident.status !== 'PENDING_DISPOSITION'
        "
        @click="change('ONGOING')"
      >
        Resume investigation</button
      ><button v-if="status === 'ONGOING'" @click="jump">
        Go to visit form ↓</button
      ><button
        v-if="['ACKNOWLEDGED', 'ONGOING'].includes(status) && !pausing"
        class="secondary"
        @click="
          pausing = true;
          error = '';
        "
      >
        Pause work
      </button>
    </div>
    <form v-if="pausing" class="pause-form" @submit.prevent="pause">
      <h3>Pause this assignment?</h3>
      <p>
        The incident stays open. Your coordinator will see the reason. Resume
        when the obstacle is addressed.
      </p>
      <label
        >Reason for pausing (required)<select
          ref="reasonInput"
          v-model="reason"
          :aria-invalid="!!error && !reason"
        >
          <option value="">Choose a reason</option>
          <option v-for="r in reasons" :key="r">{{ r }}</option>
        </select></label
      ><label
        >What is blocking work? (required)<textarea
          v-model="detail"
          rows="3"
          placeholder="Example: Trail flooded. Return when water recedes."
          :aria-invalid="!!error && !detail.trim()"
        />
      </label>
      <div class="task-actions">
        <button type="submit">Confirm pause</button
        ><button
          type="button"
          class="secondary"
          @click="
            pausing = false;
            error = '';
          "
        >
          Cancel
        </button>
      </div>
    </form>
    <p v-if="error" class="error-box" role="alert">{{ error }}</p>
    <p v-if="notice && !waiting" role="status" class="callout">{{ notice }}</p>
    <details>
      <summary>
        Assignment activity ({{ incident.task_history?.length || 0 }})
      </summary>
      <p v-if="!incident.task_history?.length">No recorded task activity.</p>
      <div v-for="(h, n) in incident.task_history" :key="n" class="timeline">
        <strong>{{ label(h.status) }}</strong> · {{ fmt(h.date) }}
        <p>{{ h.reason }}</p>
      </div>
    </details>
    <small>The admin closes the case after reviewing the findings.</small>
  </section>
</template>
