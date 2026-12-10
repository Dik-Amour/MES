<template>
  <div class="series-scrap-import">
    <a-card :bordered="false" class="table-card">
      <div class="table-toolbar">
        <a-tabs v-model:activeKey="metricKey" class="inline-tabs">
          <a-tab-pane key="inner" tab="内废率" />
          <a-tab-pane key="outer" tab="外废率" />
          <a-tab-pane key="total" tab="综合废品率" />
        </a-tabs>
        <a-space :size="12">
          <span class="table-unit">系列：{{ seriesLabel }}　单位：%</span>
          <a-space :size="8">
            <a-button @click="handleDownloadTemplate">
              <DownloadOutlined />
              下载模板
            </a-button>
            <a-button @click="handleExport">
              <ExportOutlined />
              导出
            </a-button>
            <a-button type="primary" @click="handleImport">
              <UploadOutlined />
              导入
            </a-button>
          </a-space>
        </a-space>
      </div>

      <!-- 统一：年份 | 1月~12月 | 年度 -->
      <a-table
        :columns="columns"
        :data-source="tableData"
        :pagination="false"
        row-key="key"
        :scroll="{ x: 1500 }"
        size="middle"
        bordered
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key.startsWith('m') || column.key === 'annual'">
            <span :class="{ 'cell-zero': !record[column.key] }">
              {{ formatValue(record[column.key]) }}
            </span>
          </template>
        </template>
      </a-table>
    </a-card>

    <a-modal
      v-model:open="importModalVisible"
      :title="`${seriesLabel}废品率导入`"
      :width="640"
      @ok="handleImportConfirm"
      @cancel="handleImportCancel"
    >
      <a-alert
        message="导入说明"
        :description="importTip"
        type="warning"
        show-icon
        style="margin-bottom: 16px"
      />
      <a-form :label-col="{ span: 6 }" :wrapper-col="{ span: 18 }">
        <a-form-item label="系列">
          <a-tag color="blue">{{ seriesLabel }}</a-tag>
        </a-form-item>
        <a-form-item label="指标">
          <a-tag>{{ currentMetricLabel }}</a-tag>
        </a-form-item>
        <a-form-item label="选择文件" required>
          <a-upload
            v-model:file-list="fileList"
            :before-upload="beforeUpload"
            :accept="'.xlsx,.xls'"
            @remove="handleRemoveFile"
          >
            <a-button>
              <UploadOutlined />
              选择Excel文件
            </a-button>
          </a-upload>
          <div class="upload-tip">
            表头统一为：年份、1月~12月、年度（%）。按年份覆盖写入当前系列与指标。
          </div>
        </a-form-item>
      </a-form>
    </a-modal>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { message } from 'ant-design-vue'
import {
  UploadOutlined,
  DownloadOutlined,
  ExportOutlined
} from '@ant-design/icons-vue'
import * as XLSX from 'xlsx'

/**
 * 系列废品率（按系列独立菜单）：年份 | 1月~12月 | 年度
 * 路由：/quality-indicators/series-scrap/:seriesKey
 * seriesKey: daji | zhongsuji | boduian | zhongweichai
 */
const STORAGE_KEY = 'mes_quality_series_scrap'

const seriesMap: Record<string, string> = {
  daji: '大机',
  zhongsuji: '中速机',
  boduian: '博杜安',
  zhongweichai: '重潍柴'
}

type MetricKey = 'inner' | 'outer' | 'total'

const metricTabs: { key: MetricKey; label: string }[] = [
  { key: 'inner', label: '内废率' },
  { key: 'outer', label: '外废率' },
  { key: 'total', label: '综合废品率' }
]

const route = useRoute()
const seriesKey = String(route.params.seriesKey ?? 'daji')
const seriesLabel = seriesMap[seriesKey] ?? '大机'

const metricKey = ref<MetricKey>('inner')
const currentMetricLabel = computed(
  () => metricTabs.find((t) => t.key === metricKey.value)?.label ?? ''
)

const months = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']

const yearOptions = (() => {
  const y = new Date().getFullYear()
  return Array.from({ length: 6 }, (_, i) => String(y - 5 + i))
})()

/** 指标 → 年 → { months[12], annual } */
type MetricYearRow = { months: number[]; annual: number }
type SeriesStore = Record<string, Record<MetricKey, Record<string, MetricYearRow>>>

function round2(v: number): number {
  return Math.round(v * 100) / 100
}

function buildYearRow(base: number, amp: number, yearSeed: number): MetricYearRow {
  const monthsData = months.map((_, mi) => {
    const raw =
      base +
      Math.sin(yearSeed * 0.55 + mi * 0.7) * amp +
      Math.cos(yearSeed + mi * 0.4) * amp * 0.35
    return round2(raw)
  })
  const annual = round2(monthsData.reduce((s, v) => s + v, 0) / 12)
  return { months: monthsData, annual }
}

function defaultStore(): SeriesStore {
  const bases: Record<string, Record<MetricKey, { base: number; amp: number }>> = {
    大机: {
      inner: { base: 2.2, amp: 0.25 },
      outer: { base: 1.5, amp: 0.18 },
      total: { base: 3.0, amp: 0.3 }
    },
    中速机: {
      inner: { base: 1.8, amp: 0.22 },
      outer: { base: 1.2, amp: 0.15 },
      total: { base: 2.6, amp: 0.28 }
    },
    博杜安: {
      inner: { base: 2.0, amp: 0.24 },
      outer: { base: 1.4, amp: 0.16 },
      total: { base: 2.8, amp: 0.3 }
    },
    重潍柴: {
      inner: { base: 1.7, amp: 0.2 },
      outer: { base: 1.1, amp: 0.14 },
      total: { base: 2.4, amp: 0.26 }
    }
  }
  const out: SeriesStore = {}
  Object.values(seriesMap).forEach((name, si) => {
    out[name] = { inner: {}, outer: {}, total: {} }
    yearOptions.forEach((y, yi) => {
      const seed = Number(y) + si * 17 + yi
      const cfg = bases[name]
      out[name].inner[y] = buildYearRow(cfg.inner.base, cfg.inner.amp, seed)
      out[name].outer[y] = buildYearRow(cfg.outer.base, cfg.outer.amp, seed + 5)
      out[name].total[y] = buildYearRow(cfg.total.base, cfg.total.amp, seed + 9)
    })
  })
  return out
}

