<template>
  <div class="person-training-import">
    <a-card :bordered="false" class="table-card">
      <div class="table-toolbar">
        <span class="table-title">人员培训统计</span>
        <a-space :size="12">
          <span class="table-unit">学时 / 人</span>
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
      </div>

      <!-- 行=月份，列=培训总学时、培训人数；人均=总学时/人数（自动） -->
      <a-table
        :columns="columns"
        :data-source="tableData"
        :pagination="false"
        row-key="key"
        size="middle"
        bordered
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'totalHours' || column.key === 'headcount'">
            <span :class="{ 'cell-zero': !record[column.key] }">
              {{ formatValue(record[column.key]) }}
            </span>
          </template>
          <template v-else-if="column.key === 'perCapita'">
            <span class="per-capita">{{ record.perCapita }}</span>
          </template>
        </template>
      </a-table>
    </a-card>

    <a-modal
      v-model:open="importModalVisible"
      title="人员培训统计导入"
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
            列含 月份、培训总学时、培训人数。人均培训学时 = 总学时 ÷ 人数（自动计算）。写入当前所选年份。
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

/** 人员培训统计：年份 × 月份 | 培训总学时 | 培训人数 — 人均培训学时数据源 */
const STORAGE_KEY = 'mes_personnel_training_stats'

const months = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']

const yearOptions = (() => {
  const y = new Date().getFullYear()
  return Array.from({ length: 5 }, (_, i) => String(y - 4 + i))
})()

const selectedYear = ref<string>(yearOptions[yearOptions.length - 1])

interface TrainingRow {
  totalHours: number
  headcount: number
}

/** YYYY-MM → 行 */
type TrainingStore = Record<string, TrainingRow>

function monthKey(year: string, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`
}

function defaultStore(): TrainingStore {
  const baseHours = [2800, 3200, 3000, 3500, 3300, 3600, 3800, 3700, 4000, 3900, 4100, 4200]
  const baseHead = [80, 85, 82, 88, 86, 90, 92, 91, 95, 94, 96, 98]
  const out: TrainingStore = {}
  yearOptions.forEach((year, yi) => {
    const yearFactor = 1 + (yi - 2) * 0.04
    months.forEach((_, mi) => {
      out[monthKey(year, mi)] = {
        totalHours: Math.round(baseHours[mi] * yearFactor),
        headcount: Math.max(1, Math.round(baseHead[mi] * (1 + (yi - 2) * 0.02)))
      }
    })
  })
  return out
}

/** 旧结构：仅月份键 → 归入当前默认年份 */
function migrateLegacy(parsed: Record<string, unknown>): TrainingStore {
  const def = defaultStore()
  const out: TrainingStore = { ...def }
  const targetYear = selectedYear.value
  Object.entries(parsed).forEach(([key, value]) => {
    if (/^\d{4}-\d{2}$/.test(key)) {
      out[key] = value as TrainingRow
      return
    }
    const mi = months.findIndex(
      (m) => key === m || key === m.replace('月', '') || key === `${Number(m.replace('月', ''))}月`
    )
    if (mi >= 0 && value && typeof value === 'object') {
      out[monthKey(targetYear, mi)] = value as TrainingRow
    }
  })
  return out
}

function loadStore(): TrainingStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return migrateLegacy(JSON.parse(raw) as Record<string, unknown>)
  } catch {
    // ignore
  }
  return defaultStore()
}

const store = reactive<TrainingStore>(loadStore())

function persistStore() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
}

function perCapitaOf(row: TrainingRow | undefined): string {
  if (!row || !row.headcount) return '-'
  return ((row.totalHours / row.headcount) * 10) / 10 === 0
    ? '-'
    : (row.totalHours / row.headcount).toFixed(1)
}

const columns = computed(() => [
  { title: '序号', key: 'index', dataIndex: 'index', width: 60, align: 'center' as const },
  { title: '月份', key: 'month', dataIndex: 'month', width: 90, align: 'center' as const },
  { title: '培训总学时', key: 'totalHours', dataIndex: 'totalHours', width: 140, align: 'center' as const },
  { title: '培训人数', key: 'headcount', dataIndex: 'headcount', width: 120, align: 'center' as const },
  { title: '人均培训学时', key: 'perCapita', dataIndex: 'perCapita', width: 140, align: 'center' as const }
])

const tableData = computed(() =>
  months.map((month, idx) => {
    const row = store[monthKey(selectedYear.value, idx)]
    return {
      key: month,
      index: idx + 1,
      month,
      totalHours: row?.totalHours ?? 0,
      headcount: row?.headcount ?? 0,
      perCapita: perCapitaOf(row)
    }
  })
)

const formatValue = (v: number | undefined) => {
  if (v === undefined || v === null || v === 0) return '-'
  return v
}

const importModalVisible = ref(false)
const fileList = ref<any[]>([])

const importTip = computed(
  () =>
    `导入【人员培训统计 · ${selectedYear.value}年】：列含 月份、培训总学时、培训人数。人均培训学时自动计算。写入 ${selectedYear.value} 年。`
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
          totalHours: Number(row['培训总学时'] ?? row['totalHours'] ?? 0) || 0,
          headcount: Number(row['培训人数'] ?? row['headcount'] ?? 0) || 0
        }
      })
      persistStore()
      message.success(`导入成功：${year}年，人员大屏「人均培训学时」将同步展示`)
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
    ['月份', '培训总学时', '培训人数'],
    ...tableData.value.map((r) => [r.month, r.totalHours, r.headcount])
  ]
}

const handleDownloadTemplate = () => {
  const empty = sheetRows().map((row, i) =>
    i === 0 ? row : row.map((cell, ci) => (ci === 0 ? cell : ''))
  )
  downloadWorkbook('人员培训统计模板.xlsx', '人员培训统计', empty)
}

const handleExport = () => {
  downloadWorkbook(`人员培训统计-${selectedYear.value}.xlsx`, '人员培训统计', sheetRows())
}
</script>

<style scoped>
.person-training-import {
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
  gap: 8px;
  margin-bottom: 12px;
}

.year-label {
  color: #555;
  font-size: 13px;
}

.per-capita {
  color: #0891b2;
  font-weight: 600;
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
