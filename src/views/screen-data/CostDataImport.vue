<template>
  <div class="cost-data-import">
    <!-- 搜索栏：仅年度范围（组织由上方全局查询条切换） -->
    <a-card :bordered="false" class="filter-card">
      <a-row align="middle" justify="space-between">
        <a-col>
          <a-form layout="inline">
            <a-form-item label="年度范围">
              <a-space :size="8">
                <a-select
                  v-model:value="yearFrom"
                  placeholder="开始年份"
                  style="width: 140px"
                >
                  <a-select-option v-for="y in yearOptions" :key="y" :value="y">
                    {{ y }}年
                  </a-select-option>
                </a-select>
                <span>至</span>
                <a-select
                  v-model:value="yearTo"
                  placeholder="结束年份"
                  style="width: 140px"
                >
                  <a-select-option v-for="y in yearOptions" :key="y" :value="y">
                    {{ y }}年
                  </a-select-option>
                </a-select>
              </a-space>
            </a-form-item>
          </a-form>
        </a-col>
        <a-col>
          <a-space :size="8">
            <a-button type="primary" @click="handleSearch">
              <SearchOutlined />
              搜索
            </a-button>
            <a-button @click="handleReset">
              <ReloadOutlined />
              重置
            </a-button>
          </a-space>
        </a-col>
      </a-row>
    </a-card>

    <!-- 数据明细：年度成本 / 费用构成（首页成本中心及弹框） -->
    <a-card :bordered="false" class="table-card">
      <div class="table-toolbar">
        <a-tabs v-model:activeKey="dimKey" class="inline-tabs">
          <a-tab-pane key="year" tab="年度成本" />
          <a-tab-pane key="fee" tab="费用构成" />
        </a-tabs>
        <a-space :size="12">
          <a-select
            v-if="dimKey === 'fee'"
            v-model:value="feeYearSelect"
            style="width: 110px"
            :options="feeYearOptions"
          />
          <span class="table-unit">单位：{{ unit }}</span>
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

      <!-- 年度成本：年份 × 1~12月 + 年度指标（无组织列，组织由全局切换） -->
      <a-table
        v-if="dimKey === 'year'"
        :columns="yearColumns"
        :data-source="yearTableData"
        :pagination="false"
        row-key="key"
        :scroll="{ x: 1400 }"
        size="middle"
        bordered
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key.startsWith('c')">
            <span :class="{ 'cell-zero': !record[column.key] }">{{ formatValue(record[column.key]) }}</span>
          </template>
          <template v-else-if="column.key === 'sum'">
            <strong>{{ formatValue(record.sum) }}</strong>
          </template>
        </template>
      </a-table>

      <!-- 费用构成：费用项 × 1~12月（对应成本中心弹框） -->
      <a-table
        v-else
        :columns="feeColumns"
        :data-source="feeTableData"
        :pagination="false"
        row-key="key"
        :scroll="{ x: 1400 }"
        size="middle"
        bordered
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key.startsWith('c')">
            <span :class="{ 'cell-zero': !record[column.key] }">{{ formatValue(record[column.key]) }}</span>
          </template>
        </template>
      </a-table>
    </a-card>

    <!-- 导入弹窗 -->
    <a-modal
      v-model:open="importModalVisible"
      :title="`吨均制造成本 - Excel批量导入`"
      :width="600"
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
            :file-list="fileList"
            :before-upload="beforeUpload"
            @remove="handleRemoveFile"
            :accept="'.xlsx,.xls'"
          >
            <a-button>
              <UploadOutlined />
              选择Excel文件
            </a-button>
          </a-upload>
          <div class="upload-tip">仅支持 .xlsx、.xls 格式文件，导入后将覆盖当前维度的全部数据</div>
        </a-form-item>
      </a-form>
    </a-modal>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue'
import { message } from 'ant-design-vue'
import {
  UploadOutlined,
  DownloadOutlined,
  ExportOutlined,
  ReloadOutlined,
  SearchOutlined
} from '@ant-design/icons-vue'
import * as XLSX from 'xlsx'
import { currentOrg, currentCostSite } from '@/composables/useGlobalOrg'

// ========== 常量：与首页「成本中心」及弹框一致 ==========
const unit = '元/吨'
const metricLabel = '吨均制造成本'

const monthLabels = [
  '1月', '2月', '3月', '4月', '5月', '6月',
  '7月', '8月', '9月', '10月', '11月', '12月'
]