function loadStore(): SeriesStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      return { ...defaultStore(), ...(JSON.parse(raw) as SeriesStore) }
    }
  } catch {
    // ignore
  }
  return defaultStore()
}

const store = reactive<SeriesStore>(loadStore())

function persistStore() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
}

const columns = computed(() => [
  { title: '序号', key: 'index', dataIndex: 'index', width: 60, align: 'center' as const, fixed: 'left' as const },
  { title: '年份', key: 'year', dataIndex: 'year', width: 90, align: 'center' as const, fixed: 'left' as const },
  ...months.map((m, i) => ({
    title: m,
    key: `m${i + 1}`,
    dataIndex: `m${i + 1}`,
    width: 88,
    align: 'center' as const
  })),
  { title: '年度', key: 'annual', dataIndex: 'annual', width: 100, align: 'center' as const }
])

const tableData = computed(() =>
  yearOptions.map((year, idx) => {
    const row = store[seriesLabel]?.[metricKey.value]?.[year]
    const item: Record<string, any> = {
      key: year,
      index: idx + 1,
      year: `${year}年`,
      annual: row?.annual ?? 0
    }
    months.forEach((_, mi) => {
      item[`m${mi + 1}`] = row?.months?.[mi] ?? 0
    })
    return item
  })
)

const formatValue = (v: number | undefined) => {
  if (v === undefined || v === null || v === 0) return '-'
  return v
}

// ========== 导入 ==========
const importModalVisible = ref(false)
const fileList = ref<any[]>([])

const importTip = computed(
  () =>
    `导入【${seriesLabel} · ${currentMetricLabel.value}】：列含 年份、${months.join('、')}、年度（%）。按年份覆盖写入。`
)

const handleImport = () => {
  fileList.value = []
  importModalVisible.value = true
}

const handleImportCancel = () => {
  importModalVisible.value = false
  fileList.value = []
}

const handleRemoveFile = () => {
  fileList.value = []
}

const beforeUpload = (file: File) => {
  fileList.value = [file]
  return false
}

const handleImportConfirm = () => {
  if (!fileList.value.length) {
    message.warning('请选择 Excel 文件')
    return
  }
  const file = fileList.value[0] as unknown as File
  const reader = new FileReader()
  reader.onload = (e) => {
    try {
      const data = new Uint8Array(e.target?.result as ArrayBuffer)
      const wb = XLSX.read(data, { type: 'array' })
      const ws = wb.Sheets[wb.SheetNames[0]]
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' })
      const metric = metricKey.value
      if (!store[seriesLabel]) store[seriesLabel] = { inner: {}, outer: {}, total: {} }
      if (!store[seriesLabel][metric]) store[seriesLabel][metric] = {}

      rows.forEach((row) => {
        const year = String(row['年份'] ?? row['year'] ?? '')
          .trim()
          .replace(/年$/, '')
        if (!year) return
        const monthsData = months.map((_, mi) => {
          const raw = row[`${mi + 1}月`] ?? row[months[mi]]
          if (raw === undefined || raw === null || raw === '') return 0
          return Number(raw) || 0
        })
        const annualRaw = row['年度']
        const annual =
          annualRaw !== undefined && annualRaw !== null && annualRaw !== ''
            ? Number(annualRaw) || 0
            : round2(monthsData.reduce((s, v) => s + v, 0) / 12)
        store[seriesLabel][metric][year] = { months: monthsData, annual }
      })

      persistStore()
      message.success(`导入成功：${seriesLabel} · ${currentMetricLabel.value}`)
      handleImportCancel()
    } catch {
      message.error('解析 Excel 失败，请检查文件格式')
    }
  }
  reader.readAsArrayBuffer(file)
}

// ========== 模板 / 导出 ==========
function downloadWorkbook(filename: string, sheetName: string, data: unknown[][]) {
  const ws = XLSX.utils.aoa_to_sheet(data)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, sheetName)
  XLSX.writeFile(wb, filename)
}

function buildSheetRows() {
  return [
    ['年份', ...months, '年度'],
    ...tableData.value.map((r) => [
      r.year,
      ...months.map((_, i) => r[`m${i + 1}`] ?? 0),
      r.annual ?? 0
    ])
  ]
}

const handleDownloadTemplate = () => {
  downloadWorkbook(
    `${seriesLabel}-${currentMetricLabel.value}模板.xlsx`,
    currentMetricLabel.value,
    buildSheetRows()
  )
}

const handleExport = () => {
  downloadWorkbook(
    `${seriesLabel}-${currentMetricLabel.value}.xlsx`,
    currentMetricLabel.value,
    buildSheetRows()
  )
}
</script>

<style scoped>
.series-scrap-import {
  padding: 16px;
}

.table-card {
  margin-bottom: 16px;
}

.table-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}

.inline-tabs {
  flex: 1;
  min-width: 0;
}

.inline-tabs :deep(.ant-tabs-nav) {
  margin-bottom: 0;
}

.table-unit {
  color: #666;
  font-size: 13px;
}

.cell-zero {
  color: #bbb;
}

.upload-tip {
  margin-top: 8px;
  color: #888;
  font-size: 12px;
}
</style>
