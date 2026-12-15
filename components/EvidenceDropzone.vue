<script setup>
const props = defineProps({
  title: { type: String, required: true },
  hint: { type: String, required: true },
  disabled: Boolean,
});
const emit = defineEmits(["files"]);
const picker = ref(null);
const dragDepth = ref(0);
function receive(event) {
  dragDepth.value = 0;
  if (props.disabled) return;
  const files = Array.from(event.dataTransfer.files);
  if (files.length) emit("files", files);
}
function choose(event) {
  const files = Array.from(event.target.files);
  event.target.value = "";
  if (files.length) emit("files", files);
}
</script>

<template>
  <div
    class="evidence-drop"
    :class="{ 'is-dragging': dragDepth > 0 }"
    @dragenter.prevent="!disabled && dragDepth++"
    @dragover.prevent
    @dragleave.prevent="dragDepth = Math.max(0, dragDepth - 1)"
    @drop.prevent="receive"
  >
    <button
      type="button"
      class="evidence-picker"
      :disabled="disabled"
      @click="picker.click()"
    >
      <span class="upload-symbol" aria-hidden="true">↑</span>
      <span class="upload-copy">
        <strong>{{ title }}</strong>
        <small>{{ hint }}</small>
      </span>
      <span class="browse-label">{{
        dragDepth ? "Drop photos" : "Browse photos"
      }}</span>
    </button>
    <input
      ref="picker"
      hidden
      type="file"
      accept="image/jpeg,image/png,image/webp"
      multiple
      :disabled="disabled"
      @change="choose"
    />
  </div>
</template>
