<template>
  <div class="production-out-inbound-import">
    <a-card :bordered="false" class="table-card">
      <div class="table-toolbar">
        <span class="table-title">出产入库统计</span>
        <a-space :size="12">
          <span class="table-unit">单位：吨</span>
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

      <div class="year-bar">
        <span class="year-label">年份</span>
        <a-select v-model:value="selectedYear" style="width: 120px">
          <a-select-option v-for="y in yearOptions" :key="y" :value="y">
            {{ y }}年
          </a-select-option>
        </a-select>
        <span class="year-summary">
          年度出产 <b>{{ annualOutput }}</b> 吨　年度入库 <b>{{ annualInbound }}</b> 吨
        </span>
      </div>

      <!-- 行=月份，列=出产吨位、入库吨位；年度合计自动汇总 -->
      <a-table
        :columns="columns"
        :data-source="tableData"
        :pagination="false"
        row-key="key"
        :scroll="{ x: 720 }"
        size="middle"
        bordered
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'output' || column.key === 'inbound'">
            <span :class="{ 'cell-zero': !record[column.key] }">
              {{ formatValue(record[column.key]) }}
            </span>
          </template>
        </template>
        <template #summary>
          <a-table-summary fixed>
            <a-table-summary-row>
              <a-table-summary-cell :index="0" align="center">合计</a-table-summary-cell>
              <a-table-summary-cell :index="1" align="center">—</a-table-summary-cell>
              <a-table-summary-cell :index="2" class="sum-cell">{{ annualOutput }}</a-table-summary-cell>
              <a-table-summary-cell :index="3" class="sum-cell">{{ annualInbound }}</a-table-summary-cell>
            </a-table-summary-row>
          </a-table-summary>
        </template>
      </a-table>
    </a-card>

    <a-modal
      v-model:open="importModalVisible"
      title="出产入库统计导入"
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
        <a-form-item label="年份">
          <a-tag color="blue">{{ selectedYear }}年</a-tag>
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
            列含 月份、出产吨位、入库吨位（吨）。写入当前所选年份，按月覆盖；年度合计自动汇总。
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

/** 出产入库统计：年份 × 月份 | 出产吨位 | 入库吨位 — 滨海生产可视化大屏数据源 */
const STORAGE_KEY = 'mes_production_out_inbound'

const months = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']

const yearOptions = (() => {
  const y = new Date().getFullYear()
  return Array.from({ length: 6 }, (_, i) => String(y - 5 + i))
})()

const selectedYear = ref<string>(yearOptions[yearOptions.length - 1])

interface OutInboundRow {
  output: number
  inbound: number
}

/** YYYY-MM → 行 */
type OutInboundStore = Record<string, OutInboundRow>