/** 与 PlantDashboard 成本中心 Tab 一致 */
const costSites = ['材料成型', '工业园区', '安丘厂区'] as const
type CostSite = (typeof costSites)[number]

const yearOptions = (() => {
  const y = new Date().getFullYear()
  return Array.from({ length: 5 }, (_, i) => String(y - 4 + i))
})()

// ========== 查询 ==========
const yearFrom = ref(yearOptions[0])
const yearTo = ref(yearOptions[yearOptions.length - 1])

const handleSearch = () => {
  // 年度范围变化后由 computed 自动刷新
}

const handleReset = () => {
  yearFrom.value = yearOptions[0]
  yearTo.value = yearOptions[yearOptions.length - 1]
  handleSearch()
}

// ========== 数据存储（无厂区列：组织由全局查询条切换） ==========
type DimKey = 'year' | 'fee'
const dimKey = ref<DimKey>('year')

/**
 * 年度成本（元/吨）：年 × 12月；首页成本中心柱状图用年度指标（年均）
 * siteMonthly[厂区][year] = 12个月成本
 */
const siteMonthly = reactive<Record<string, Record<string, number[]>>>({
  材料成型: {
    2022: [242, 251, 248, 255, 246, 250, 244, 249, 253, 247, 252, 248],
    2023: [230, 238, 234, 241, 233, 237, 231, 236, 240, 235, 239, 236],
    2024: [246, 255, 251, 258, 249, 253, 247, 252, 256, 250, 254, 251],
    2025: [235, 244, 240, 247, 238, 242, 236, 241, 245, 239, 243, 240],
    2026: [223, 232, 228, 235, 226, 230, 224, 229, 233, 227, 231, 228]
  },
  工业园区: {
    2022: [226, 235, 231, 238, 229, 233, 227, 232, 236, 230, 234, 231],
    2023: [239, 248, 244, 251, 242, 246, 240, 245, 249, 243, 247, 244],
    2024: [232, 241, 237, 244, 235, 239, 233, 238, 242, 236, 240, 237],
    2025: [243, 252, 248, 255, 246, 250, 244, 249, 253, 247, 251, 248],
    2026: [230, 239, 235, 242, 233, 237, 231, 236, 240, 234, 238, 235]
  },
  安丘厂区: {
    2022: [249, 258, 254, 261, 252, 256, 250, 255, 259, 253, 257, 254],
    2023: [255, 264, 260, 267, 258, 262, 256, 261, 265, 259, 263, 260],
    2024: [241, 250, 246, 253, 244, 248, 242, 247, 251, 245, 249, 246],
    2025: [252, 261, 257, 264, 255, 259, 253, 258, 262, 256, 260, 257],
    2026: [238, 247, 243, 250, 241, 245, 239, 244, 248, 242, 246, 243]
  }
})

/** 费用构成（弹框）：厂区 → 年 → 费用项 → 12月 */
const feeCategories = ['原材料', '辅料', '动能', '废品损失', '设备维修', '工具工装', '外部加工费']

function genFeeBase(): number[][] {
  return [
    [175, 198, 208, 230, 195, 220, 180, 200, 228, 210, 225, 205],
    [150, 130, 200, 210, 230, 190, 215, 225, 228, 220, 170, 180],
    [145, 100, 125, 100, 140, 105, 135, 120, 105, 115, 160, 145],
    [225, 195, 130, 195, 190, 178, 220, 110, 180, 230, 175, 130],
    [170, 160, 175, 155, 150, 150, 140, 115, 165, 185, 180, 145],
    [198, 140, 170, 175, 130, 220, 180, 110, 165, 230, 185, 228],
    [100, 175, 195, 118, 175, 105, 185, 128, 195, 158, 120, 182]
  ]
}

function buildFeeData(siteKey: string, year: string): Record<string, number[]> {
  const siteIdx = costSites.indexOf(siteKey as CostSite)
  const seed = Math.max(0, siteIdx) * 3 + (parseInt(year, 10) % 3)
  const base = genFeeBase()
  const out: Record<string, number[]> = {}
  feeCategories.forEach((cat, ci) => {
    out[cat] = base[ci].map((v, i) => Math.round(v + Math.sin(seed + i * 0.7) * 12))
  })
  return out
}

const feeData = reactive<Record<string, Record<string, Record<string, number[]>>>>({})
const ensureFee = (siteKey: string, year: string) => {
  if (!feeData[siteKey]) feeData[siteKey] = {}
  if (!feeData[siteKey][year]) feeData[siteKey][year] = buildFeeData(siteKey, year)
  return feeData[siteKey][year]
}

