<script setup>
import { auth } from "~/stores/forest";
import { validPassword } from "~/services/password";
import { roleLabel } from "~/services/catalog";
const props = defineProps({ recovery: Boolean });

const store = useForestStore();
const name = ref(store.user.full_name);
const password = ref("");
const repeat = ref("");
const code = ref("");
const needsCode = ref(false);
const show = ref(false);
const busy = ref(false);
const nameMessage = ref("");
const nameError = ref("");
const passwordMessage = ref("");
const passwordError = ref("");

const photoInput = ref(null);
const photoBusy = ref(false);
const photoMessage = ref("");
const photoError = ref("");
const initials = computed(() =>
  store.user.full_name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join(""),
);

async function updatePhoto(file) {
  if (photoBusy.value || store.avatarLoading) return;
  photoMessage.value = photoError.value = "";
  if (
    file &&
    (!["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 5 * 1024 * 1024)
  ) {
    photoError.value = "Choose a JPEG, PNG, or WebP photo up to 5 MB.";
    return;
  }
  photoBusy.value = true;
  const done = store.beginActivity(
    file ? "Saving profile photo…" : "Removing profile photo…",
  );
  try {
    let picture = null;
    if (file) {
      const bitmap = await createImageBitmap(file);
      try {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 128;
        const context = canvas.getContext("2d");
        const crop = Math.min(bitmap.width, bitmap.height);
        context.fillStyle = "#edf4ed";
        context.fillRect(0, 0, 128, 128);
        context.drawImage(
          bitmap,
          (bitmap.width - crop) / 2,
          (bitmap.height - crop) / 2,
          crop,
          crop,
          0,
          0,
          128,
          128,
        );
        picture = canvas.toDataURL("image/jpeg", 0.78);
      } finally {
        bitmap.close();
      }
    }
    await store.saveAvatar(picture);
    photoMessage.value = file
      ? "Profile photo saved."
      : "Profile photo removed.";
    store.notify(photoMessage.value);
  } catch (error) {
    photoError.value = error.message || "Could not save the profile photo.";
    store.notify(photoError.value, "error");
  } finally {
    done();
    photoBusy.value = false;
  }
}

function choosePhoto(event) {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (file) void updatePhoto(file);
}

async function saveName() {
  if (busy.value) return;
  nameMessage.value = nameError.value = "";
  const value = name.value.trim();
  if (value.length < 2 || value.length > 80) {
    nameError.value = "Enter a display name with 2 to 80 characters.";
    return;
  }
  busy.value = true;
  const done = store.beginActivity("Saving your profile…");
  try {
    name.value = await store.updateDisplayName(value);
    nameMessage.value = "Display name updated.";
    store.notify(nameMessage.value);
  } catch (error) {
    nameError.value = error.message;
    store.notify(nameError.value, "error");
  } finally {
    done();
    busy.value = false;
  }
}

async function sendCode() {
  try {
    const { error } = await auth().reauthenticate();
    if (error) throw error;
    passwordMessage.value = "Check your email for the verification code.";
    store.notify(passwordMessage.value, "info");
  } catch (error) {
    passwordError.value = error.message;
    store.notify(passwordError.value, "error");
  }
}

async function savePassword() {
  if (busy.value) return;
  passwordMessage.value = passwordError.value = "";
  if (!validPassword(password.value)) {
    passwordError.value = "Meet all five password requirements.";
    return;
  }
  if (password.value !== repeat.value) {
    passwordError.value = "The passwords do not match.";
    return;
  }
  busy.value = true;
  const done = store.beginActivity("Updating your password…");
  try {
    const { error } = await auth().updateUser({
      password: password.value,
      ...(needsCode.value ? { nonce: code.value.trim() } : {}),
    });
    if (error?.code === "reauthentication_needed") {
      needsCode.value = true;
      await sendCode();
      return;
    }
    if (error) throw error;
    password.value = repeat.value = code.value = "";
    needsCode.value = false;
    show.value = false;
    store.finishPasswordRecovery();
    passwordMessage.value = "Password updated.";
    store.notify("Password saved. You can use it to sign in with your email.");
  } catch (error) {
    passwordError.value = error.message;
    store.notify(passwordError.value, "error");
  } finally {
    done();
    busy.value = false;
  }
}
</script>

<template>
  <section class="profile-page">
    <h1>My profile</h1>
    <p v-if="props.recovery" class="callout" role="status">
      Choose and confirm a new ForestShield password below.
    </p>
    <div class="profile-grid">
      <form v-if="!props.recovery" class="panel" @submit.prevent="saveName">
        <h2>Profile details</h2>
        <p class="profile-meta">
          {{ store.user.email }} · {{ roleLabel(store.user.role) }}
        </p>
        <section class="profile-photo" aria-label="Profile photo">
          <ProfileAvatar :picture="store.avatar" :initials="initials" />
          <div>
            <strong>Profile photo <small>(optional)</small></strong>
            <p>JPEG, PNG, or WebP up to 5 MB.</p>
            <div class="profile-photo-actions">
              <button
                type="button"
                class="secondary"
                :disabled="photoBusy || store.avatarLoading"
                @click="photoInput.click()"
              >
                {{ store.avatar ? "Change photo" : "Upload photo" }}
              </button>
              <button
                v-if="store.avatar"
                type="button"
                class="link"
                :disabled="photoBusy"
                @click="updatePhoto(null)"
              >
                Remove photo
              </button>
            </div>
            <input
              ref="photoInput"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              @change="choosePhoto"
            />
            <p v-if="photoError" role="alert" class="error">{{ photoError }}</p>
            <p v-if="photoMessage" role="status">{{ photoMessage }}</p>
          </div>
        </section>
        <label
          >Display name<input
            v-model="name"
            autocomplete="name"
            maxlength="80"
            minlength="2"
            required
        /></label>
        <p v-if="nameError" role="alert" class="error">{{ nameError }}</p>
        <p v-if="nameMessage" role="status">{{ nameMessage }}</p>
        <button :disabled="busy">Save display name</button>
      </form>
      <form class="panel" @submit.prevent="savePassword">
        <h2>Set or change password</h2>
        <p>Use this password when signing in with your email address.</p>
        <label
          >New password<input
            v-model="password"
            :type="show ? 'text' : 'password'"
            autocomplete="new-password"
            required
        /></label>
        <PasswordRequirements :password="password" />
        <label
          >Confirm new password<input
            v-model="repeat"
            :type="show ? 'text' : 'password'"
            autocomplete="new-password"
            required
        /></label>
        <label class="check"
          ><input v-model="show" type="checkbox" /> Show passwords</label
        >
        <label v-if="needsCode"
          >Email verification code<input
            v-model="code"
            inputmode="numeric"
            autocomplete="one-time-code"
            required
        /></label>
        <button
          v-if="needsCode"
          type="button"
          class="link"
          :disabled="busy"
          @click="sendCode"
        >
          Send a new code
        </button>
        <p v-if="passwordError" role="alert" class="error">
          {{ passwordError }}
        </p>
        <p v-if="passwordMessage" role="status">{{ passwordMessage }}</p>
        <button :disabled="busy">Save password</button>
      </form>
    </div>
    <NuxtLink to="/terms" target="_blank" rel="noopener"
      >Terms and Conditions</NuxtLink
    >
  </section>
</template>
