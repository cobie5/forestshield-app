<script setup>
import { passwordRules } from "~/services/password";
defineProps({ password: { type: String, default: "" } });
</script>

<template>
  <ul class="password-rules" aria-label="Password requirements">
    <li
      v-for="rule in passwordRules"
      :key="rule.label"
      :class="{ met: rule.test(password) }"
    >
      <span aria-hidden="true">{{ rule.test(password) ? "✓" : "○" }}</span>
      {{ rule.label }}
      <span class="sr-only">{{
        rule.test(password) ? " met" : " required"
      }}</span>
    </li>
  </ul>
</template>
