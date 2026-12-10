<template>
  <div class="subject-cost-import">
    <!-- 科目成本：年度 / 月度；行=时间，列=科目 -->
    <a-card :bordered="false" class="table-card">
      <div class="table-toolbar">
        <a-tabs v-model:activeKey="periodTab" class="inline-tabs">
          <a-tab-pane key="annual" tab="年度" />
          <a-tab-pane key="monthly" tab="月度" />
        </a-tabs>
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
      </div>

      <!-- 年度：行=年份，列=科目 -->
      <a-table
        v-if="periodTab === 'annual'"
        :columns="annualColumns"
        :data-source="annualTableData"
        :pagination="false"
        row-key="key"
        :scroll="{ x: 1100 }"
        size="middle"
        bordered
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key.startsWith('s')">
            <span :class="{ 'cell-zero': !record[column.key] }">
              {{ formatValue(record[column.key]) }}
            </span>
          </template>
        </template>
      </a-table>

      <!-- 月度：行=年-月，列=科目；近五年每月 -->
      <a-table
        v-else
        :columns="monthlyColumns"
        :data-source="monthlyTableData"
        :pagination="false"
        row-key="key"
        :scroll="{ x: 1200 }"
        size="middle"
        bordered
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key.startsWith('s')">
            <span :class="{ 'cell-zero': !record[column.key] }">
              {{ formatValue(record[column.key]) }}
            </span>
          </template>
        </template>
      </a-table>
    </a-card>

    <!-- 导入弹窗 -->
    <a-modal
      v-model:open="importModalVisible"
      title="科目成本导入"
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
        <a-form-item label="数据周期">
          <a-tag color="blue">{{ periodTab === 'annual' ? '年度' : '月度' }}</a-tag>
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
            表头为科目（列固定），首列为时间；按时间+科目覆盖写入。时间可追加，无需改表头结构。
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

/**
 * 科目成本：科目作表头（列固定），时间作行（可追加）。
 * 单表逻辑：annual[年][科目]、monthly[年-月][科目]
 * 不做一科目一表。
 */
const STORAGE_KEY = 'mes_cost_subject_data'

const subjectNames = [
  '原材料成本',
  '辅助材料成本',
  '燃动力成本',
  '设备维修成本',
  '废品损失成本',
  '工具工装成本',
  '机物料成本',
  '低值易耗成本'
]

const months = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']

const yearOptions = (() => {
  const y = new Date().getFullYear()
  return Array.from({ length: 5 }, (_, i) => String(y - 4 + i))
})()

type PeriodTab = 'annual' | 'monthly'

/** 行=时间键，列=科目 */
type SubjectCostStore = {
  /** 年 → 科目 → 元（大屏展示时再除以出产数折算为元/吨） */
  annual: Record<string, Record<string, number>>
  /** YYYY-MM → 科目 → 元（大屏展示时再除以出产数折算为元/吨） */
  monthly: Record<string, Record<string, number>>
}

