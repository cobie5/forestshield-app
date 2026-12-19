<script setup>
import { auth } from "~/stores/forest";
import { validPassword } from "~/services/password";
const emit = defineEmits(["sign-in"]);
const store = useForestStore();
const config = useRuntimeConfig().public;
const pending = !config.supabaseUrl || !config.supabaseKey;
const email = ref(""),
  password = ref(""),
  show = ref(false),
  error = ref(""),
  busy = ref(false),
  signup = ref(false),
  forgot = ref(false),
  acceptedTerms = ref(false),
  message = ref(""),
  awaitingEmail = ref("");
async function signIn(google = false) {
  if (pending || busy.value) return;
  store.problem = "";
  if (signup.value && !google) {
    if (!validPassword(password.value)) {
      error.value = "Meet all five password requirements.";
      return;
    }
    if (!acceptedTerms.value) {
      error.value = "Accept the Terms and Conditions to create your account.";
      return;
    }
  }
  busy.value = true;
  const done = store.beginActivity(
    google
      ? "Opening Google sign-in…"
      : signup.value
        ? "Creating your account…"
        : "Signing in…",
  );
  let redirecting = false;
  error.value = message.value = "";
  try {
    const api = auth();
    const redirectTo = location.origin + "/";
    if (google) {
      const { data, error: e } = await api.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          skipBrowserRedirect: true,
          queryParams: { prompt: "select_account" },
        },
      });
      if (e) throw e;
      if (!data.url) throw Error("Google sign-in could not start. Try again.");
      location.assign(data.url);
      redirecting = true;
      return;
    }
    const credentials = { email: email.value.trim(), password: password.value };
    const { data, error: e } = signup.value
      ? await api.signUp({
          ...credentials,
          options: {
            emailRedirectTo: redirectTo,
            data: { accepted_terms_version: "2026-12-15" },
          },
        })
      : await api.signInWithPassword(credentials);
    if (e) throw e;
    if (!data.session) {
      awaitingEmail.value = credentials.email;
      message.value =
        "Open the confirmation link in the same browser you used to sign up. It will take you back to ForestShield. Check your spam folder if the email is missing.";
      store.notify("Check your inbox for the confirmation link.", "info");
      signup.value = false;
      return;
    }
    await store.run("load");
    store.notify("Signed in to ForestShield.");
    emit("sign-in");
  } catch (e) {
    error.value =
      e.code === "email_not_confirmed"
        ? "Confirm your email before signing in. You can request another link below."
        : e.message;
    if (e.code === "email_not_confirmed")
      awaitingEmail.value = email.value.trim();
  } finally {
    if (!redirecting) {
      done();
      busy.value = false;
    }
  }
}

async function sendResetLink() {
  if (pending || busy.value) return;
  busy.value = true;
  error.value = message.value = "";
  const done = store.beginActivity("Requesting password reset…");
  try {
    const { error: resetError } = await auth().resetPasswordForEmail(
      email.value.trim(),
      {
        redirectTo: location.origin + "/",
      },
    );
    if (resetError) throw resetError;
    message.value =
      "If an account exists for this email, we’ll send a reset link. Open it in the same browser to choose a new password.";
    store.notify("Check your email for a password reset link.", "info");
  } catch (e) {
    error.value = e.message;
  } finally {
    done();
    busy.value = false;
  }
}
function toggleForgot() {
  forgot.value = !forgot.value;
  signup.value = false;
  password.value = "";
  show.value = false;
  error.value = message.value = "";
}

async function resendConfirmation() {
  if (busy.value || !awaitingEmail.value) return;
  busy.value = true;
  const done = store.beginActivity("Requesting a confirmation email…");
  error.value = message.value = "";
  try {
    const { error: resendError } = await auth().resend({
      type: "signup",
      email: awaitingEmail.value,
      options: { emailRedirectTo: location.origin + "/" },
    });
    if (resendError) throw resendError;
    message.value =
      "Check your inbox for the new link. Open it to return to ForestShield, then sign in if prompted.";
    store.notify("Check your inbox for the new link.", "info");
  } catch (e) {
    error.value = e.message;
  } finally {
    done();
    busy.value = false;
  }
}
</script>

