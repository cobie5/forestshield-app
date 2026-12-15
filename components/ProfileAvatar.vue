<script setup>
defineProps({ picture: String, initials: String });
const failed = ref("");
</script>

<template>
  <span class="account-avatar" aria-hidden="true">
    <img
      v-if="picture && picture !== failed"
      :src="picture"
      alt=""
      @error="failed = picture"
    />
    <span v-else>{{ initials }}</span>
  </span>
</template>
