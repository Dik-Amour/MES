<template>
  <div class="quality-indicator-import">
    <a-card :bordered="false" class="table-card">
      <div class="table-toolbar">
        <a-tabs v-model:activeKey="metricKey" class="inline-tabs">
          <a-tab-pane
            v-for="tab in metricTabs"
            :key="tab.key"
            :tab="tab.label"
          />
        </a-tabs>
        <a-space :size="12">
          <span class="table-unit">单位：{{ currentUnit }}</span>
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
      title="质量指标数据导入"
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
        <a-form-item label="指标">
          <a-tag color="blue">{{ currentMetricLabel }}</a-tag>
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
            表头统一为：年份、1月~12月、年度。按年份覆盖写入当前指标。
          </div>
        </a-form-item>
      </a-form>
    </a-modal>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { message } from 'ant-design-vue'
import {
  UploadOutlined,
  DownloadOutlined,
  ExportOutlined
} from '@ant-design/icons-vue'
import * as XLSX from 'xlsx'

/** 年度废品率：滨海质量大屏 — 废品率/内废率/外废率 */
const STORAGE_KEY = 'mes_quality_indicator_data'

type MetricKey = 'defectRate' | 'innerRate' | 'outerRate'

const metricTabs: { key: MetricKey; label: string; unit: string }[] = [
  { key: 'defectRate', label: '废品率', unit: '%' },
  { key: 'innerRate', label: '内废率', unit: '%' },
  { key: 'outerRate', label: '外废率', unit: '%' }
]

const metricKey = ref<MetricKey>('defectRate')
const currentMetricLabel = computed(
  () => metricTabs.find((t) => t.key === metricKey.value)?.label ?? ''
)
const currentUnit = computed(
  () => metricTabs.find((t) => t.key === metricKey.value)?.unit ?? ''
)

const months = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']

const yearOptions = (() => {
  const y = new Date().getFullYear()
  return Array.from({ length: 5 }, (_, i) => String(y - 4 + i))
})()

/** 指标 → 年 → { months[12], annual } */
type MetricYearRow = { months: number[]; annual: number }
type QualityStore = Record<MetricKey, Record<string, MetricYearRow>>

function monthKey(year: string, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`
}

function buildYearRow(base: number, amp: number, yearSeed: number): MetricYearRow {
  const monthsData = months.map((_, mi) => {
    const raw =
      base + Math.sin(yearSeed * 0.55 + mi * 0.7) * amp + Math.cos(yearSeed + mi * 0.4) * amp * 0.35
    return Math.round(raw * 100) / 100
  })
  const annual = Math.round((monthsData.reduce((s, v) => s + v, 0) / 12) * 100) / 100
  return { months: monthsData, annual }
}

function defaultStore(): QualityStore {
  const bases: Record<MetricKey, { base: number; amp: number }> = {
    defectRate: { base: 2.6, amp: 0.35 },
    innerRate: { base: 1.5, amp: 0.25 },
    outerRate: { base: 1.1, amp: 0.2 }
  }
  const out = {} as QualityStore
  metricTabs.forEach(({ key }) => {
    const { base, amp } = bases[key]
    out[key] = {}
    yearOptions.forEach((y, yi) => {
      out[key][y] = buildYearRow(base, amp, Number(y) + yi)
    })
  })
  return out
}

function loadStore(): QualityStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      return { ...defaultStore(), ...(JSON.parse(raw) as QualityStore) }
    }
  } catch {
    // ignore
  }
  return defaultStore()
}

const store = reactive<QualityStore>(loadStore())

function persistStore() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
}

// ========== 表格：年份 | 1月~12月 | 年度 ==========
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
    const row = store[metricKey.value]?.[year]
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
    `导入【${currentMetricLabel.value}】：列含 年份、${months.join('、')}、年度（单位：${currentUnit.value}）。按年份覆盖写入。`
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
      if (!store[metric]) store[metric] = {}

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
            : Math.round((monthsData.reduce((s, v) => s + v, 0) / 12) * 100) / 100
        store[metric][year] = { months: monthsData, annual }
      })

      persistStore()
      message.success(`导入成功：${currentMetricLabel.value}`)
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
  const label = currentMetricLabel.value
  downloadWorkbook(`${label}模板.xlsx`, label, buildSheetRows())
}

const handleExport = () => {
  const label = currentMetricLabel.value
  downloadWorkbook(`${label}.xlsx`, label, buildSheetRows())
}
</script>

<style scoped>
.quality-indicator-import {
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