const feeYearSelect = ref(yearOptions[yearOptions.length - 1])

/** 费用 Tab 可选年份：范围内 */
const feeYearOptions = computed(() => {
  const from = yearOptions.indexOf(yearFrom.value)
  const to = yearOptions.indexOf(yearTo.value)
  const [a, b] = from >= 0 && to >= 0 && from <= to ? [from, to] : [0, yearOptions.length - 1]
  return yearOptions.slice(a, b + 1).map(y => ({ value: y, label: `${y}年` }))
})

/** 当前年份范围（from <= to） */
const activeYears = computed(() => {
  const from = yearOptions.indexOf(yearFrom.value)
  const to = yearOptions.indexOf(yearTo.value)
  const [a, b] = from >= 0 && to >= 0 && from <= to ? [from, to] : [0, yearOptions.length - 1]
  return yearOptions.slice(a, b + 1)
})

/** 当前组织对应厂区的费用数据 */
const currentFee = computed(() => ensureFee(currentCostSite.value, feeYearSelect.value))

// 组织切换时，费用年份若不在范围内则回落
watch([currentCostSite, activeYears], () => {
  if (!activeYears.value.includes(feeYearSelect.value)) {
    feeYearSelect.value = activeYears.value[activeYears.value.length - 1]
  }
})

// ========== 表格 ==========
const sumRow = (values: number[]) => values.reduce((s, v) => s + (v || 0), 0)

const yearColumns = computed(() => [
  { title: '序号', key: 'index', dataIndex: 'index', width: 70, align: 'center' },
  { title: '年份', key: 'name', dataIndex: 'name', width: 100, fixed: 'left' },
  ...monthLabels.map((label, i) => ({
    title: label,
    key: `c${i + 1}`,
    dataIndex: `c${i + 1}`,
    width: 90,
    align: 'center'
  })),
  { title: '年度指标', key: 'sum', dataIndex: 'sum', width: 110, align: 'center' }
])

const ensureYearMonthly = (site: string, year: string) => {
  if (!siteMonthly[site]) siteMonthly[site] = {}
  if (!siteMonthly[site][year]) siteMonthly[site][year] = monthLabels.map(() => 0)
  return siteMonthly[site][year]
}

const yearTableData = computed(() => {
  const site = currentCostSite.value
  return activeYears.value.map((y, idx) => {
    const values = ensureYearMonthly(site, y)
    const row: Record<string, any> = {
      key: y,
      index: idx + 1,
      name: `${y}年`,
      sum: sumRow(values)
    }
    values.forEach((v, i) => {
      row[`c${i + 1}`] = v ?? 0
    })
    return row
  })
})

const feeColumns = computed(() => [
  { title: '序号', key: 'index', dataIndex: 'index', width: 70, align: 'center' },
  { title: '费用项', key: 'name', dataIndex: 'name', width: 130, fixed: 'left' },
  ...monthLabels.map((label, i) => ({
    title: label,
    key: `c${i + 1}`,
    dataIndex: `c${i + 1}`,
    width: 90,
    align: 'center'
  }))
])

const feeTableData = computed(() => {
  const fee = currentFee.value
  return feeCategories.map((cat, idx) => {
    const row: Record<string, any> = { key: cat, index: idx + 1, name: cat }
    monthLabels.forEach((_, i) => {
      row[`c${i + 1}`] = fee[cat]?.[i] ?? 0
    })
    return row
  })
})

const formatValue = (v: number | undefined) => {
  if (v === undefined || v === null || v === 0) return '-'
  return v
}

// ========== 导入 ==========
const importModalVisible = ref(false)
const fileList = ref<any[]>([])

const dimLabel = computed(() => (dimKey.value === 'year' ? '年度成本' : '费用构成'))

const importTip = computed(() => {
  if (dimKey.value === 'year') {
    return `导入将覆盖【${metricLabel} - 年度成本】范围 ${activeYears.value[0]}年~${activeYears.value[activeYears.value.length - 1]}年 的各月数据（组织：${currentOrg.value}）。列格式：年份、${monthLabels.join('、')}（${unit}）。`
  }
  return `导入将覆盖【${metricLabel} - 费用构成】${feeYearSelect.value}年 的费用项数据（对应成本中心弹框，组织：${currentOrg.value}）。列格式：费用项、${monthLabels.join('、')}（${unit}）。`
})

const handleImport = () => {
  fileList.value = []
  importModalVisible.value = true
}

