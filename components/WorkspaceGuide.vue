<script setup>
const props = defineProps({ role: { type: String, required: true } });
const emit = defineEmits(["finish", "target", "select"]);
const card = ref(null);
const step = ref(0);
const placement = ref("below");
const position = ref({});
const positioned = ref(false);
let frame;

const guides = {
  REPORTER: [
    {
      page: "submit",
      label: "Submit incident",
      tip: "Describe what happened, tap the map to pin it, then submit.",
    },
    {
      page: "reports",
      label: "My reports",
      tip: "Track your reports here and make corrections if requested.",
    },
  ],
  FIELD_PERSONNEL: [
    {
      page: "operations",
      label: "My tasks",
      tip: "Open an assignment, accept it, then record what you find on your visit.",
    },
    {
      page: "reports",
      label: "My reports and tasks",
      tip: "Check updates on your reports and field assignments.",
    },
  ],
  COORDINATOR: [
    {
      page: "review",
      label: "Review reports",
      tip: "Read the evidence and decide whether the report needs a field visit.",
    },
    {
      page: "accepted",
      label: "Assign reports",
      tip: "Choose a Field Reporter and set the visit schedule.",
    },
    {
      page: "dispositions",
      label: "Close reports",
      tip: "Review the field findings and record the final decision.",
    },
  ],
  ADMIN: [
    {
      page: "users",
      label: "Accounts and area",
      tip: "Manage account roles and your office’s coverage area here.",
    },
  ],
};

const guide = computed(() => guides[props.role] || guides.COORDINATOR);
const item = computed(() => guide.value[step.value] || guide.value[0]);
const last = computed(() => step.value === guide.value.length - 1);
const targetElement = () =>
  document.querySelector(
    `#forest-nav [data-guide-target="${item.value.page}"]`,
  );
const clamp = (value, min, max) =>
  Math.max(min, Math.min(value, Math.max(min, max)));

function positionCard() {
  const target = targetElement();
  const element = card.value;
  if (!target || !element) return;
  const rect = target.getBoundingClientRect();
  const width = element.offsetWidth;
  const height = element.offsetHeight;
  const gutter = 12;
  const gap = 14;
  const rightSide =
    window.innerWidth > 900 &&
    rect.right + width + gap + gutter <= window.innerWidth;
  let left;
  let top;
  let arrow;

  if (rightSide) {
    placement.value = "right";
    left = rect.right + gap;
    top = clamp(
      rect.top + (rect.height - height) / 2,
      gutter,
      window.innerHeight - height - gutter,
    );
    arrow = clamp(rect.top + rect.height / 2 - top, 14, height - 14);
  } else {
    left = clamp(
      rect.left + (rect.width - width) / 2,
      gutter,
      window.innerWidth - width - gutter,
    );
    const above =
      window.innerHeight - rect.bottom < height + gap + gutter &&
      rect.top >= height + gap + gutter;
    placement.value = above ? "above" : "below";
    top = clamp(
      above ? rect.top - height - gap : rect.bottom + gap,
      gutter,
      window.innerHeight - height - gutter,
    );
    arrow = clamp(rect.left + rect.width / 2 - left, 14, width - 14);
  }
  position.value = {
    left: `${left}px`,
    top: `${top}px`,
    "--guide-arrow": `${arrow}px`,
  };
  positioned.value = true;
}
function schedulePosition() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(positionCard);
}
async function pointToCurrent() {
  positioned.value = false;
  emit("target", item.value.page);
  await nextTick();
  targetElement()?.scrollIntoView({ block: "nearest", inline: "nearest" });
  schedulePosition();
}
function advance() {
  if (last.value) emit("finish");
  else step.value++;
}
function escape(event) {
  if (event.key === "Escape") emit("finish");
}
defineExpose({ advance });
watch(
  () => props.role,
  () => (step.value = 0),
);
watch(item, pointToCurrent, { flush: "post" });
onMounted(() => {
  window.addEventListener("resize", schedulePosition);
  window.addEventListener("scroll", schedulePosition, true);
  window.addEventListener("keydown", escape);
  pointToCurrent();
});
onBeforeUnmount(() => {
  cancelAnimationFrame(frame);
  window.removeEventListener("resize", schedulePosition);
  window.removeEventListener("scroll", schedulePosition, true);
  window.removeEventListener("keydown", escape);
});
</script>

<template>
  <Teleport to="body">
    <section
      ref="card"
      class="guide-tip"
      :data-placement="placement"
      :style="position"
      :class="{ 'guide-visible': positioned }"
      aria-label="Quick guide"
    >
      <div class="guide-tip-top">
        <small>Quick guide · {{ step + 1 }} of {{ guide.length }}</small>
        <button
          type="button"
          class="link guide-close"
          aria-label="Close quick guide"
          @click="emit('finish')"
        >
          ×
        </button>
      </div>
      <div aria-live="polite">
        <h2>Tap {{ item.label }}</h2>
        <p>{{ item.tip }}</p>
      </div>
      <div class="guide-tip-actions">
        <button
          type="button"
          class="link"
          @click="step ? step-- : emit('finish')"
        >
          {{ step ? "Back" : "Skip" }}
        </button>
        <button
          type="button"
          :aria-label="'Open ' + item.label + ' and continue guide'"
          @click="emit('select', item.page)"
        >
          Open →
        </button>
      </div>
    </section>
  </Teleport>
</template>

<style scoped>
.guide-tip {
  position: fixed;
  z-index: 1900;
  visibility: hidden;
  width: min(calc(100vw - 1.5rem), 19rem);
  padding: 0.6rem 0.8rem 0.75rem;
  border: 1px solid #c5dac7;
  border-radius: 0.85rem;
  background: #fbfdf8;
  color: #173a2f;
  box-shadow: 0 12px 36px #102f2833;
}
.guide-visible {
  visibility: visible;
}
.guide-tip::before {
  content: "";
  position: absolute;
  left: var(--guide-arrow, 2rem);
  width: 0.7rem;
  height: 0.7rem;
  box-sizing: border-box;
  background: #fbfdf8;
  transform: translateX(-50%) rotate(45deg);
}
.guide-tip[data-placement="below"]::before {
  top: -0.42rem;
  border-top: 1px solid #c5dac7;
  border-left: 1px solid #c5dac7;
}
.guide-tip[data-placement="above"]::before {
  bottom: -0.42rem;
  border-bottom: 1px solid #c5dac7;
  border-right: 1px solid #c5dac7;
}
.guide-tip[data-placement="right"]::before {
  left: -0.42rem;
  top: var(--guide-arrow);
  transform: translateY(-50%) rotate(45deg);
  border-left: 1px solid #c5dac7;
  border-bottom: 1px solid #c5dac7;
}
.guide-tip-top,
.guide-tip-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
}
.guide-tip-top small {
  color: #4b6356;
  font-weight: 700;
}
.guide-tip h2 {
  font-size: 1rem;
  margin: 0;
}
.guide-tip p {
  margin: 0.3rem 0 0.45rem;
  line-height: 1.4;
  font-size: 0.88rem;
}
.guide-tip .guide-close {
  padding: 0;
  min-width: 44px;
  font-size: 1.3rem;
}
.guide-tip .guide-tip-actions button {
  margin: 0;
}
</style>
