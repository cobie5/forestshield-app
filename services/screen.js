export const prompts = {
  TREE_CUTTING: "What signs of cutting did you see?",
  WASTE_DUMPING: "What kind of waste was there?",
  FALLEN_TREE: "What is the tree blocking or touching?",
  FIRE_HAZARD: "What could catch fire?",
};
export function screen(form, photos, office, cases, available = true) {
  const review = (reason) => ({ status: "UNDER_REVIEW", reason });
  if (
    form.category !== "OTHER" &&
    (!form.answer?.trim() ||
      /^(unknown|unsure|not sure|n\/a|[?. -]+)$/i.test(form.answer.trim()))
  )
    return {
      status: "NEEDS_CORRECTION",
      reason: prompts[form.category] + " Add a detail you could see safely.",
    };
  if (!available)
    return review(
      "Screening is unavailable. A coordinator will check your report.",
    );
  const distance = (i) => {
    const rad = Math.PI / 180;
    const h =
      Math.sin(((form.latitude - i.latitude) * rad) / 2) ** 2 +
      Math.cos(form.latitude * rad) *
        Math.cos(i.latitude * rad) *
        Math.sin(((form.longitude - i.longitude) * rad) / 2) ** 2;
    return 12742017.6 * Math.asin(Math.sqrt(Math.min(1, h)));
  };
  if (
    form.municipality.trim().toLowerCase() !==
      office.name.trim().toLowerCase() ||
    distance(office) >= office.radius * 1000 - 200
  )
    return review(
      "A coordinator will check whether the location is in the service area.",
    );
  if (!photos.length)
    return review("A coordinator will review the report without a photo.");
  const time = (i) =>
    Date.parse(i.occurred_at || i.history?.[0]?.date) || Date.now();
  if (
    cases.some(
      (i) =>
        i.category === form.category &&
        !["CLOSED", "NOT_ACCEPTED"].includes(i.status) &&
        distance(i) <= 100 &&
        Math.abs(time(i) - time(form)) <= 7 * 86400000,
    )
  )
    return review(
      "A coordinator will check for another report about the same place.",
    );
  if (
    /unsure|not sure|unknown|ignore the rules|\?/.test(
      form.description.toLowerCase(),
    )
  )
    return review("A coordinator will check the details you provided.");
  if (form.category === "OTHER")
    return review(
      "An admin will review this issue and decide what to do next.",
    );
  return {
    status: "ACCEPTED",
    reason:
      "Ready for investigation. The coordinator will assign a field officer.",
  };
}
