<script setup>
import { roleLabel } from "~/services/catalog";
const store = useForestStore();
const email = ref("");
const name = ref(""),
  role = ref("FIELD_PERSONNEL"),
  message = ref("");
const roleGroups = computed(() =>
  ["Admin", "Field Reporter", "Reporter"].map((label) => ({
    label,
    members: store.users.filter((member) => roleLabel(member.role) === label),
  })),
);
const area = reactive({ ...store.area });
async function save(account) {
  try {
    if (account) {
      if (!name.value.trim()) throw Error("Enter a display name.");
      await store.provision(name.value.trim(), role.value, email.value);
      email.value = "";
      name.value = "";
    } else await store.configure({ ...area });
    message.value = account
      ? "Role saved. The user must sign in with this verified email and refresh."
      : "Coverage saved for future reports.";
  } catch (e) {
    message.value = e.message;
  }
}
</script>
<template>
  <h1>Accounts and area</h1>
  <p role="status" v-if="message">{{ message }}</p>
  <section class="panel account-directory" aria-labelledby="members-title">
    <h2 id="members-title">People and roles</h2>
    <div class="member-groups">
      <section
        v-for="group in roleGroups"
        :key="group.label"
        class="member-group"
      >
        <h3>
          {{
            group.label === "Field Reporter"
              ? "Field Reporters"
              : group.label + "s"
          }}
          <span class="role-count">{{ group.members.length }}</span>
        </h3>
        <p v-if="!group.members.length" class="member-note">No accounts yet.</p>
        <ul v-else class="members">
          <li
            v-for="member in group.members"
            :key="member.email"
            class="member"
          >
            <div class="member-identity">
              <strong>{{ member.full_name }}</strong>
              <small>{{ member.email }}</small>
              <small v-if="!member.id">Waiting for first sign-in</small>
              <small v-if="member.role === 'COORDINATOR'"
                >Report management access</small
              >
            </div>
            <span class="member-role" :data-role="group.label">{{
              group.label
            }}</span>
          </li>
        </ul>
      </section>
    </div>
  </section>
  <form class="panel" @submit.prevent="save(true)">
    <h2>Assign a role</h2>
    <p>
      New users start as Reporters. Use their sign-in email to assign them as a
      Field Reporter or Reporter.
    </p>
    <label>Email address<input required type="email" v-model="email" /></label>
    <label>Display name<input required v-model="name" /></label>
    <label
      >Role<select v-model="role">
        <option value="FIELD_PERSONNEL">Field Reporter</option>
        <option value="REPORTER">Reporter</option>
      </select></label
    >
    <button :disabled="store.loading">Save role</button>
  </form>
  <form class="panel" @submit.prevent="save(false)">
    <h2>Service area</h2>
    <p>Set the center and radius used to screen new reports.</p>
    <label
      >City or municipality<input required v-model.trim="area.name"
    /></label>
    <label
      >Center latitude<input
        type="number"
        required
        min="-90"
        max="90"
        step="any"
        v-model.number="area.latitude"
    /></label>
    <label
      >Center longitude<input
        type="number"
        required
        min="-180"
        max="180"
        step="any"
        v-model.number="area.longitude"
    /></label>
    <label
      >Radius in kilometers<input
        type="number"
        required
        min="1"
        step="any"
        v-model.number="area.radius"
    /></label>
    <button :disabled="store.loading">Save area</button>
  </form>
</template>
