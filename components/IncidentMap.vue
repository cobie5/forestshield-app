<script setup>
import "leaflet/dist/leaflet.css";
const props = defineProps({
  latitude: Number,
  longitude: Number,
  editable: Boolean,
  origin: Object,
  incidents: { type: Array, default: () => [] },
});
const emit = defineEmits(["pick", "open"]);
const target = ref(null),
  failed = ref(false);
const store = useForestStore();
let map,
  L,
  layer,
  disposed = false;
const valid = (a, b) =>
  typeof a === "number" &&
  typeof b === "number" &&
  Number.isFinite(a) &&
  Number.isFinite(b) &&
  Math.abs(a) <= 90 &&
  Math.abs(b) <= 180;
function redraw() {
  if (!map) return;
  layer.clearLayers();
  const points = [];
  if (valid(props.latitude, props.longitude)) {
    const p = [props.latitude, props.longitude];
    L.circleMarker(p, { radius: 9, color: "#24553d", fillOpacity: 0.9 })
      .bindTooltip(props.editable ? "Incident pin" : "B · Reported incident", {
        permanent: !props.editable,
        direction: "top",
      })
      .addTo(layer);
    points.push(p);
  }
  if (valid(props.origin?.lat, props.origin?.lng)) {
    const p = [props.origin.lat, props.origin.lng];
    L.circleMarker(p, { radius: 9, color: "#2269ad", fillOpacity: 0.9 })
      .bindTooltip("A · Your location", { permanent: true, direction: "top" })
      .addTo(layer);
    points.push(p);
  }
  for (const i of props.incidents) {
    if (!valid(i.latitude, i.longitude)) continue;
    const marker = L.circleMarker([i.latitude, i.longitude], {
      radius: 8,
      color: "#24553d",
      fillOpacity: 0.8,
    }).addTo(layer);
    const tip = document.createElement("span");
    tip.textContent = i.title;
    marker.bindTooltip(tip);
    marker.on("click", () => emit("open", i));
    points.push([i.latitude, i.longitude]);
  }
  if (points.length > 1)
    map.fitBounds(points, { padding: [40, 40], animate: false, maxZoom: 15 });
  else if (points.length === 1) map.setView(points[0], 15, { animate: false });
}
onMounted(async () => {
  try {
    const mod = await import("leaflet");
    if (disposed) return;
    L = mod.default || mod;
    map = L.map(target.value, {
      zoomAnimation: false,
      fadeAnimation: false,
    }).setView([store.area.latitude, store.area.longitude], 12);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);
    layer = L.layerGroup().addTo(map);
    if (props.editable)
      map.on("click", (e) =>
        emit("pick", {
          lat: +e.latlng.lat.toFixed(6),
          lng: +e.latlng.lng.toFixed(6),
        }),
      );
    redraw();
  } catch {
    failed.value = true;
  }
});
watch(
  () => [props.latitude, props.longitude, props.incidents, props.origin],
  redraw,
  { deep: true },
);
onBeforeUnmount(() => {
  disposed = true;
  map?.remove();
});
</script>
<template>
  <div>
    <div
      ref="target"
      class="incident-map"
      aria-label="Interactive incident map"
    ></div>
    <small v-if="failed">{{
      editable
        ? "Map unavailable. Try your device location or reload the map."
        : "Map unavailable. You can still use the report list."
    }}</small><small>Map tiles require internet access. </small>
  </div>
</template>
