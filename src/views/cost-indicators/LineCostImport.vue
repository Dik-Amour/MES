<template>
  <div class="line-cost-import">
    <a-card :bordered="false" class="table-card">
      <div class="table-toolbar">
        <a-tabs v-model:activeKey="activeLine" class="inline-tabs">
          <a-tab-pane v-for="line in lineNames" :key="line" :tab="line" />
        </a-tabs>
        <a-space :size="12">
          <span class="table-unit">单位：元　产线：{{ activeLine }}</span>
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
        <span class="year-label">月度年份</span>
        <a-select v-model:value="selectedYear" style="width: 120px">
          <a-select-option v-for="y in yearOptions" :key="y" :value="y">
            {{ y }}年
          </a-select-option>
        </a-select>
      </div>

      <!-- 月度：行=月份，表头=成本项（含合计） -->
      <a-table
        :columns="monthlyColumns"
        :data-source="monthlyTableData"
        :pagination="false"
        row-key="key"
        :scroll="{ x: 1200 }"
        size="middle"
        bordered
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key.startsWith('s') || column.key === 'total'">
            <span :class="{ 'cell-zero': !record[column.key] }">
              {{ formatValue(record[column.key]) }}
            </span>
          </template>
        </template>
      </a-table>
    </a-card>

    <a-modal
      v-model:open="importModalVisible"
      :title="`产线成本导入 · ${activeLine}`"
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
            仅支持 .xlsx、.xls；单位为元。表头为各成本项，行=月份，写入当前产线，供大屏产线成本分析及弹框使用。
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
 * 产线成本管理：Tab = 造型 / 熔炼 / 清理
 * 月度表：行=月份，表头=成本项（与大屏弹框科目一致）
 * 单位：元
 */
const STORAGE_KEY = 'mes_cost_line_data'

const lineNames = ['造型', '熔炼', '清理'] as const
type LineName = (typeof lineNames)[number]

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

const activeLine = ref<LineName>('造型')
const selectedYear = ref<string>(yearOptions[yearOptions.length - 1])

type LineCostStore = {
  /** YYYY-MM → 产线 → 合计 */
  monthly: Record<string, Record<string, number>>
  /** 年 → 产线 → 合计 */
  annual: Record<string, Record<string, number>>
  /** YYYY-MM → 产线 → 成本项 → 元（月度表头/弹框） */
  subjects: Record<string, Record<string, Record<string, number>>>
}

