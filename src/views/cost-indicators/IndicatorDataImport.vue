<template>
  <div class="cost-indicator-import">
    <a-card :bordered="false" class="table-card">
      <div class="table-toolbar">
        <a-tabs v-model:activeKey="metricKey" class="inline-tabs">
          <a-tab-pane key="monthly" tab="月度成本" />
          <a-tab-pane key="subject" tab="科目成本" />
        </a-tabs>
        <a-space :size="12">
          <span class="table-unit">单位：元</span>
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

      <!-- 月度成本：真实年份 × 12 月 -->
      <a-table
        v-if="metricKey === 'monthly'"
        :columns="monthlyColumns"
        :data-source="monthlyTableData"
        :pagination="false"
        row-key="key"
        :scroll="{ x: 1400 }"
        size="middle"
        bordered
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key.startsWith('c')">
            <span :class="{ 'cell-zero': !record[column.key] }">
              {{ formatValue(record[column.key]) }}
            </span>
          </template>
          <template v-else-if="column.key === 'target'">
            {{ formatValue(record.target) }}
          </template>
        </template>
      </a-table>

      <!-- 科目成本：行=科目成本项，列=1~12月；按年份下拉筛选 -->
      <template v-else>
        <div class="subject-year-bar">
          <span class="subject-year-label">年份</span>
          <a-select v-model:value="subjectYear" style="width: 120px">
            <a-select-option v-for="y in yearOptions" :key="y" :value="y">
              {{ y }}年
            </a-select-option>
          </a-select>
        </div>
        <a-table
          :columns="subjectColumns"
          :data-source="subjectTableData"
          :pagination="false"
          row-key="key"
          :scroll="{ x: 1100 }"
          size="middle"
          bordered
        >
          <template #bodyCell="{ column, record }">
            <template v-if="column.key.startsWith('c')">
              <span :class="{ 'cell-zero': !record[column.key] }">
                {{ formatValue(record[column.key]) }}
              </span>
            </template>
            <template v-else-if="column.key === 'target'">
              {{ formatValue(record.target) }}
            </template>
          </template>
        </a-table>
      </template>
    </a-card>

    <a-modal
      v-model:open="importModalVisible"
      title="成本指标数据导入"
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
        <a-form-item label="数据类型">
          <a-tag color="blue">{{ metricKey === 'monthly' ? '月度成本' : '科目成本' }}</a-tag>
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
            仅支持 .xlsx、.xls；导入后覆盖当前类型数据，供滨海成本可视化大屏展示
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

/** 成本指标管理：月度成本 + 科目成本（科目成本与菜单页月度 Tab 同构） */
const MONTHLY_KEY = 'mes_cost_indicator_monthly'
/** 与「科目成本」菜单页共用存储 */
const SUBJECT_KEY = 'mes_cost_subject_data'

type MetricKey = 'monthly' | 'subject'

const metricKey = ref<MetricKey>('monthly')

const months = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']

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

const yearOptions = (() => {
  const y = new Date().getFullYear()
  return Array.from({ length: 5 }, (_, i) => String(y - 4 + i))
})()

/** 科目成本 Tab：当前查看年份 */
const subjectYear = ref<string>(yearOptions[yearOptions.length - 1])

