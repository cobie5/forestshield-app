<script setup>
import { taskStatuses, taskStatus, overdue } from "~/services/assignment";
import { label } from "~/services/catalog";
const props = defineProps({ items: Array });
defineEmits(["open"]);
const store = useForestStore();
const person = ref(""),
  day = ref(""),
  late = ref(false);
const rows = computed(() =>
  props.items.filter(
    (i) =>
      (!person.value || i.assignee === person.value) &&
      (!day.value || i.scheduled_at?.slice(0, 10) === day.value) &&
      (!late.value || overdue(i)),
  ),
);
const fmt = (d) => (d ? new Date(d).toLocaleString() : "Not set");
</script>
<template>
  <h1>
    {{ store.user.role === "COORDINATOR" ? "Field tasks" : "My tasks" }}
  </h1>
  <p>
    Track who is responsible, when work is scheduled and whether it has started.
  </p>
  <div class="filters task-filters">
    <label v-if="store.user.role === 'COORDINATOR'"
      >Field Reporter<select v-model="person">
        <option value="">All Field Reporters</option>
        <option
          v-for="u in store.users.filter(
            (u) =>
              u.role === 'FIELD_PERSONNEL' &&
              u.office === store.user.office &&
              u.id,
          )"
          :key="u.id"
          :value="u.id"
        >
          {{ u.full_name }}
        </option>
      </select></label
    ><ForestDateField v-model="day" label="Scheduled date" date-only /><label
      class="check"
      ><input type="checkbox" v-model="late" />Overdue only</label
    >
  </div>
  <p v-if="!rows.length">No assignments match this view.</p>
  <div class="task-board">
    <section
      v-for="status in taskStatuses.filter((s) =>
        rows.some((i) => taskStatus(i) === s),
      )"
      :key="status"
      class="task-lane"
    >
      <h3>
        {{ label(status) }}
        <span>{{ rows.filter((i) => taskStatus(i) === status).length }}</span>
      </h3>
      <div class="task-cards">
        <article
          v-for="i in rows.filter((i) => taskStatus(i) === status)"
          :key="i.id"
          class="task-card"
        >
          <small>{{ i.reference_no }}</small>
          <h4>{{ i.title }}</h4>
          <p>
            {{
              store.users.find((u) => u.id === i.assignee)?.full_name ||
              "Field Reporter"
            }}
          </p>
          <small>{{ i.barangay }}, {{ i.municipality }}</small>
          <p>
            Scheduled: {{ fmt(i.scheduled_at) }}<br />Due: {{ fmt(i.due_at) }}
          </p>
          <strong v-if="overdue(i)" class="error">Overdue</strong>
          <p v-if="i.task_history?.at(-1)?.reason">
            {{ i.task_history.at(-1).reason }}
          </p>
          <button class="secondary" @click="$emit('open', i)">
            View assignment
          </button>
        </article>
      </div>
    </section>
  </div>
</template>
