<template>
  <!-- 全局查询条：面包屑下方统一的组织切换 -->
  <div class="global-query-bar">
    <span class="global-query-bar__title">查询条件</span>
    <div class="global-query-bar__org">
      <span class="global-query-bar__org-label">所属组织</span>
      <a-select
        v-model:value="currentOrg"
        class="global-query-bar__org-select"
        :options="[...orgOptions]"
        show-search
        option-filter-prop="label"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { currentOrg, orgOptions } from '@/composables/useGlobalOrg'
</script>
