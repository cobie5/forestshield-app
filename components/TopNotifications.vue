<script setup>
const store = useForestStore();
</script>

<template>
  <div class="top-notifications" aria-label="Notifications">
    <TransitionGroup name="notice-pop">
      <div
        v-for="notice in store.notifications"
        :key="notice.id"
        class="notice-toast"
        :class="'notice-' + notice.type"
      >
        <span class="notice-mark" aria-hidden="true">{{
          notice.type === "success" ? "✓" : notice.type === "error" ? "!" : "i"
        }}</span>
        <p :role="notice.type === 'error' ? 'alert' : 'status'">
          {{ notice.message }}
        </p>
        <button
          type="button"
          aria-label="Dismiss notification"
          @click="store.dismissNotification(notice.id)"
        >
          ×
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.top-notifications {
  position: fixed;
  z-index: 2100;
  top: max(0.75rem, env(safe-area-inset-top));
  left: 50%;
  transform: translateX(-50%);
  width: min(calc(100% - 1.5rem), 28rem);
  display: grid;
  gap: 0.45rem;
  pointer-events: none;
}
.notice-toast {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.55rem;
  padding: 0.4rem 0.55rem 0.4rem 0.7rem;
  color: #193d31;
  background: #f6fbf5;
  border: 1px solid #abc6ae;
  border-inline-start: 4px solid #397655;
  border-radius: 0.65rem;
  box-shadow: 0 5px 18px #102f2826;
  pointer-events: auto;
}
.notice-toast p {
  margin: 0;
  line-height: 1.35;
  font-size: 0.9rem;
  overflow-wrap: anywhere;
}
.notice-mark {
  display: grid;
  place-items: center;
  width: 1.45rem;
  height: 1.45rem;
  border-radius: 50%;
  background: #dcebd9;
  font-weight: 700;
}
.notice-error {
  background: #fff6f3;
  color: #702a20;
  border-color: #c87c70;
}
.notice-error .notice-mark {
  background: #f3d7d2;
}
.notice-toast button {
  color: inherit;
  background: transparent;
  min-width: 44px;
  min-height: 44px;
  padding: 0;
  font-size: 1.2rem;
}
.notice-toast button:hover {
  background: #163c2814;
}
.notice-pop-enter-active,
.notice-pop-leave-active {
  transition:
    opacity 160ms ease,
    transform 160ms ease;
}
.notice-pop-enter-from,
.notice-pop-leave-to {
  opacity: 0;
  transform: translateY(-0.45rem);
}
@media (prefers-reduced-motion: reduce) {
  .notice-pop-enter-active,
  .notice-pop-leave-active {
    transition: none;
  }
}
</style>
