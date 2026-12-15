<script setup>
import { label } from "~/services/catalog";
defineProps({ incident: Object, internal: Boolean, canClose: Boolean });
const store = useForestStore();
const disposition = ref("");
const dispositions = [
  "RESOLVED",
  "REFERRED",
  "CLOSED_UNSUBSTANTIATED",
  "UNABLE_TO_LOCATE",
  "INSUFFICIENT_EVIDENCE",
];
const reason = ref(""),
  error = ref("");
async function close(i, status) {
  try {
    await store.disposition(i, status, reason.value);
    error.value = "";
    reason.value = "";
  } catch (e) {
    error.value = e.message;
  }
}
</script>
<template>
  <section class="panel" v-if="incident.visits?.length">
    <h2>Field inspection history</h2>
    <article class="visit-record" v-for="(v, i) in incident.visits" :key="v.id">
      <p>Visit {{ i + 1 }} · {{ new Date(v.visited_at).toLocaleString() }}</p>
      <StatusBadge :status="v.outcome" />
      <p>{{ v.summary }}</p>
      <p v-if="v.follow_up_at">
        Suggested follow-up: {{ new Date(v.follow_up_at).toLocaleString() }}
      </p>
      <template v-if="internal"
        ><p>
          Officer: {{ v.author_name }} · Recorded
          {{ new Date(v.recorded_at).toLocaleString() }}
        </p>
        <p>Site: {{ v.site }} · {{ label(v.access) }}</p>
        <details>
          <summary>Assessment and actions</summary>
          <dl>
            <template v-for="(answer, q) in v.checks" :key="q"
              ><dt>{{ q }}</dt>
              <dd>{{ label(answer) }}</dd></template
            >
          </dl>
          <p><strong>Observations:</strong> {{ v.findings }}</p>
          <p><strong>Action:</strong> {{ v.action }}</p>
          <p v-if="v.referral_to">Recommended referral: {{ v.referral_to }}</p>
        </details>
        <div class="visit-evidence">
          <figure v-for="p in v.photos" :key="p.id">
            <img
              v-if="p.url && !p.loadFailed"
              :src="p.url"
              :alt="p.caption"
              @error="
                p.loadFailed = true;
                p.url = undefined;
              "
            />
            <div v-else class="photo-placeholder">
              <span role="status">{{
                p.loading ? "Loading photo…" : "Photo unavailable"
              }}</span>
              <button
                v-if="!p.loading"
                type="button"
                class="link"
                @click="store.images(incident)"
              >
                Retry photos
              </button>
            </div>
            <figcaption>
              {{ label(p.kind) }} · {{ p.caption
              }}<small>{{ new Date(p.taken_at).toLocaleString() }}</small>
            </figcaption>
          </figure>
        </div></template
      >
    </article>
    <form
      v-if="
        canClose &&
        store.user?.role === 'COORDINATOR' &&
        incident.status === 'PENDING_DISPOSITION'
      "
      @submit.prevent="close(incident, disposition)"
    >
      <h3>Close report</h3>
      <label
        >Final disposition<select v-model="disposition" required>
          <option value="">Choose outcome</option>
          <option v-for="code in dispositions" :key="code" :value="code">
            {{ label(code) }}
          </option>
        </select></label
      >
      <label>Decision reason<textarea v-model="reason" required /></label>
      <p v-if="error" role="alert">{{ error }}</p>
      <button>Close incident</button>
    </form>
    <p v-if="incident.disposition">
      Final disposition · {{ label(incident.disposition) }}
    </p>
  </section>
</template>
