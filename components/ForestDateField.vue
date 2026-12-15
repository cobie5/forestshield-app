<script setup>
defineOptions({ inheritAttrs: false });
defineProps({
  label: { type: String, required: true },
  hint: String,
  dateOnly: Boolean,
});
const value = defineModel({ type: String, default: "" });
const id = useId();
</script>

<template>
  <div class="forest-date">
    <label :for="id">{{ label }}</label>
    <small v-if="hint" :id="id + '-hint'">{{ hint }}</small>
    <div class="date-control">
      <input
        :id="id"
        v-model="value"
        :type="dateOnly ? 'date' : 'datetime-local'"
        :aria-describedby="hint ? id + '-hint' : undefined"
        v-bind="$attrs"
      />
    </div>
  </div>
</template>
