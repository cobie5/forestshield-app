import { defineStore } from "pinia";
import { createClient } from "@supabase/supabase-js";
import {
  actionNotification,
  reportNotifications,
} from "../services/notifications.js";
let client;
let activityId = 0;
let notificationId = 0;
const activityLabels = {
  load: "Loading ForestShield…",
  submit: "Submitting report…",
  analyze: "Checking report with AI…",
  assign: "Saving assignment…",
  recordVisit: "Saving field visit…",
  provision: "Saving account role…",
  configure: "Saving coverage settings…",
};
export function auth() {
  const { supabaseUrl, supabaseKey } = useRuntimeConfig().public;
  if (!supabaseUrl || !supabaseKey)
    throw Error(
      "Preview only. Sign-in opens when the Supabase project is connected.",
    );
  client ??= createClient(supabaseUrl, supabaseKey, {
    auth: { storageKey: "forestshield-auth", flowType: "pkce" },
  });
  return client.auth;
}
async function request(action, i, args = []) {
  const {
    data: { session },
  } = await auth().getSession();
  if (!session) throw Error("Please sign in again.");
  try {
    return await $fetch("/api/forest", {
      method: "POST",
      headers: { authorization: "Bearer " + session.access_token },
      body: { action, id: i?.id, version: i?.version, args },
      retry: 0,
    });
  } catch (e) {
    throw Error(
      e.statusCode === 413
        ? "Photos too large. Try fewer images."
        : e.data?.message || "Connection failed. Refresh before retrying.",
    );
  }
}
const methods = Object.fromEntries(
  [
    "transition",
    "update",
    "recordVisit",
    "analyze",
    "assign",
    "taskChange",
    "scheduleFollowUp",
    "disposition",
  ].map((k) => [
    k,
    function (i, ...a) {
      return this.run(k, i, a);
    },
  ]),
);
const iso = (x) => (x ? new Date(x).toISOString() : x);
export const useForestStore = defineStore("forest", {
  state: () => ({
    area: null,
    user: null,
    avatar: null,
    avatarLoading: false,
    users: [],
    incidents: [],
    loading: false,
    initializing: true,
    recoveringPassword: false,
    activities: [],
    notifications: [],
    problem: "",
  }),
  getters: { visible: (s) => s.incidents },
  actions: {
    ...methods,
    beginActivity(label) {
      const id = ++activityId;
      this.activities.push({ id, label });
      return () => {
        this.activities = this.activities.filter(
          (activity) => activity.id !== id,
        );
      };
    },
    notify(message, type = "success") {
      if (!message) return;
      const duplicate = this.notifications.find(
        (notice) => notice.message === message && notice.type === type,
      );
      if (duplicate) return;
      const id = ++notificationId;
      this.notifications = [
        ...this.notifications.slice(-3),
        { id, message, type },
      ];
      window.setTimeout(
        () => this.dismissNotification(id),
        type === "error" ? 10000 : 6500,
      );
    },
    dismissNotification(id) {
      this.notifications = this.notifications.filter(
        (notice) => notice.id !== id,
      );
    },
    async init() {
      try {
        const api = auth();
        api.onAuthStateChange((event, session) => {
          if (event === "PASSWORD_RECOVERY" && session?.user?.id) {
            this.recoveringPassword = true;
            try {
              sessionStorage.setItem(
                "forestshield-password-recovery",
                session.user.id,
              );
            } catch {}
          }
          if (
            event === "SIGNED_OUT" ||
            (this.user && session && session.user.id !== this.user.id)
          ) {
            if (event === "SIGNED_OUT") this.finishPasswordRecovery();
            location.replace("/");
          }
        });
        const { data, error } = await api.getSession();
        if (error) throw error;
        if (data.session) {
          try {
            this.recoveringPassword ||=
              sessionStorage.getItem("forestshield-password-recovery") ===
              data.session.user.id;
          } catch {}
          await this.run("load");
        } else {
          const url = new URL(location.href);
          const fragment = new URLSearchParams(url.hash.slice(1));
          const authError =
            url.searchParams.get("error_code") || fragment.get("error_code");
          if (authError || url.searchParams.has("code")) {
            this.problem =
              authError === "otp_expired"
                ? "This email link expired or was already used. Request a new confirmation or password reset email."
                : "Open the email link in the same browser where you requested it. If it no longer works, request a new link.";
            for (const key of [
              "code",
              "error",
              "error_code",
              "error_description",
            ])
              url.searchParams.delete(key);
            if (fragment.has("error_code")) url.hash = "";
            history.replaceState(history.state, "", url);
          }
        }
      } catch (e) {
        this.problem = e.message;
      } finally {
        this.initializing = false;
      }
    },
    finishPasswordRecovery() {
      this.recoveringPassword = false;
      try {
        sessionStorage.removeItem("forestshield-password-recovery");
      } catch {}
    },
    async logout() {
      if (this.activities.some((activity) => activity.label === "Signing out…"))
        return;
      this.beginActivity("Signing out…");
      try {
        await auth().signOut({ scope: "local" });
      } finally {
        this.$reset();
        location.replace("/");
      }
    },
    async run(action, i, args, { quiet = false } = {}) {
      if (this.loading) throw Error("Wait for the current save to finish.");
      this.loading = true;
      const done = quiet
        ? () => {}
        : this.beginActivity(activityLabels[action] || "Saving changes…");
      try {
        const { savedId, ...state } = await request(action, i, args);
        for (const x of state.incidents) {
          const old = this.incidents.find((y) => y.id === x.id);
          if (old) {
            const cache = new Map(
              [
                ...old.photos,
                ...(old.visits || []).flatMap((v) => v.photos || []),
              ].map((p) => [p.id, p.url]),
            );
            for (const p of [
              ...x.photos,
              ...(x.visits || []).flatMap((v) => v.photos || []),
            ])
              p.url = cache.get(p.id);
          }
        }
        const updates =
          action === "load" && this.user?.id === state.user?.id
            ? reportNotifications(this.incidents, state.incidents, state.user)
            : [];
        this.$patch(state);
        if (!quiet) {
          this.problem = "";
          this.notify(actionNotification(action, i, args));
        }
        for (const message of updates) this.notify(message, "info");
        return this.incidents.find((x) => x.id === savedId);
      } catch (e) {
        if (!quiet) {
          this.problem = e.message;
          if (action !== "load") this.notify(e.message, "error");
        }
        throw e;
      } finally {
        this.loading = false;
        done();
      }
    },
    async images(i) {
      const photos = (report) => [
        ...(report?.photos || []),
        ...(report?.visits || []).flatMap((visit) => visit.photos || []),
      ];
      const missing = photos(i).filter((photo) => !photo.url && !photo.loading);
      if (!missing.length) return;
      const done = this.beginActivity("Loading evidence photos…");
      for (const photo of missing) {
        photo.loading = true;
        photo.loadFailed = false;
      }
      try {
        for (const photo of missing) {
          let url;
          try {
            const result = await request("image", i, [photo.id]);
            if (typeof result?.url === "string" && result.url) url = result.url;
          } catch {
            // A missing or unavailable photo should not block the rest.
          }
          const current = this.incidents.find((report) => report.id === i.id);
          const latest = photos(current).find((item) => item.id === photo.id);
          for (const target of new Set([photo, latest].filter(Boolean))) {
            target.loading = false;
            if (url) target.url = url;
            target.loadFailed = !target.url;
          }
        }
      } finally {
        done();
      }
    },
    async loadAvatar() {
      if (!this.user || this.avatarLoading) return;
      this.avatarLoading = true;
      try {
        auth();
        const id = this.user.id;
        const { data, error } = await client.rpc(
          "forestshield_profile_picture",
        );
        if (!error && this.user?.id === id) this.avatar = data;
      } catch {
        // The sidebar can still show initials.
      } finally {
        this.avatarLoading = false;
      }
    },
    async saveAvatar(picture) {
      auth();
      const id = this.user?.id;
      const { data, error } = await client.rpc("forestshield_profile_picture", {
        picture,
        save_picture: true,
      });
      if (error) throw Error(error.message);
      if (this.user?.id === id) this.avatar = data;
    },
    async updateDisplayName(name) {
      auth();
      const { data, error } = await client.rpc(
        "forestshield_update_display_name",
        { display_name: name },
      );
      if (error) throw Error(error.message);
      if (this.user) {
        this.user.full_name = data;
        const member = this.users.find((user) => user.id === this.user.id);
        if (member) member.full_name = data;
      }
      return data;
    },
    submit(form, photos, id, source) {
      return this.run(
        "submit",
        this.incidents.find((i) => i.id === id),
        [{ ...form, occurred_at: iso(form.occurred_at) }, photos, source],
      );
    },
    provision(...args) {
      return this.run("provision", null, args);
    },
    configure(area) {
      return this.run("configure", null, [area]);
    },
    async recordVisit(i, v) {
      const saved = await this.run("recordVisit", i, [
        {
          ...v,
          visited_at: iso(v.visited_at),
          follow_up_at: iso(v.follow_up_at),
          photos: v.photos.map((p) => ({ ...p, taken_at: iso(p.taken_at) })),
        },
      ]);
      if (saved) void this.images(saved);
      return saved;
    },
    assign(i, id, msg, start, end) {
      return this.run("assign", i, [id, msg, iso(start), iso(end)]);
    },
    scheduleFollowUp(i, start, end) {
      return this.run("scheduleFollowUp", i, [iso(start), iso(end)]);
    },
  },
});