function monthKey(year: string, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`
}

/** 各产线基准成本项（元），用于生成默认月度明细 */
const subjectBases: Record<LineName, Record<string, number>> = {
  造型: {
    原材料成本: 1680,
    辅助材料成本: 820,
    燃动力成本: 650,
    设备维修成本: 380,
    废品损失成本: 210,
    工具工装成本: 260,
    机物料成本: 120,
    低值易耗成本: 80
  },
  熔炼: {
    原材料成本: 2860,
    辅助材料成本: 980,
    燃动力成本: 1120,
    设备维修成本: 320,
    废品损失成本: 180,
    工具工装成本: 140,
    机物料成本: 65,
    低值易耗成本: 35
  },
  清理: {
    原材料成本: 520,
    辅助材料成本: 360,
    燃动力成本: 280,
    设备维修成本: 410,
    废品损失成本: 240,
    工具工装成本: 150,
    机物料成本: 95,
    低值易耗成本: 45
  }
}

function sumSubjects(map: Record<string, number>): number {
  return Object.values(map).reduce((s, v) => s + (Number(v) || 0), 0)
}

function defaultStore(): LineCostStore {
  const monthly: Record<string, Record<string, number>> = {}
  const annual: Record<string, Record<string, number>> = {}
  const subjects: Record<string, Record<string, Record<string, number>>> = {}

  yearOptions.forEach((year, yi) => {
    const yearRow: Record<string, number> = {}
    lineNames.forEach((line) => {
      const bases = subjectBases[line]
      const yearFactor = 1 + (yi - 2) * 0.03
      const yearSubjects: Record<string, number> = {}
      subjectNames.forEach((name) => {
        yearSubjects[name] = Math.round((bases[name] ?? 0) * yearFactor * 10) / 10
      })
      yearRow[line] = Math.round(sumSubjects(yearSubjects) * 10) / 10
    })
    annual[year] = yearRow

    months.forEach((_, mi) => {
      const key = monthKey(year, mi)
      subjects[key] = {}
      monthly[key] = {}
      lineNames.forEach((line, li) => {
        const bases = subjectBases[line]
        const yearFactor = 1 + (yi - 2) * 0.03
        const seed = li * 11 + yi * 13 + mi + Number(year)
        const monthRow: Record<string, number> = {}
        subjectNames.forEach((name, si) => {
          const base = bases[name] ?? 0
          const amp = Math.max(base * 0.06, 2)
          const delta = Math.sin(seed * 0.5 + mi * 0.6 + si) * amp
          monthRow[name] = Math.round((base * yearFactor + delta) * 10) / 10
        })
        subjects[key][line] = monthRow
        monthly[key][line] = Math.round(sumSubjects(monthRow) * 10) / 10
      })
    })
  })
  return { monthly, annual, subjects }
}

function loadStore(): LineCostStore {
  const def = defaultStore()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LineCostStore>
      return {
        monthly: { ...def.monthly, ...parsed.monthly },
        annual: { ...def.annual, ...parsed.annual },
        subjects: { ...def.subjects, ...parsed.subjects }
      }
    }
  } catch {
    // ignore
  }
  return def
}

const store = reactive<LineCostStore>(loadStore())

function persistStore() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
}

// ========== 月度：行=月份，列=成本项 + 合计 ==========
const monthlyColumns = computed(() => [
  { title: '序号', key: 'index', dataIndex: 'index', width: 60, align: 'center' as const, fixed: 'left' as const },
  { title: '月份', key: 'month', dataIndex: 'month', width: 80, align: 'center' as const, fixed: 'left' as const },
  ...subjectNames.map((s, i) => ({
    title: s,
    key: `s${i}`,
    dataIndex: `s${i}`,
    width: 110,
    align: 'center' as const
  })),
  { title: '合计', key: 'total', dataIndex: 'total', width: 100, align: 'center' as const }
])

const monthlyTableData = computed(() =>
  months.map((month, idx) => {
    const key = monthKey(selectedYear.value, idx)
    const lineSubjects = store.subjects[key]?.[activeLine.value] ?? {}
    const row: Record<string, any> = {
      key: month,
      index: idx + 1,
      month
    }
    subjectNames.forEach((s, i) => {
      row[`s${i}`] = lineSubjects[s] ?? 0
    })
    row.total = store.monthly[key]?.[activeLine.value] ?? sumSubjects(lineSubjects)
    return row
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
    `导入【${activeLine.value} 月度成本】：年份 ${selectedYear.value}；表头为各成本项+合计，行=1月~12月（单位：元）。`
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
      const line = activeLine.value
      const year = selectedYear.value
      rows.forEach((row) => {
        const monthLabel = String(row['月份'] ?? row['月'] ?? row['month'] ?? '').trim()
        const mi = months.findIndex((m) => m === monthLabel || monthLabel === m.replace('月', ''))
        if (mi < 0) return
        const key = monthKey(year, mi)
        if (!store.subjects[key]) store.subjects[key] = {}
        if (!store.monthly[key]) store.monthly[key] = {}
        const monthRow: Record<string, number> = {}
        subjectNames.forEach((name) => {
          const raw = row[name]
          if (raw === undefined || raw === null || raw === '') return
          monthRow[name] = Number(raw) || 0
        })
        store.subjects[key][line] = monthRow
        const totalRaw = row['合计']
        store.monthly[key][line] =
          totalRaw !== undefined && totalRaw !== null && totalRaw !== ''
            ? Number(totalRaw) || 0
            : Math.round(sumSubjects(monthRow) * 10) / 10
      })
      persistStore()
      message.success(`导入成功：${line}`)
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

function monthlySheetData() {
  return [
    ['月份', ...subjectNames, '合计'],
    ...monthlyTableData.value.map((r) => [
      r.month,
      ...subjectNames.map((_, i) => r[`s${i}`] ?? 0),
      r.total
    ])
  ]
}

const handleDownloadTemplate = () => {
  const line = activeLine.value
  downloadWorkbook(`产线成本-${line}-月度模板-${selectedYear.value}.xlsx`, '月度', monthlySheetData())
}

const handleExport = () => {
  const line = activeLine.value
  downloadWorkbook(`产线成本-${line}-月度-${selectedYear.value}.xlsx`, '月度', monthlySheetData())
}
</script>

<style scoped>
.line-cost-import {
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
