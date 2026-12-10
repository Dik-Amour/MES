<template>
  <div class="person-position-import">
    <a-card :bordered="false" class="table-card">
      <div class="table-toolbar">
        <span class="table-title">人员岗位统计</span>
        <a-space :size="12">
          <span class="table-unit">单位：人</span>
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

      <!-- 行=月份，列=七个岗位 -->
      <a-table
        :columns="columns"
        :data-source="tableData"
        :pagination="false"
        row-key="key"
        :scroll="{ x: 1200 }"
        size="middle"
        bordered
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key.startsWith('p')">
            <span :class="{ 'cell-zero': !record[column.key] }">
              {{ formatValue(record[column.key]) }}
            </span>
          </template>
        </template>
      </a-table>
    </a-card>

    <a-modal
      v-model:open="importModalVisible"
      title="人员岗位统计导入"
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
            列含 月份、七个岗位名称（单位：人）。写入当前所选年份，按月覆盖。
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

/** 人员岗位统计：年份 × 月份 × 七岗位（人）— 人员大屏岗位模块数据源 */
const STORAGE_KEY = 'mes_personnel_position_stats'

const months = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']

const yearOptions = (() => {
  const y = new Date().getFullYear()
  return Array.from({ length: 5 }, (_, i) => String(y - 4 + i))
})()

const selectedYear = ref<string>(yearOptions[yearOptions.length - 1])

const positionNames = [
  '一线工人',
  '生产辅助',
  '工程技术',
  '技术支持',
  '管理人员',
  '见习大学生',
  '领导干部'
]

/** YYYY-MM → 岗位 → 人数 */
type PositionStore = Record<string, Record<string, number>>

function monthKey(year: string, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`
}

function defaultStore(): PositionStore {
  const bases = [186, 72, 56, 48, 42, 28, 18]
  const out: PositionStore = {}
  yearOptions.forEach((year, yi) => {
    months.forEach((month, mi) => {
      const row: Record<string, number> = {}
      positionNames.forEach((name, pi) => {
        const seed = mi * 7 + pi * 13 + yi * 11 + Number(year)
        const jitter = ((seed * 17) % 9) - 4
        row[name] = Math.max(0, bases[pi] + jitter)
      })
      out[monthKey(year, mi)] = row
    })
  })
  return out
}

/** 旧结构：仅月份键（1月…）→ 归入当前默认年份，避免历史数据丢失 */
function migrateLegacy(parsed: Record<string, unknown>): PositionStore {
  const def = defaultStore()
  const out: PositionStore = { ...def }
  const targetYear = selectedYear.value
  Object.entries(parsed).forEach(([key, value]) => {
    if (/^\d{4}-\d{2}$/.test(key)) {
      out[key] = value as Record<string, number>
      return
    }
    // 旧：'1月' / '1'
    const mi = months.findIndex(
      (m) => key === m || key === m.replace('月', '') || key === `${Number(m.replace('月', ''))}月`
    )
    if (mi >= 0 && value && typeof value === 'object') {
      out[monthKey(targetYear, mi)] = value as Record<string, number>
    }
  })
  return out
}

function loadStore(): PositionStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return migrateLegacy(JSON.parse(raw) as Record<string, unknown>)
  } catch {
    // ignore
  }
  return defaultStore()
}

const store = reactive<PositionStore>(loadStore())

function persistStore() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
}

const columns = computed(() => [
  { title: '序号', key: 'index', dataIndex: 'index', width: 60, align: 'center' as const },
  { title: '月份', key: 'month', dataIndex: 'month', width: 90, align: 'center' as const },
  ...positionNames.map((name, i) => ({
    title: name,
    key: `p${i}`,
    dataIndex: `p${i}`,
    width: 110,
    align: 'center' as const
  }))
])

const tableData = computed(() =>
  months.map((month, idx) => {
    const row = store[monthKey(selectedYear.value, idx)] ?? {}
    const item: Record<string, any> = {
      key: month,
      index: idx + 1,
      month
    }
    positionNames.forEach((name, i) => {
      item[`p${i}`] = row[name] ?? 0
    })
    return item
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
    `导入【人员岗位统计 · ${selectedYear.value}年】：列含 月份、${positionNames.join('、')}（单位：人）。写入 ${selectedYear.value} 年，按月覆盖。`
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
        const key = monthKey(year, mi)
        if (!store[key]) store[key] = {}
        positionNames.forEach((name) => {
          const raw = row[name]
          if (raw === undefined || raw === null || raw === '') return
          store[key][name] = Number(raw) || 0
        })
      })
      persistStore()
      message.success(`导入成功：${year}年，人员大屏「人员岗位统计」将同步展示`)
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
    ['月份', ...positionNames],
    ...tableData.value.map((r) => [
      r.month,
      ...positionNames.map((_, i) => r[`p${i}`] ?? 0)
    ])
  ]
}

const handleDownloadTemplate = () => {
  const empty = sheetRows().map((row, i) =>
    i === 0 ? row : row.map((cell, ci) => (ci === 0 ? cell : ''))
  )
  downloadWorkbook('人员岗位统计模板.xlsx', '人员岗位统计', empty)
}

const handleExport = () => {
  downloadWorkbook(`人员岗位统计-${selectedYear.value}.xlsx`, '人员岗位统计', sheetRows())
}
</script>

<style scoped>
.person-position-import {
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

.cell-zero {
  color: #bbb;
}

.upload-tip {
  margin-top: 8px;
  color: #888;
  font-size: 12px;
}
</style>
