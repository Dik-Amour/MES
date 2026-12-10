<template>
  <div class="multi-skill-import">
    <a-card :bordered="false" class="table-card">
      <div class="table-toolbar">
        <span class="table-title">多技能水平</span>
        <a-space :size="12">
          <span class="table-unit">技能水平：个/人　人数：人</span>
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

      <!-- 行=月份，列=技能水平、总人数 -->
      <a-table
        :columns="columns"
        :data-source="tableData"
        :pagination="false"
        row-key="key"
        size="middle"
        bordered
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'skillLevel' || column.key === 'headcount'">
            <span :class="{ 'cell-zero': !record[column.key] }">
              {{ formatValue(record[column.key]) }}
            </span>
          </template>
        </template>
      </a-table>
    </a-card>

    <a-modal
      v-model:open="importModalVisible"
      title="多技能水平导入"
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
            列含 月份、技能水平（个/人）、总人数（人）。写入当前所选年份，按月覆盖。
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

/** 多技能水平：年份 × 月份 | 技能水平 | 总人数 — 技能水平分析 tab 数据源 */
const STORAGE_KEY = 'mes_personnel_multi_skill'

const months = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']

const yearOptions = (() => {
  const y = new Date().getFullYear()
  return Array.from({ length: 5 }, (_, i) => String(y - 4 + i))
})()

const selectedYear = ref<string>(yearOptions[yearOptions.length - 1])

interface MultiSkillRow {
  skillLevel: number
  headcount: number
}

/** YYYY-MM → 行 */
type MultiSkillStore = Record<string, MultiSkillRow>

function monthKey(year: string, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`
}

function defaultStore(): MultiSkillStore {
  const levels = [2.6, 2.7, 2.8, 2.9, 3.0, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7]
  const heads = [420, 428, 435, 442, 450, 455, 462, 468, 475, 480, 484, 486]
  const out: MultiSkillStore = {}
  yearOptions.forEach((year, yi) => {
    const levelShift = (yi - 2) * 0.12
    const headShift = (yi - 2) * 18
    months.forEach((_, mi) => {
      out[monthKey(year, mi)] = {
        skillLevel: Math.round((levels[mi] + levelShift) * 10) / 10,
        headcount: Math.max(0, heads[mi] + headShift)
      }
    })
  })
  return out
}

/** 旧结构：仅月份键 → 归入当前默认年份 */
function migrateLegacy(parsed: Record<string, unknown>): MultiSkillStore {
  const def = defaultStore()
  const out: MultiSkillStore = { ...def }
  const targetYear = selectedYear.value
  Object.entries(parsed).forEach(([key, value]) => {
    if (/^\d{4}-\d{2}$/.test(key)) {
      out[key] = value as MultiSkillRow
      return
    }
    const mi = months.findIndex(
      (m) => key === m || key === m.replace('月', '') || key === `${Number(m.replace('月', ''))}月`
    )
    if (mi >= 0 && value && typeof value === 'object') {
      out[monthKey(targetYear, mi)] = value as MultiSkillRow
    }
  })
  return out
}

function loadStore(): MultiSkillStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return migrateLegacy(JSON.parse(raw) as Record<string, unknown>)
  } catch {
    // ignore
  }
  return defaultStore()
}

const store = reactive<MultiSkillStore>(loadStore())

function persistStore() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
}

const columns = computed(() => [
  { title: '序号', key: 'index', dataIndex: 'index', width: 60, align: 'center' as const },
  { title: '月份', key: 'month', dataIndex: 'month', width: 90, align: 'center' as const },
  { title: '技能水平', key: 'skillLevel', dataIndex: 'skillLevel', width: 140, align: 'center' as const },
  { title: '总人数', key: 'headcount', dataIndex: 'headcount', width: 120, align: 'center' as const }
])

const tableData = computed(() =>
  months.map((month, idx) => {
    const row = store[monthKey(selectedYear.value, idx)]
    return {
      key: month,
      index: idx + 1,
      month,
      skillLevel: row?.skillLevel ?? 0,
      headcount: row?.headcount ?? 0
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
    `导入【多技能水平 · ${selectedYear.value}年】：列含 月份、技能水平（个/人）、总人数（人）。写入 ${selectedYear.value} 年，按月覆盖。`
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
          skillLevel: Number(row['技能水平'] ?? row['skillLevel'] ?? 0) || 0,
          headcount: Number(row['总人数'] ?? row['headcount'] ?? 0) || 0
        }
      })
      persistStore()
      message.success(`导入成功：${year}年，人员大屏「多技能水平」将同步展示`)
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
    ['月份', '技能水平', '总人数'],
    ...tableData.value.map((r) => [r.month, r.skillLevel, r.headcount])
  ]
}

const handleDownloadTemplate = () => {
  const empty = sheetRows().map((row, i) =>
    i === 0 ? row : row.map((cell, ci) => (ci === 0 ? cell : ''))
  )
  downloadWorkbook('多技能水平模板.xlsx', '多技能水平', empty)
}

const handleExport = () => {
  downloadWorkbook(`多技能水平-${selectedYear.value}.xlsx`, '多技能水平', sheetRows())
}
</script>

<style scoped>
.multi-skill-import {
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