<template>
  <div class="landing">
    <header class="publichead">
      <ForestBrand tagline="Forest incident reporting" />
    </header>
    <main class="hero">
      <section>
        <p class="eyebrow">COMMUNITY FIELD REPORTS</p>
        <h1>Report a forest<br />concern.</h1>
        <p class="intro">
          Pin the location, attach photos and follow your report from submission
          through field investigation.
        </p>
        <div class="callout">
          For non-emergency concerns only. For active fires or immediate danger,
          contact emergency services.
        </div>
      </section>
      <form
        class="panel login"
        @submit.prevent="forgot ? sendResetLink() : signIn()"
      >
        <p class="eyebrow">Account access</p>
        <h2>
          {{
            forgot
              ? "Reset your password"
              : signup
                ? "Create your account"
                : "Sign in to ForestShield"
          }}
        </h2>
        <button
          type="button"
          v-if="!signup && !forgot"
          class="entry-submit"
          :disabled="busy || pending"
          @click="signIn(true)"
        >
          Continue with Google <span>→</span>
        </button>
        <p role="alert" v-if="store.problem">{{ store.problem }}</p>
        <p role="status" v-if="message">{{ message }}</p>
        <button
          v-if="awaitingEmail && !forgot"
          type="button"
          class="link"
          :disabled="busy"
          @click="resendConfirmation"
        >
          Resend confirmation email
        </button>
        <p v-if="!signup && !forgot">Or use your email and password.</p>
        <p v-if="forgot">Enter the email address you use for ForestShield.</p>
        <label
          >Email address
          <input
            v-model="email"
            type="email"
            autocomplete="username"
            placeholder="you@example.com"
            required
          />
        </label>
        <label v-if="!forgot" for="entry-password">Password</label>
        <div v-if="!forgot" class="entry-password">
          <input
            id="entry-password"
            v-model="password"
            :type="show ? 'text' : 'password'"
            :autocomplete="signup ? 'new-password' : 'current-password'"
            placeholder="Enter your password"
            required
          />
          <button type="button" class="link" @click="show = !show">
            {{ show ? "Hide" : "Show" }}
          </button>
        </div>
        <template v-if="signup">
          <PasswordRequirements :password="password" />
          <div class="terms-consent">
            <label class="check"
              ><input v-model="acceptedTerms" type="checkbox" required /> I
              agree to the Terms and Conditions.</label
            >
            <NuxtLink to="/terms" target="_blank" rel="noopener"
              >Read Terms and Conditions</NuxtLink
            >
          </div>
        </template>
        <p v-if="error" role="alert">{{ error }}</p>
        <button type="submit" class="entry-submit" :disabled="busy || pending">
          {{
            busy
              ? "Please wait…"
              : forgot
                ? "Send reset link"
                : signup
                  ? "Create account"
                  : "Sign in"
          }}
          <span>→</span>
        </button>
        <div v-if="!signup && !forgot" class="auth-options">
          <button
            class="auth-option"
            type="button"
            :disabled="busy"
            @click="toggleForgot"
          >
            <span
              ><strong>Forgot password?</strong
              ><small>Get a reset link by email</small></span
            >
            <span class="auth-option-arrow" aria-hidden="true">→</span>
          </button>
          <button
            class="auth-option"
            type="button"
            :disabled="busy"
            @click="
              signup = true;
              acceptedTerms = false;
              error = '';
              message = '';
            "
          >
            <span
              ><strong>Create account</strong
              ><small>New to ForestShield?</small></span
            >
            <span class="auth-option-arrow" aria-hidden="true">→</span>
          </button>
        </div>
        <button
          v-else
          type="button"
          class="auth-back"
          :disabled="busy"
          @click="
            forgot
              ? toggleForgot()
              : ((signup = false),
                (acceptedTerms = false),
                (error = ''),
                (message = ''))
          "
        >
          ← Back to sign in
        </button>
      </form>
    </main>
    <footer>
      ForestShield · Student project ·
      <NuxtLink to="/terms">Terms and Conditions</NuxtLink>
    </footer>
  </div>
</template>
