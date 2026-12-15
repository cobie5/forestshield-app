<script setup>
defineProps({ incident: Object });
defineEmits(["suggest"]);
const store = useForestStore();
const running = ref(false),
  error = ref("");
async function analyze(i) {
  running.value = true;
  error.value = "";
  try {
    await store.analyze(i);
  } catch (e) {
    error.value = e.message;
  } finally {
    running.value = false;
  }
}
</script>
<template>
  <section class="assessment">
    <h3>AI evidence check</h3>
    <p v-for="flag in incident.flags" :key="flag">{{ flag }}</p>
    <p>
      This checks the category against the title, description, any category
      answer and the first photo through Groq. It cannot confirm the event or
      location. Check for personal details before sending.
    </p>
    <button type="button" :disabled="store.loading" @click="analyze(incident)">
      {{
        running
          ? "Checking evidence…"
          : incident.ai
            ? "Run check again"
            : "Check with AI"
      }}
    </button>
    <p role="alert" v-if="error">{{ error }}</p>
    <div v-if="incident.ai" aria-live="polite">
      <h3>
        {{
          {
            consistent: "Evidence appears consistent",
            unclear: "More information needed",
            conflicting: "Possible mismatch",
          }[incident.ai.match]
        }}
      </h3>
      <small
        >{{ incident.ai.photo ? "Text and first photo" : "Text only" }} ·
        {{ new Date(incident.ai.at).toLocaleString() }}</small
      >
      <p>{{ incident.ai.summary }}</p>
      <ul>
        <li v-for="q in incident.ai.questions">{{ q }}</li>
      </ul>
      <button
        class="link"
        type="button"
        v-if="incident.ai.questions.length"
        @click="$emit('suggest', incident.ai.questions.join(' '))"
      >
        Use questions in editable reply
      </button>
    </div>
  </section>
</template>
<style scoped>
.assessment {
  background: #eef4eb;
  border-left: 4px solid #366349;
  padding: 1rem;
  flex-basis: 100%;
  margin-block: 1rem;
}
.assessment p {
  max-width: 72ch;
}
</style>