function monthKey(year: string, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`
}

function defaultStore(): SubjectCostStore {
  const bases: Record<string, number> = {
    原材料成本: 3427,
    辅助材料成本: 1929,
    燃动力成本: 1631,
    设备维修成本: 201,
    废品损失成本: 145,
    工具工装成本: 430,
    机物料成本: 31,
    低值易耗成本: 53
  }
  const annual: Record<string, Record<string, number>> = {}
  const monthly: Record<string, Record<string, number>> = {}
  yearOptions.forEach((year, yi) => {
    const yearRow: Record<string, number> = {}
    subjectNames.forEach((name, si) => {
      const base = bases[name] ?? 100
      const yearFactor = 1 + (yi - 2) * 0.03
      yearRow[name] = Math.round(base * yearFactor * 10) / 10
    })
    annual[year] = yearRow
    months.forEach((_, mi) => {
      const row: Record<string, number> = {}
      subjectNames.forEach((name, si) => {
        const base = bases[name] ?? 100
        const yearFactor = 1 + (yi - 2) * 0.03
        const seed = si * 7 + yi * 13 + mi + Number(year)
        const raw =
          base * yearFactor +
          Math.sin(seed * 0.6 + mi * 0.7) * Math.max(base * 0.06, 2) +
          Math.cos(seed + mi * 0.4) * Math.max(base * 0.03, 1)
        row[name] = Math.round(raw * 10) / 10
      })
      monthly[monthKey(year, mi)] = row
    })
  })
  return { annual, monthly }
}

function loadStore(): SubjectCostStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as SubjectCostStore
  } catch {
    // ignore
  }
  return defaultStore()
}

const store = reactive<SubjectCostStore>(loadStore())

function persistStore() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
}

const periodTab = ref<PeriodTab>('annual')

const activeYears = computed(() => yearOptions)

/** 年度列：时间 + 各科目 */
const annualColumns = computed(() => [
  { title: '序号', key: 'index', dataIndex: 'index', width: 70, align: 'center' as const, fixed: 'left' as const },
  { title: '年份', key: 'time', dataIndex: 'time', width: 100, align: 'center' as const, fixed: 'left' as const },
  ...subjectNames.map((s, i) => ({
    title: s,
    key: `s${i}`,
    dataIndex: `s${i}`,
    width: 120,
    align: 'center' as const
  }))
])

const annualTableData = computed(() =>
  activeYears.value.map((year, idx) => {
    const row: Record<string, any> = {
      key: year,
      index: idx + 1,
      time: `${year}年`
    }
    subjectNames.forEach((s, i) => {
      row[`s${i}`] = store.annual[year]?.[s] ?? 0
    })
    return row
  })
)

/** 月度列：时间（年-月）+ 各科目 */
const monthlyColumns = computed(() => [
  { title: '序号', key: 'index', dataIndex: 'index', width: 70, align: 'center' as const, fixed: 'left' as const },
  { title: '年月', key: 'time', dataIndex: 'time', width: 100, align: 'center' as const, fixed: 'left' as const },
  ...subjectNames.map((s, i) => ({
    title: s,
    key: `s${i}`,
    dataIndex: `s${i}`,
    width: 120,
    align: 'center' as const
  }))
])

const monthlyTableData = computed(() => {
  const rows: Record<string, any>[] = []
  let index = 0
  activeYears.value.forEach((year) => {
    months.forEach((_, mi) => {
      const key = monthKey(year, mi)
      index += 1
      const row: Record<string, any> = {
        key,
        index,
        time: key
      }
      subjectNames.forEach((s, i) => {
        row[`s${i}`] = store.monthly[key]?.[s] ?? 0
      })
      rows.push(row)
    })
  })
  return rows
})

const formatValue = (v: number | undefined) => {
  if (v === undefined || v === null || v === 0) return '-'
  return v
}

// ========== 导入 ==========
const importModalVisible = ref(false)
const fileList = ref<any[]>([])

const importTip = computed(() => {
  if (periodTab.value === 'annual') {
    return `导入【年度科目成本】：首列「年份」（如 2026 或 2026年），表头为各科目（单位：元）。大屏展示时由后端除以出产数折算为元/吨。`
  }
  return `导入【月度科目成本】：首列「年月」（如 2026-01 或 2026年1月），表头为各科目（单位：元）。近五年每月均可导入/追加；大屏展示时由后端除以出产数折算为元/吨。`
})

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

function normalizeTimeCell(raw: unknown, mode: 'year' | 'month'): string | null {
  if (raw === undefined || raw === null || raw === '') return null
  if (typeof raw === 'number') {
    // Excel 可能存成日期序列或纯数字年份
    if (mode === 'year' && raw > 1900 && raw < 3000) return String(Math.round(raw))
    return null
  }
  const text = String(raw).trim()
  if (mode === 'year') {
    const m = text.match(/(\d{4})/)
    return m ? m[1] : null
  }
  // 2026-01 / 2026/1 / 2026年1月
  const m = text.match(/(\d{4})\D{0,2}(\d{1,2})?/)
  if (!m) return null
  const year = m[1]
  if (m[2]) return monthKey(year, Number(m[2]) - 1)
  return null
}

function pickSubjectColumns(headers: string[]): string[] {
  return subjectNames.filter((s) => headers.includes(s))
}

function applyAnnualImport(rows: Record<string, unknown>[], headers: string[]) {
  const cols = pickSubjectColumns(headers)
  if (!cols.length) {
    message.warning('未识别到科目表头')
    return
  }
  rows.forEach((row) => {
    const year =
      normalizeTimeCell(row['年份'] ?? row['时间'] ?? row['year'] ?? Object.values(row)[0], 'year') ??
      normalizeTimeCell(Object.keys(row)[0], 'year')
    if (!year) return
    if (!store.annual[year]) store.annual[year] = {}
    cols.forEach((name) => {
      const raw = row[name]
      if (raw === undefined || raw === null || raw === '') return
      store.annual[year][name] = Number(raw) || 0
    })
  })
}

function applyMonthlyImport(rows: Record<string, unknown>[], headers: string[]) {
  const cols = pickSubjectColumns(headers)
  if (!cols.length) {
    message.warning('未识别到科目表头')
    return
  }
  rows.forEach((row) => {
    const timeKey =
      normalizeTimeCell(row['年月'] ?? row['时间'] ?? row['month'] ?? Object.values(row)[0], 'month') ??
      null
    if (!timeKey) return
    if (!store.monthly[timeKey]) store.monthly[timeKey] = {}
    cols.forEach((name) => {
      const raw = row[name]
      if (raw === undefined || raw === null || raw === '') return
      store.monthly[timeKey][name] = Number(raw) || 0
    })
  })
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
      const headers = (ws['!ref']
        ? XLSX.utils.sheet_to_json<string[]>(ws, { header: 1 })[0] ?? []
        : []) as string[]
      const headerRow = headers.map((h) => String(h ?? '').trim())
      if (periodTab.value === 'annual') applyAnnualImport(rows, headerRow)
      else applyMonthlyImport(rows, headerRow)
      persistStore()
      message.success('导入成功，成本大屏将同步展示')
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

const handleDownloadTemplate = () => {
  if (periodTab.value === 'annual') {
    downloadWorkbook('科目成本-年度模板.xlsx', '年度', [
      ['年份', ...subjectNames],
      ...yearOptions.map((y) => [y, ...subjectNames.map((s) => store.annual[y]?.[s] ?? 0)])
    ])
    return
  }
  downloadWorkbook('科目成本-月度模板.xlsx', '月度', [
    ['年月', ...subjectNames],
    ...yearOptions.flatMap((y) =>
      months.map((_, mi) => {
        const key = monthKey(y, mi)
        return [key, ...subjectNames.map((s) => store.monthly[key]?.[s] ?? 0)]
      })
    )
  ])
}

const handleExport = () => {
  if (periodTab.value === 'annual') {
    downloadWorkbook('科目成本-年度.xlsx', '年度', [
      ['年份', ...subjectNames],
      ...annualTableData.value.map((r) => [
        r.time,
        ...subjectNames.map((_, i) => r[`s${i}`] ?? 0)
      ])
    ])
    return
  }
  downloadWorkbook('科目成本-月度.xlsx', '月度', [
    ['年月', ...subjectNames],
    ...monthlyTableData.value.map((r) => [
      r.time,
      ...subjectNames.map((_, i) => r[`s${i}`] ?? 0)
    ])
  ])
}
</script>

<style scoped>
.subject-cost-import {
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
