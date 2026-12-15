<script setup>
import { label } from "~/services/catalog";
defineProps({ status: String });
</script>
<template>
  <span class="badge" :class="status?.toLowerCase()">{{ label(status) }}</span>
</template>
