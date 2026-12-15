import { workflow } from "../lib/workflow.js";
import { visibleData, cleanForm } from "../lib/access.js";
import { review } from "../lib/review.js";
import { validateVisit } from "../../services/inspection.js";
import { screen } from "../../services/screen.js";

const fail = (message, statusCode = 400) => {
  throw createError({ statusCode, message });
};
export default defineEventHandler(async (event) => {
  setResponseHeader(event, "Cache-Control", "private, no-store");
  const {
    forestKey,
    public: { supabaseUrl, supabaseKey },
  } = useRuntimeConfig(event);
  const authorization = getHeader(event, "authorization");
  if (!authorization?.startsWith("Bearer ")) fail("Sign in first.", 401);
  if (!forestKey || !supabaseUrl || !supabaseKey)
    fail("Database connection pending.", 503);
  async function rpc(act, payload = {}) {
    const r = await fetch(supabaseUrl + "/rest/v1/rpc/forestshield_api", {
      method: "POST",
      headers: {
        authorization,
        apikey: supabaseKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ server_key: forestKey, act, payload }),
    });
    if (!r.ok) {
      const err = await r.json().catch(() => ({}));
      if (r.status === 401) fail("Sign in again.", 401);
      if (err.message?.startsWith("Report changed")) fail(err.message, 409);
      if (err.message === "Hourly limit reached")
        fail("Hourly limit reached. Try later.", 429);
      if (err.message === "Confirm your email first") fail(err.message, 403);
      fail(
        "Database request failed. Refresh or contact your administrator.",
        503,
      );
    }
    return r.json();
  }
  const { action, id, version, args = [] } = await readBody(event);
  const data = await rpc("load");
  const view = visibleData(data);
  if (action === "load") return view;
  const { user, users, area } = view;
  const staff = user.role === "COORDINATOR";
  const w = workflow({ user, users, area, incidents: data.incidents });
  let i = w.incidents.find((x) => x.id === id);
  if (action === "image") {
    const item = view.incidents.find((x) => x.id === id);
    if (
      !item ||
      ![
        ...item.photos,
        ...(item.visits || []).flatMap((v) => v.photos || []),
      ].some((p) => p.id === args[0])
    )
      fail("Photo unavailable.", 404);
    return { url: await rpc("image", { caseId: id, imageId: args[0] }) };
  }
  if (action === "provision" && user.admin) {
    const [name, role, address] = args,
      email = address.trim().toLowerCase();
    if (
      !/^\S+@\S+\.\S+$/.test(email) ||
      !name.trim() ||
      name.length > 100 ||
      email === user.email
    )
      fail("Check name and email.");
    await rpc("role", { email, name, role });
  } else if (action === "configure" && user.admin) {
    const { name, latitude, longitude, radius } = args[0];
    if (
      !name.trim() ||
      ![latitude, longitude, radius].every(Number.isFinite) ||
      Math.abs(latitude) > 90 ||
      Math.abs(longitude) > 180 ||
      radius < 1
    )
      fail("Check coverage.");
    await rpc("area", { name, latitude, longitude, radius });
  } else {
    if ((id || action !== "submit") && (!i || i.version !== version))
      fail("Report changed. Refresh before continuing.", 409);
    const images = [];
    function storePhotos(list, visit = false) {
      if (!Array.isArray(list) || list.length > (visit ? 6 : 5))
        fail("Too many images.");
      return list.map(({ name, url, caption, taken_at, kind }) => {
        if (
          typeof url !== "string" ||
          !/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/=]+$/.test(url) ||
          url.length > 1500000
        )
          fail("Use a smaller JPEG image.");
        const id = crypto.randomUUID();
        images.push({ id, url });
        return {
          id,
          name: String(name).slice(0, 160),
          ...(visit ? { caption, taken_at, kind } : {}),
        };
      });
    }
    try {
      if (action === "submit") {
        const [form, photos, source] = args;
        await rpc("limit", { kind: "submit" });
        i = w.submit(cleanForm(form), storePhotos(photos), id, source);
      } else if (action === "analyze" && staff && i.status === "UNDER_REVIEW") {
        await rpc("limit", { kind: "review" });
        const photo = i.photos.length
          ? await rpc("image", { caseId: id, imageId: i.photos[0].id })
          : null;
        const check = screen(
          i,
          i.photos,
          area,
          w.incidents.filter((x) => x.id !== id),
        );
        i.flags = check.status === "ACCEPTED" ? [] : [check.reason];
        try {
          i.ai = { ...(await review(i, photo)), reviewer: user.id };
        } catch {
          fail(
            "AI review unavailable. Review the evidence manually or retry later.",
            503,
          );
        }
      } else if (action === "recordVisit") {
        const v = args[0];
        validateVisit(v, i.category);
        w.recordVisit(i, v);
        i.visits.at(-1).photos = storePhotos(v.photos || [], true);
      } else if (
        [
          "assign",
          "transition",
          "taskChange",
          "disposition",
          "scheduleFollowUp",
          "update",
        ].includes(action)
      ) {
        if (args.some((x) => typeof x !== "string" || x.length > 4000))
          fail("Check the submitted fields.");
        if (
          action === "update" &&
          (user.role !== "FIELD_PERSONNEL" ||
            i.assignee !== user.id ||
            i.status !== "IN_PROGRESS")
        )
          fail("Update unavailable.", 403);
        w[action](i, ...args);
      } else fail("Operation unavailable.", 403);
    } catch (e) {
      if (e.statusCode) throw e;
      fail(e instanceof TypeError ? "Check the submitted fields." : e.message);
    }
    delete i.version;
    await rpc("write", {
      caseId: i.id,
      item: i,
      images,
      role: data.user.role,
      version: id ? version : null,
    });
  }
  return { ...visibleData(await rpc("load")), savedId: i?.id };
});