function monthKey(year: string, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`
}

function round1(v: number): number {
  return Math.round(v * 10) / 10
}

function defaultStore(): OutInboundStore {
  const outBase = [218, 205, 236, 244, 252, 267, 249, 276, 281, 274, 289, 285]
  const inBase = [210, 198, 228, 239, 247, 259, 243, 268, 275, 269, 282, 280]
  const out: OutInboundStore = {}
  yearOptions.forEach((year, yi) => {
    const yearFactor = 1 + (yi - 3) * 0.04
    months.forEach((_, mi) => {
      const seed = Number(year) + mi * 17
      const jitter = ((seed * 13) % 21) / 100 - 0.1
      out[monthKey(year, mi)] = {
        output: round1(outBase[mi] * yearFactor * (1 + jitter)),
        inbound: round1(inBase[mi] * yearFactor * (1 + jitter * 0.8))
      }
    })
  })
  return out
}

function migrateLegacy(parsed: Record<string, unknown>): OutInboundStore {
  const def = defaultStore()
  const out: OutInboundStore = { ...def }
  const targetYear = selectedYear.value
  Object.entries(parsed).forEach(([key, value]) => {
    if (/^\d{4}-\d{2}$/.test(key)) {
      out[key] = value as OutInboundRow
      return
    }
    const mi = months.findIndex(
      (m) => key === m || key === m.replace('月', '') || key === `${Number(m.replace('月', ''))}月`
    )
    if (mi >= 0 && value && typeof value === 'object') {
      out[monthKey(targetYear, mi)] = value as OutInboundRow
    }
  })
  return out
}

function loadStore(): OutInboundStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return migrateLegacy(JSON.parse(raw) as Record<string, unknown>)
  } catch {
    // ignore
  }
  return defaultStore()
}

const store = reactive<OutInboundStore>(loadStore())

function persistStore() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
}

const columns = computed(() => [
  { title: '序号', key: 'index', dataIndex: 'index', width: 70, align: 'center' as const },
  { title: '月份', key: 'month', dataIndex: 'month', width: 100, align: 'center' as const },
  { title: '出产吨位', key: 'output', dataIndex: 'output', width: 140, align: 'center' as const },
  { title: '入库吨位', key: 'inbound', dataIndex: 'inbound', width: 140, align: 'center' as const }
])

const tableData = computed(() =>
  months.map((month, idx) => {
    const row = store[monthKey(selectedYear.value, idx)]
    return {
      key: month,
      index: idx + 1,
      month,
      output: row?.output ?? 0,
      inbound: row?.inbound ?? 0
    }
  })
)

const annualOutput = computed(() =>
  round1(tableData.value.reduce((s, r) => s + (Number(r.output) || 0), 0))
)
const annualInbound = computed(() =>
  round1(tableData.value.reduce((s, r) => s + (Number(r.inbound) || 0), 0))
)

const formatValue = (v: number | undefined) => {
  if (v === undefined || v === null || v === 0) return '-'
  return v
}

const importModalVisible = ref(false)
const fileList = ref<any[]>([])

const importTip = computed(
  () =>
    `导入【出产入库统计 · ${selectedYear.value}年】：列含 月份、出产吨位、入库吨位（吨）。写入 ${selectedYear.value} 年，按月覆盖。`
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
  const year = selectedYear.value
  const reader = new FileReader()
  reader.onload = (e) => {
    try {
      const data = new Uint8Array(e.target?.result as ArrayBuffer)
      const wb = XLSX.read(data, { type: 'array' })
      const ws = wb.Sheets[wb.SheetNames[0]]
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' })
      rows.forEach((row) => {
        const monthLabel = String(row['月份'] ?? row['月'] ?? '').trim()
        const mi = months.findIndex((m) => m === monthLabel || monthLabel === m.replace('月', ''))
        if (mi < 0) return
        store[monthKey(year, mi)] = {
          output: Number(row['出产吨位'] ?? row['出产'] ?? row['output'] ?? 0) || 0,
          inbound: Number(row['入库吨位'] ?? row['入库'] ?? row['inbound'] ?? 0) || 0
        }
      })
      persistStore()
      message.success(`导入成功：${year}年，滨海生产可视化大屏将同步展示`)
      handleImportCancel()
    } catch {
      message.error('解析 Excel 失败，请检查文件格式')
    }
  }
  reader.readAsArrayBuffer(file)
}

function downloadWorkbook(filename: string, sheetName: string, data: unknown[][]) {
  const ws = XLSX.utils.aoa_to_sheet(data)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, sheetName)
  XLSX.writeFile(wb, filename)
}

function sheetRows() {
  return [
    ['月份', '出产吨位', '入库吨位'],
    ...tableData.value.map((r) => [r.month, r.output, r.inbound]),
    ['年度合计', annualOutput.value, annualInbound.value]
  ]
}

const handleDownloadTemplate = () => {
  const empty = sheetRows().map((row, i) =>
    i === 0 || i === sheetRows().length - 1
      ? row
      : row.map((cell, ci) => (ci === 0 ? cell : ''))
  )
  downloadWorkbook('出产入库统计模板.xlsx', '出产入库统计', empty)
}

const handleExport = () => {
  downloadWorkbook(`出产入库统计-${selectedYear.value}.xlsx`, '出产入库统计', sheetRows())
}
</script>

<style scoped>
.production-out-inbound-import {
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

.table-title {
  font-size: 15px;
  font-weight: 600;
}

.table-unit {
  color: #666;
  font-size: 13px;
}

.year-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}

.year-label {
  color: #555;
  font-size: 13px;
}

.year-summary {
  color: #666;
  font-size: 13px;
}

.year-summary b {
  color: #0891b2;
  font-variant-numeric: tabular-nums;
}

.sum-cell {
  font-weight: 600;
  color: #0891b2;
  font-variant-numeric: tabular-nums;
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
