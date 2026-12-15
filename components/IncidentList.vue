<script setup>
import { label } from "~/services/catalog";
defineProps({ items: Array });
defineEmits(["open"]);
</script>
<template>
  <div class="panel list">
    <p v-if="!items.length">No incidents found.</p>
    <button
      v-for="i in items"
      :key="i.id"
      class="incidentrow"
      @click="$emit('open', i)"
    >
      <div>
        <small>{{ i.reference_no }} · {{ label(i.category) }}</small
        ><strong>{{ i.title }}</strong
        ><small>{{ i.barangay }}, {{ i.municipality }}</small>
      </div>
      <span v-if="i.follow_up_pending" class="badge">Follow-up needed</span
      ><StatusBadge v-else :status="i.status" /><span>→</span>
    </button>
  </div>
</template>
