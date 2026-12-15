<script setup>
defineProps({ tagline: String });
</script>

<template>
  <div class="brand forest-brand">
    <img src="/forestshield-mark.svg" alt="" width="40" height="40" />
    <div>
      ForestShield
      <small v-if="tagline">{{ tagline }}</small>
    </div>
  </div>
</template>

<style scoped>
.forest-brand {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.forest-brand img {
  width: clamp(1.8rem, 4vw, 2.5rem);
  height: auto;
  flex: none;
}
.forest-brand small {
  text-transform: uppercase;
}
.sidebar .forest-brand {
  font-size: clamp(1.2rem, 2vw, 1.65rem);
}
</style>
