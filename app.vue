<script setup>
const store = useForestStore();
const route = useRoute();
const router = useRouter();
const routePending = ref(false);
router.beforeEach((to, from) => {
  routePending.value = to.fullPath !== from.fullPath;
});
router.afterEach(() => {
  routePending.value = false;
});
router.onError(() => {
  routePending.value = false;
});
const message = computed(() => {
  const activity = store.activities.at(-1);
  if (routePending.value) return "Opening ForestShield…";
  if (store.initializing && route.path === "/")
    return activity?.label || "Opening ForestShield…";
  if (!store.user || activity?.label?.startsWith("Signing out"))
    return activity?.label || "";
  return "";
});
</script>

<template>
  <NuxtPage />
  <TopNotifications />
  <div
    class="activity-status"
    role="status"
    aria-live="polite"
    aria-atomic="true"
  >
    <div v-if="message" class="activity-backdrop">
      <div class="activity-card">
        <span class="loading-tree" aria-hidden="true">
          <span class="tree-ground"></span>
          <span class="tree-trunk"></span>
          <span class="tree-crown tree-crown-base"></span>
          <span class="tree-crown tree-crown-middle"></span>
          <span class="tree-crown tree-crown-top"></span>
        </span>
        <p class="activity-message">{{ message }}</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.activity-status {
  position: fixed;
  inset: 0;
  z-index: 2000;
  pointer-events: none;
}
.activity-backdrop {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: #fff;
}
.activity-card {
  display: grid;
  place-items: center;
}
.activity-message {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.loading-tree {
  position: relative;
  display: inline-block;
  font-size: 1.5rem;
  width: 2.35em;
  height: 2.16em;
}
.loading-tree span {
  position: absolute;
  left: 50%;
  translate: -50% 0;
  transform-origin: center bottom;
}
.tree-ground {
  bottom: 0;
  width: 1.95em;
  height: 0.12em;
  border-radius: 50%;
  background: #ad8649;
}
.tree-trunk {
  bottom: 0.12em;
  width: 0.18em;
  height: 1.15em;
  border-radius: 0.12em;
  background: #83583b;
  animation: tree-grow 2s ease-in-out infinite;
}
.tree-crown {
  height: 0.86em;
  clip-path: polygon(50% 0, 100% 100%, 0 100%);
  animation: canopy-grow 2s ease-in-out infinite;
}
.tree-crown-base {
  bottom: 0.43em;
  width: 1.65em;
  background: #24553d;
}
.tree-crown-middle {
  bottom: 0.78em;
  width: 1.36em;
  background: #387448;
  animation-delay: 0.08s;
}
.tree-crown-top {
  bottom: 1.13em;
  width: 1.08em;
  background: #559159;
  animation-delay: 0.16s;
}
@keyframes tree-grow {
  0% {
    transform: scaleY(0.12);
  }
  43%,
  83% {
    transform: scaleY(1);
  }
  100% {
    transform: scaleY(0.12);
  }
}
@keyframes canopy-grow {
  0%,
  10% {
    transform: translateY(0.65em) scale(0.1);
    opacity: 0;
  }
  50%,
  83% {
    transform: translateY(0) scale(1);
    opacity: 1;
  }
  100% {
    transform: translateY(0.65em) scale(0.1);
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .loading-tree span {
    animation: none;
  }
}
</style>