function monthKey(year: string, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`
}

/** 月度成本：今年 / 去年对应真实年份 */
const currentYear = String(new Date().getFullYear())
const lastYear = String(Number(currentYear) - 1)

type MonthlyStore = {
  current: number[]
  last: number[]
  /** 目标值：今年 / 去年（元；大屏展示时再除以出产数折算为元/吨） */
  targetCurrent: number
  targetLast: number
}

function defaultMonthly(): MonthlyStore {
  return {
    current: [11800, 12200, 11500, 12000, 11600, 12100, 11900, 12300, 11700, 12400, 11850, 12250],
    last: [12500, 12800, 12100, 12600, 12300, 12700, 12400, 12900, 12200, 13000, 12550, 12850],
    targetCurrent: 12000,
    targetLast: 12500
  }
}

type SubjectStore = {
  annual: Record<string, Record<string, number>>
  monthly: Record<string, Record<string, number>>
  /** 各科目目标值（元；大屏展示时再除以出产数折算为元/吨） */
  targets: Record<string, number>
}

function defaultSubject(): SubjectStore {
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
    subjectNames.forEach((name) => {
      const base = bases[name] ?? 100
      yearRow[name] = Math.round(base * (1 + (yi - 2) * 0.03) * 10) / 10
    })
    annual[year] = yearRow
    months.forEach((_, mi) => {
      const row: Record<string, number> = {}
      subjectNames.forEach((name, si) => {
        const base = bases[name] ?? 100
        const yearFactor = 1 + (yi - 2) * 0.03
        const seed = si * 7 + yi * 13 + mi + Number(year)
        const amp = Math.max(base * 0.06, 2)
        row[name] =
          Math.round((base * yearFactor + Math.sin(seed * 0.6 + mi * 0.7) * amp) * 10) / 10
      })
      monthly[monthKey(year, mi)] = row
    })
  })
  const targets: Record<string, number> = {}
  subjectNames.forEach((name) => {
    targets[name] = bases[name] ?? 100
  })
  return { annual, monthly, targets }
}

function loadJson<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key)
    if (raw) {
      const parsed = JSON.parse(raw)
      // 兼容旧数据缺少 target 字段
      return { ...fallback(), ...parsed } as T
    }
  } catch {
    // ignore
  }
  return fallback()
}

const monthlyStore = reactive<MonthlyStore>(loadJson(MONTHLY_KEY, defaultMonthly))
const subjectStore = reactive<SubjectStore>(loadJson(SUBJECT_KEY, defaultSubject))

function persistMonthly() {
  localStorage.setItem(MONTHLY_KEY, JSON.stringify(monthlyStore))
}

function persistSubject() {
  localStorage.setItem(SUBJECT_KEY, JSON.stringify(subjectStore))
}

// ========== 月度成本 ==========
const monthlyColumns = computed(() => [
  { title: '序号', key: 'index', dataIndex: 'index', width: 70, align: 'center' as const, fixed: 'left' as const },
  { title: '年份', key: 'period', dataIndex: 'period', width: 90, align: 'center' as const, fixed: 'left' as const },
  { title: '目标值', key: 'target', dataIndex: 'target', width: 100, align: 'center' as const },
  ...months.map((m, i) => ({
    title: m,
    key: `c${i + 1}`,
    dataIndex: `c${i + 1}`,
    width: 90,
    align: 'center' as const
  }))
])

const monthlyTableData = computed(() => [
  {
    key: 'current',
    index: 1,
    period: currentYear,
    target: monthlyStore.targetCurrent,
    ...Object.fromEntries(monthlyStore.current.map((v, i) => [`c${i + 1}`, v]))
  },
  {
    key: 'last',
    index: 2,
    period: lastYear,
    target: monthlyStore.targetLast,
    ...Object.fromEntries(monthlyStore.last.map((v, i) => [`c${i + 1}`, v]))
  }
])

// ========== 科目成本：行=科目成本项，列=1~12月（按年份下拉） ==========
const subjectColumns = computed(() => [
  { title: '序号', key: 'index', dataIndex: 'index', width: 70, align: 'center' as const, fixed: 'left' as const },
  { title: '科目成本项', key: 'name', dataIndex: 'name', width: 140, fixed: 'left' as const },
  { title: '目标值', key: 'target', dataIndex: 'target', width: 100, align: 'center' as const },
  ...months.map((m, i) => ({
    title: m,
    key: `c${i + 1}`,
    dataIndex: `c${i + 1}`,
    width: 90,
    align: 'center' as const
  }))
])

const subjectTableData = computed(() =>
  subjectNames.map((name, idx) => {
    const row: Record<string, any> = {
      key: name,
      index: idx + 1,
      name,
      target: subjectStore.targets?.[name] ?? 0
    }
    months.forEach((_, mi) => {
      const key = monthKey(subjectYear.value, mi)
      row[`c${mi + 1}`] = subjectStore.monthly[key]?.[name] ?? 0
    })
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

const importTip = computed(() => {
  if (metricKey.value === 'monthly') {
    return `导入【月度成本】：列含 年份（${currentYear} / ${lastYear}）、目标值、1月~12月（单位：元）。大屏展示时由后端除以出产数折算为元/吨。`
  }
  return `导入【科目成本】：当前年份 ${subjectYear.value} 年；列含 科目成本项、目标值、1月~12月（单位：元）。行=科目，列=月份；大屏展示时由后端除以出产数折算为元/吨。`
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

      if (metricKey.value === 'monthly') {
        rows.forEach((row) => {
          const period = String(row['年份'] ?? row['年度'] ?? row['period'] ?? '').trim().replace(/年$/, '')
          const key = period === lastYear ? 'last' : 'current'
          monthlyStore[key] = months.map(
            (_, i) => Number(row[`${i + 1}月`] ?? row[`c${i + 1}`] ?? 0) || 0
          )
          const targetRaw = row['目标值'] ?? row['target']
          if (targetRaw !== undefined && targetRaw !== null && targetRaw !== '') {
            const target = Number(targetRaw) || 0
            if (key === 'last') monthlyStore.targetLast = target
            else monthlyStore.targetCurrent = target
          }
        })
        persistMonthly()
      } else {
        // 行=科目成本项，列=1~12月，写入当前下拉年份
        const year = subjectYear.value
        rows.forEach((row) => {
          const name = String(row['科目成本项'] ?? row['科目'] ?? row['name'] ?? '').trim()
          if (!name) return
          if (!subjectStore.targets) subjectStore.targets = {}
          const targetRaw = row['目标值'] ?? row['target']
          if (targetRaw !== undefined && targetRaw !== null && targetRaw !== '') {
            subjectStore.targets[name] = Number(targetRaw) || 0
          }
          const key = (mi: number) => monthKey(year, mi)
          if (!subjectStore.monthly[key(0)]) {
            months.forEach((_, mi) => {
              const k = key(mi)
              if (!subjectStore.monthly[k]) subjectStore.monthly[k] = {}
            })
          }
          months.forEach((_, mi) => {
            const raw = row[`${mi + 1}月`] ?? row[`c${mi + 1}`]
            if (raw === undefined || raw === null || raw === '') return
            subjectStore.monthly[key(mi)][name] = Number(raw) || 0
          })
        })
        persistSubject()
      }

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
  if (metricKey.value === 'monthly') {
    downloadWorkbook('月度成本模板.xlsx', '月度成本', [
      ['年份', '目标值', ...months],
      [currentYear, monthlyStore.targetCurrent, ...monthlyStore.current],
      [lastYear, monthlyStore.targetLast, ...monthlyStore.last]
    ])
    return
  }
  downloadWorkbook(`科目成本模板-${subjectYear.value}.xlsx`, '科目成本', [
    ['科目成本项', '目标值', ...months],
    ...subjectNames.map((name) => {
      return [
        name,
        subjectStore.targets?.[name] ?? 0,
        ...months.map((_, mi) => subjectStore.monthly[monthKey(subjectYear.value, mi)]?.[name] ?? 0)
      ]
    })
  ])
}

const handleExport = () => {
  if (metricKey.value === 'monthly') {
    downloadWorkbook('月度成本.xlsx', '月度成本', [
      ['年份', '目标值', ...months],
      [currentYear, monthlyStore.targetCurrent, ...monthlyStore.current],
      [lastYear, monthlyStore.targetLast, ...monthlyStore.last]
    ])
    return
  }
  downloadWorkbook(`科目成本-${subjectYear.value}.xlsx`, '科目成本', [
    ['科目成本项', '目标值', ...months],
    ...subjectTableData.value.map((r) => [
      r.name,
      r.target ?? 0,
      ...months.map((_, i) => r[`c${i + 1}`] ?? 0)
    ])
  ])
}
</script>

<style scoped>
.cost-indicator-import {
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

.subject-year-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.subject-year-label {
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