const handleImportCancel = () => {
  fileList.value = []
}

const beforeUpload = (file: any) => {
  fileList.value = [file]
  return false
}

const handleRemoveFile = () => {
  fileList.value = []
}

const handleImportConfirm = () => {
  if (fileList.value.length === 0) {
    message.warning('请选择要导入的文件')
    return
  }
  const file = fileList.value[0]
  const reader = new FileReader()
  reader.onload = e => {
    try {
      const workbook = XLSX.read(e.target?.result, { type: 'array' })
      const sheet = workbook.Sheets[workbook.SheetNames[0]]
      const rows: any[] = XLSX.utils.sheet_to_json(sheet, { defval: '' })
      if (rows.length === 0) {
        message.warning('导入文件无有效数据')
        return
      }
      const site = currentCostSite.value

      if (dimKey.value === 'year') {
        const years = activeYears.value
        years.forEach(y => ensureYearMonthly(site, y))
        rows.forEach(row => {
          const year = String(row['年份'] || row['年度'] || row['year'] || '')
            .replace(/年$/, '')
            .trim()
          if (!yearLabelsIncludes(year)) return
          if (!years.includes(year)) return
          siteMonthly[site][year] = monthLabels.map(
            m => Number(row[m]) || Number(row[m.replace('月', '')]) || 0
          )
        })
      } else {
        const fee = ensureFee(site, feeYearSelect.value)
        const next: Record<string, number[]> = {}
        feeCategories.forEach(cat => (next[cat] = monthLabels.map(() => 0)))
        rows.forEach(row => {
          const cat = String(row['费用项'] || row['项目'] || '').trim()
          if (!next[cat]) return
          next[cat] = monthLabels.map(m => Number(row[m]) || Number(row[m.replace('月', '')]) || 0)
        })
        feeCategories.forEach(cat => {
          fee[cat] = next[cat]
        })
      }

      message.success(`导入成功，共处理 ${rows.length} 行数据`)
      importModalVisible.value = false
      fileList.value = []
    } catch {
      message.error('文件解析失败，请检查文件格式是否正确')
    }
  }
  reader.readAsArrayBuffer(file)
}

const yearLabelsIncludes = (year: string) => yearOptions.includes(year)

// ========== 模板下载 / 导出 ==========
const buildSheetRows = () => {
  const site = currentCostSite.value
  if (dimKey.value === 'year') {
    const header = ['年份', ...monthLabels]
    const body = activeYears.value.map(y => {
      const values = ensureYearMonthly(site, y)
      return [`${y}年`, ...values]
    })
    return { header, body }
  }
  const fee = currentFee.value
  const header = ['费用项', ...monthLabels]
  const body = feeCategories.map(cat => [cat, ...(fee[cat] || monthLabels.map(() => 0))])
  return { header, body }
}

const handleDownloadTemplate = () => {
  const { header, body } = buildSheetRows()
  const emptyBody = body.map(row => row.map((cell, i) => (i === 0 ? cell : '')))
  const ws = XLSX.utils.aoa_to_sheet([header, ...emptyBody])
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, dimLabel.value.slice(0, 20))
  const ySuffix = dimKey.value === 'fee' ? `_${feeYearSelect.value}年` : ''
  XLSX.writeFile(wb, `${metricLabel}_${dimLabel.value}${ySuffix}_导入模板.xlsx`)
  message.success('模板下载成功')
}

const handleExport = () => {
  const { header, body } = buildSheetRows()
  const ws = XLSX.utils.aoa_to_sheet([header, ...body])
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, dimLabel.value.slice(0, 20))
  const ySuffix = dimKey.value === 'fee' ? `_${feeYearSelect.value}年` : ''
  XLSX.writeFile(
    wb,
    `${metricLabel}_${dimLabel.value}${ySuffix}_${new Date().toISOString().slice(0, 10)}.xlsx`
  )
  message.success('导出成功')
}
</script>

<style scoped>
.cost-data-import {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.filter-card {
  margin-bottom: 0;
}

.filter-card :deep(.ant-form-item) {
  margin-bottom: 0;
}

.table-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 8px;
}

.inline-tabs {
  flex: 1;
}

.inline-tabs :deep(.ant-tabs-nav) {
  margin-bottom: 0;
}

.table-unit {
  font-size: 12px;
  color: #888;
  white-space: nowrap;
}

.cell-zero {
  color: #bfbfbf;
}

.upload-tip {
  margin-top: 8px;
  font-size: 12px;
  color: #999;
}
</style>
