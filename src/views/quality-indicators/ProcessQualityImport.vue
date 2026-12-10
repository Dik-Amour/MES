<template>
  <div class="process-quality-import">
    <a-card :bordered="false" class="table-card">
      <div class="table-toolbar">
        <a-tabs v-model:activeKey="categoryKey" class="inline-tabs">
          <a-tab-pane
            v-for="cat in categoryTabs"
            :key="cat.key"
            :tab="cat.label"
          />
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

      <!-- 月度：年份 + 月份行；各产线问题/整改 -->
      <div class="year-bar">
        <span class="year-label">年份</span>
        <a-select v-model:value="selectedYear" style="width: 120px">
          <a-select-option v-for="y in yearOptions" :key="y" :value="y">
            {{ y }}年
          </a-select-option>
        </a-select>
      </div>
      <a-table
        :columns="monthlyColumns"
        :data-source="monthlyTableData"
        :pagination="false"
        row-key="key"
        :scroll="{ x: 1100 }"
        size="middle"
        bordered
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'issue' || column.key === 'closed'">
            <span :class="{ 'cell-zero': !record[column.key] }">
              {{ record[column.key] }}
            </span>
          </template>
        </template>
      </a-table>
    </a-card>

    <a-modal
      v-model:open="importModalVisible"
      :title="`工艺质量分析导入 · ${currentCategoryLabel}`"
      :width="680"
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
        <a-form-item label="分类">
          <a-tag color="blue">{{ currentCategoryLabel }}</a-tag>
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
            列含 月份、各产线问题数/整改封闭数（个）。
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

/** 工艺质量分析导入：分类 Tab；仅月度 */
const STORAGE_KEY = 'mes_quality_process_import'

const lineNames = ['造型线', '熔炼线', '清理线'] as const
type LineName = (typeof lineNames)[number]

const categoryTabs = [
  { key: 'audit', label: '工艺分层审核' },
  { key: 'discipline', label: '工艺纪律检查' },
  { key: 'patrol', label: '工艺质量巡查' }
] as const

type CategoryKey = (typeof categoryTabs)[number]['key']

interface LineCount {
  issue: number
  closed: number
}

/** 分类 → 年-月 → 产线 → 计数（仅月度） */
type MonthlyStore = Record<CategoryKey, Record<string, Record<string, LineCount>>>

const categoryKey = ref<CategoryKey>('audit')
const selectedYear = ref<string>('')

const yearOptions = (() => {
  const y = new Date().getFullYear()
  return Array.from({ length: 5 }, (_, i) => String(y - 4 + i))
})()

selectedYear.value = yearOptions[yearOptions.length - 1]

const months = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']

const currentCategoryLabel = computed(
  () => categoryTabs.find((c) => c.key === categoryKey.value)?.label ?? ''
)

