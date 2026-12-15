<template>
  <section
    class="workspace-skeleton"
    role="status"
    aria-label="Loading workspace content"
  >
    <span class="sr-only">Loading workspace content</span>
    <div class="workspace-skeleton-titlebar" aria-hidden="true">
      <span class="workspace-skeleton-block workspace-skeleton-title"></span>
      <span class="workspace-skeleton-block workspace-skeleton-action"></span>
    </div>
    <div class="workspace-skeleton-tabs" aria-hidden="true">
      <span
        v-for="tab in 3"
        :key="tab"
        class="workspace-skeleton-block workspace-skeleton-tab"
      ></span>
    </div>
    <div class="workspace-skeleton-body" aria-hidden="true">
      <div class="workspace-skeleton-list">
        <span class="workspace-skeleton-block workspace-skeleton-filter"></span>
        <span class="workspace-skeleton-block workspace-skeleton-section-title"></span>
        <div
          v-for="row in 4"
          :key="row"
          class="workspace-skeleton-list-item"
        >
          <span
            class="workspace-skeleton-block workspace-skeleton-line workspace-skeleton-line-short"
          ></span>
          <span
            class="workspace-skeleton-block workspace-skeleton-line workspace-skeleton-line-long"
          ></span>
          <span
            class="workspace-skeleton-block workspace-skeleton-line workspace-skeleton-line-medium"
          ></span>
        </div>
      </div>
      <div class="workspace-skeleton-results">
        <span class="workspace-skeleton-block workspace-skeleton-section-title"></span>
        <div class="workspace-skeleton-card-grid">
          <span
            v-for="card in 6"
            :key="card"
            class="workspace-skeleton-block workspace-skeleton-card"
          ></span>
        </div>
      </div>
    </div>
  </section>
</template>
