<script setup>
import { validPoint, directionsUrl } from "~/services/navigation";
const props = defineProps({ incident: Object });
const origin = ref(null),
  error = ref(""),
  busy = ref(false),
  mode = ref("driving"),
  accuracy = ref(null);
let active = true;
onBeforeUnmount(() => {
  active = false;
});
const destination = computed(() => ({
  lat: props.incident.latitude,
  lng: props.incident.longitude,
}));
const valid = computed(() => validPoint(destination.value));
const url = computed(() =>
  directionsUrl(destination.value, origin.value, mode.value),
);
function locate() {
  error.value = "";
  if (!navigator.geolocation) {
    error.value =
      "Device location is unavailable. You can enter your starting point in Google Maps.";
    return;
  }
  busy.value = true;
  navigator.geolocation.getCurrentPosition(
    (p) => {
      if (!active) return;
      origin.value = { lat: p.coords.latitude, lng: p.coords.longitude };
      accuracy.value = Math.round(p.coords.accuracy);
      busy.value = false;
    },
    (e) => {
      if (!active) return;
      busy.value = false;
      error.value =
        e.code === 1
          ? "Location permission was denied. Allow location access or enter your starting point in Google Maps."
          : e.code === 3
            ? "Location request timed out. Try again outdoors or use Google Maps."
            : "Your device could not determine its location. Try again or use Google Maps.";
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
  );
}
</script>
<template>
  <section class="panel directions">
    <h2>Find the incident location</h2>
    <p>
      Compare your current position with the reported site, then open directions
      in Google Maps.
    </p>
    <div class="route-points">
      <div>
        <span class="point-a">A</span>
        <div>
          <strong>Your location</strong>
          <p v-if="origin">
            {{ origin.lat.toFixed(5) }}, {{ origin.lng.toFixed(5) }} · GPS
            accuracy approx. {{ accuracy }} m
          </p>
          <p v-else>Not yet located. Use the button below.</p>
        </div>
      </div>
      <div>
        <span class="point-b">B</span>
        <div>
          <strong>Reported incident site</strong>
          <p>
            {{ incident.location_description || incident.barangay }},
            {{ incident.municipality }}
          </p>
          <small v-if="valid"
            >{{ destination.lat }}, {{ destination.lng }}</small
          ><small v-else>No valid coordinates. Contact the coordinator.</small>
        </div>
      </div>
    </div>
    <button class="secondary" :disabled="busy" @click="locate">
      {{
        busy
          ? "Finding your location…"
          : origin
            ? "Refresh my location"
            : "Use my current location"
      }}</button><button
      v-if="origin"
      class="link"
      @click="
        origin = null;
        accuracy = null;
      "
    >
      Clear my location
    </button>
    <p v-if="error" role="alert" class="error-box">{{ error }}</p>
    <IncidentMap
      v-if="valid"
      :latitude="destination.lat"
      :longitude="destination.lng"
      :origin="origin"
    /><label
      >Travel mode<select v-model="mode">
        <option value="driving">Driving</option>
        <option value="walking">Walking</option>
      </select></label
    ><a
      v-if="url"
      class="directions-link"
      :href="url"
      target="_blank"
      rel="noopener noreferrer"
      >Get directions in Google Maps ↗</a
    >
    <p>
      <small
        >Google Maps calculates the route and travel time. Your location is
        requested only when you choose to share it and is not saved by
        ForestShield. Opening directions shares the selected coordinates with
        Google. Reported pins and mapped routes may be inaccurate; do not enter
        unsafe or restricted areas.</small
      >
    </p>
  </section>
</template>