function monthKey(year: string, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`
}

function defaultStore(): MonthlyStore {
  const out = {} as MonthlyStore
  const bases: Record<string, Record<string, LineCount>> = {
    audit: {
      造型线: { issue: 60, closed: 58 },
      熔炼线: { issue: 46, closed: 45 },
      清理线: { issue: 47, closed: 45 }
    },
    discipline: {
      造型线: { issue: 84, closed: 82 },
      熔炼线: { issue: 42, closed: 42 },
      清理线: { issue: 67, closed: 65 }
    },
    patrol: {
      造型线: { issue: 12, closed: 11 },
      熔炼线: { issue: 15, closed: 14 },
      清理线: { issue: 13, closed: 11 }
    }
  }

  categoryTabs.forEach(({ key }) => {
    out[key] = {}
    yearOptions.forEach((y, yi) => {
      months.forEach((_, mi) => {
        const mRow: Record<string, LineCount> = {}
        lineNames.forEach((line, li) => {
          const b = bases[key][line]
          const seed = yi * 13 + mi * 7 + li * 3 + Number(y)
          const jitter = ((seed * 17) % 20) / 100
          const issue = Math.max(0, Math.round((b.issue / 12) * (0.85 + jitter)))
          mRow[line] = {
            issue,
            closed: Math.min(issue, Math.round(issue * (0.92 + (seed % 8) / 100)))
          }
        })
        out[key][monthKey(y, mi)] = mRow
      })
    })
  })
  return out
}

function loadStore(): MonthlyStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MonthlyStore>
      const def = defaultStore()
      // 兼容旧结构 { annual, monthly } 或直接 MonthlyStore
      if (parsed && (parsed as any).monthly) {
        const legacy = parsed as any
        return { ...def, ...legacy.monthly }
      }
      return { ...def, ...parsed }
    }
  } catch {
    // ignore
  }
  return defaultStore()
}

const store = reactive<MonthlyStore>(loadStore())

function persistStore() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
}

// ========== 月度表：月份 | 三产线（问题/整改） ==========
const monthlyColumns = computed(() => {
  const cols = [
    { title: '序号', key: 'index', dataIndex: 'index', width: 60, align: 'center' as const },
    { title: '月份', key: 'month', dataIndex: 'month', width: 80, align: 'center' as const }
  ]
  lineNames.forEach((line) => {
    cols.push(
      { title: `${line}问题数`, key: `${line}-issue`, dataIndex: `${line}-issue`, width: 100, align: 'center' as const },
      { title: `${line}整改`, key: `${line}-closed`, dataIndex: `${line}-closed`, width: 100, align: 'center' as const }
    )
  })
  return cols
})

const monthlyTableData = computed(() =>
  months.map((month, idx) => {
    const key = monthKey(selectedYear.value, idx)
    const byLine = store[categoryKey.value]?.[key] ?? {}
    const row: Record<string, any> = {
      key: month,
      index: idx + 1,
      month
    }
    lineNames.forEach((line) => {
      const c = byLine[line] ?? { issue: 0, closed: 0 }
      row[`${line}-issue`] = c.issue
      row[`${line}-closed`] = c.closed
    })
    return row
  })
)

// ========== 导入 ==========
const importModalVisible = ref(false)
const fileList = ref<any[]>([])

const importTip = computed(
  () =>
    `导入【${currentCategoryLabel.value} · 月度】：年份 ${selectedYear.value}；列含 月份、造型线问题数/整改封闭数、熔炼线…、清理线…（个）。`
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

function pickLineCount(row: Record<string, unknown>, line: string): LineCount {
  const issue =
    Number(row[`${line}问题数`] ?? row[`${line}-issue`] ?? row[`${line}_issue`] ?? 0) || 0
  const closed =
    Number(row[`${line}整改封闭数`] ?? row[`${line}整改`] ?? row[`${line}-closed`] ?? 0) || 0
  return { issue, closed }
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
      const cat = categoryKey.value
      const year = selectedYear.value
      if (!store[cat]) store[cat] = {}
      rows.forEach((row) => {
        const monthLabel = String(row['月份'] ?? row['月'] ?? '').trim()
        const mi = months.findIndex((m) => m === monthLabel || monthLabel === m.replace('月', ''))
        if (mi < 0) return
        const key = monthKey(year, mi)
        const lineRow: Record<string, LineCount> = {}
        lineNames.forEach((line) => {
          lineRow[line] = pickLineCount(row, line)
        })
        store[cat][key] = lineRow
      })
      persistStore()
      message.success(`导入成功：${currentCategoryLabel.value}`)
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

function monthlySheetRows() {
  return [
    ['月份', ...lineNames.flatMap((l) => [`${l}问题数`, `${l}整改封闭数`])],
    ...monthlyTableData.value.map((r) => [
      r.month,
      ...lineNames.flatMap((l) => [r[`${l}-issue`] ?? 0, r[`${l}-closed`] ?? 0])
    ])
  ]
}

const handleDownloadTemplate = () => {
  const label = currentCategoryLabel.value
  const empty = monthlySheetRows().map((row, i) =>
    i === 0 ? row : row.map((cell, ci) => (ci === 0 ? cell : ''))
  )
  downloadWorkbook(`工艺质量-${label}-月度模板.xlsx`, '月度', empty)
}

const handleExport = () => {
  const label = currentCategoryLabel.value
  downloadWorkbook(`工艺质量-${label}-月度.xlsx`, '月度', monthlySheetRows())
}
</script>

<style scoped>
.process-quality-import {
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
