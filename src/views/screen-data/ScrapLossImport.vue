<template>
  <div class="scrap-loss-import">
    <!-- 筛选操作区 -->
    <a-card :bordered="false" class="filter-card">
      <a-row align="middle" justify="space-between">
        <a-col>
          <a-form layout="inline" :model="searchForm">
            <a-form-item label="年度范围">
              <a-space :size="8">
                <a-select
                  v-model:value="searchForm.yearFrom"
                  placeholder="开始年份"
                  style="width: 140px"
                >
                  <a-select-option v-for="y in yearOptions" :key="y" :value="y">
                    {{ y }}年
                  </a-select-option>
                </a-select>
                <span>至</span>
                <a-select
                  v-model:value="searchForm.yearTo"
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
              查询
            </a-button>
            <a-button @click="handleReset">
              <ReloadOutlined />
              重置
            </a-button>
          </a-space>
        </a-col>
      </a-row>
    </a-card>

    <!-- 报表卡片：操作按钮在表格上方左侧 -->
    <a-card :bordered="false" class="report-card">
      <div class="table-toolbar">
        <div class="table-actions">
          <a-tabs v-model:activeKey="dimKey" class="inline-tabs">
            <a-tab-pane key="line" tab="产线" />
            <a-tab-pane key="material" tab="材质" />
            <a-tab-pane key="product" tab="主要产品系列" />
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
        <span class="table-unit">单位：元/吨　数据来源：导入</span>
      </div>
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
          <template v-if="column.key.startsWith('c')">
            <span :class="{ 'zero-value': !record[column.key] }">
              {{ formatValue(record[column.key]) }}
            </span>
          </template>
        </template>
      </a-table>
    </a-card>

    <!-- 导入弹窗 -->
    <a-modal
      v-model:open="importModalVisible"
      title="吨均废品损失导入"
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
        <a-form-item label="统计维度">
          <a-tag color="blue">{{ dimLabel }}</a-tag>
        </a-form-item>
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
          <div class="upload-tip">
            仅支持 .xlsx、.xls；导入后覆盖当前维度在年度范围内的数据，供质量大屏「吨均废品损失」展示
          </div>
        </a-form-item>
      </a-form>
    </a-modal>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed } from 'vue'
import { message } from 'ant-design-vue'
import {
  SearchOutlined,
  ReloadOutlined,
  UploadOutlined,
  DownloadOutlined,
  ExportOutlined
} from '@ant-design/icons-vue'
import * as XLSX from 'xlsx'

// ========== 常量：与质量大屏「吨均废品损失」一致 ==========
// 厂区由全局组织切换代表，不在本页维护导入
const unit = '元/吨'
const metricLabel = '吨均废品损失'
const STORAGE_KEY = 'mes_screen_data_scrap_loss'

type DimKey = 'line' | 'material' | 'product'

const dimMeta: Record<DimKey, { label: string; firstCol: string; names: string[] }> = {
  line: {
    label: '产线',
    firstCol: '产线',
    names: [
      '造型一线大件',
      '造型一线中件',
      '造型二线大件',
      '造型二线中件',
      '造型三线HWS',
      '造型三线KW'
    ]
  },
  material: {
    label: '材质',
    firstCol: '材质',
    names: ['HT250', 'HT300', 'RuT450', 'QT600', '合金铸铁']
  },
  product: {
    label: '主要产品系列',
    firstCol: '产品系列',
    names: ['WP12', 'WP13', 'WP10/WD615', 'WP10.5H', 'WP15', 'WP6', 'WP12T', 'WP2.3']
  }
}

const dimKey = ref<DimKey>('line')

const yearOptions = (() => {
  const y = new Date().getFullYear()
  return Array.from({ length: 6 }, (_, i) => String(y - 5 + i))
})()

const dimLabel = computed(() => dimMeta[dimKey.value].label)
const rowNames = computed(() => dimMeta[dimKey.value].names)
const firstCol = computed(() => dimMeta[dimKey.value].firstCol)

// ========== 查询表单 ==========
const searchForm = reactive({
  yearFrom: yearOptions[0],
  yearTo: yearOptions[yearOptions.length - 1]
})

const activeYears = computed(() => {
  const from = yearOptions.indexOf(searchForm.yearFrom)
  const to = yearOptions.indexOf(searchForm.yearTo)
  const [a, b] = from >= 0 && to >= 0 && from <= to ? [from, to] : [0, yearOptions.length - 1]
  return yearOptions.slice(a, b + 1)
})

const handleSearch = () => {
  // 年度范围变化后由 computed 自动刷新表格
}

const handleReset = () => {
  searchForm.yearFrom = yearOptions[0]
  searchForm.yearTo = yearOptions[yearOptions.length - 1]
  handleSearch()
}

/**
 * 数据来源：Excel 导入后写入本地。
 * dim → 维度名 → 年份 → 元/吨
 * 供质量大屏 QualityDashboard「吨均废品损失」读取
 */
type LossStore = Record<DimKey, Record<string, Record<string, number>>>

/** 默认近 6 年数据 */
function buildFromYears(
  names: string[],
  yearData: Record<string, number[]>
): Record<string, Record<string, number>> {
  const years = (() => {
    const y = new Date().getFullYear()
    return Array.from({ length: 6 }, (_, i) => String(y - 5 + i))
  })()
  const out: Record<string, Record<string, number>> = {}
  names.forEach((name, i) => {
    out[name] = {}
    years.forEach((y, yi) => {
      // yearData 为按年的维度值数组：yearData[yi][i]，缺省用最后一年或基准
      const row = yearData[yi] ?? yearData[yearData.length - 1] ?? []
      out[name][y] = row[i] ?? 0
    })
  })
  return out
}

function defaultStore(): LossStore {
  // 每年一组维度值（6 年）
  const lineYears = [
    [2860, 3120, 3050, 2780, 3240, 2980],
    [2940, 3180, 3110, 2850, 3300, 3040],
    [2900, 3150, 3080, 2810, 3270, 3010],
    [2880, 3140, 3060, 2800, 3260, 3000],
    [2920, 3160, 3090, 2830, 3290, 3030],
    [2890, 3130, 3070, 2790, 3250, 2990]
  ]
  const materialYears = [
    [2880, 3120, 3260, 3050, 3480],
    [2950, 3200, 3340, 3120, 3560],
    [2910, 3160, 3300, 3080, 3520],
    [2890, 3140, 3280, 3060, 3500],
    [2930, 3180, 3320, 3100, 3540],
    [2900, 3150, 3290, 3070, 3510]
  ]
  const productYears = [
    [2960, 3020, 2880, 3110, 3240, 2790, 3050, 3170],
    [3040, 3100, 2950, 3190, 3320, 2860, 3120, 3250],
    [3000, 3060, 2910, 3150, 3280, 2820, 3080, 3210],
    [2980, 3040, 2900, 3130, 3260, 2800, 3060, 3190],
    [3020, 3080, 2930, 3170, 3300, 2840, 3100, 3230],
    [2990, 3050, 2915, 3140, 3270, 2810, 3070, 3200]
  ]

  return {
    line: buildFromYears(dimMeta.line.names, lineYears),
    material: buildFromYears(dimMeta.material.names, materialYears),
    product: buildFromYears(dimMeta.product.names, productYears)
  }
}

function loadStore(): LossStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as LossStore
      if (parsed && parsed.line && parsed.material && parsed.product) {
        return parsed
      }
    }
  } catch {
    // ignore
  }
  return defaultStore()
}

const store = reactive<LossStore>(loadStore())

function persistStore() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
}

// ========== 表格 ==========
const columns = computed(() => [
  { title: '序号', key: 'index', dataIndex: 'index', width: 70, align: 'center' },
  {
    title: firstCol.value,
    key: 'name',
    dataIndex: 'name',
    width: 150,
    fixed: 'left'
  },
  ...activeYears.value.map((y, i) => ({
    title: `${y}年`,
    key: `c${i + 1}`,
    dataIndex: `c${i + 1}`,
    width: 110,
    align: 'center'
  }))
])

const tableData = computed(() => {
  const years = activeYears.value
  const map = store[dimKey.value]
  return rowNames.value.map((name, idx) => {
    const row: Record<string, any> = {
      key: name,
      index: idx + 1,
      name
    }
    years.forEach((y, i) => {
      row[`c${i + 1}`] = map[name]?.[y] ?? 0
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

const importTip = computed(
  () =>
    `导入【${dimLabel.value}】吨均废品损失，覆盖 ${activeYears.value[0]}年~${activeYears.value[activeYears.value.length - 1]}年 数据。列格式：${firstCol.value}、${activeYears.value.map(y => `${y}年`).join('、')}（${unit}）。导入后质量大屏「吨均废品损失」按此展示。`
)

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

      const years = activeYears.value
      const dim = dimKey.value
      const names = rowNames.value
      const map = store[dim]
      const keyCol = firstCol.value

      names.forEach(name => {
        if (!map[name]) map[name] = {}
      })

      rows.forEach(row => {
        const item = String(
          row[keyCol] || row['产线'] || row['材质'] || row['产品系列'] || row['name'] || ''
        ).trim()
        if (!names.includes(item)) return
        if (!map[item]) map[item] = {}
        years.forEach(y => {
          const v = Number(row[`${y}年`] ?? row[y])
          if (!Number.isNaN(v) && (row[`${y}年`] !== undefined || row[y] !== undefined)) {
            map[item][y] = v || 0
          }
        })
      })

      persistStore()
      message.success(
        `导入成功（${dimLabel.value}），共处理 ${rows.length} 行，质量大屏「吨均废品损失」将同步使用`
      )
      importModalVisible.value = false
      fileList.value = []
    } catch {
      message.error('文件解析失败，请检查文件格式是否正确')
    }
  }
  reader.readAsArrayBuffer(file)
}

// ========== 模板下载 / 导出 ==========
const buildSheetRows = () => {
  const years = activeYears.value
  const names = rowNames.value
  const map = store[dimKey.value]
  const header = [firstCol.value, ...years.map(y => `${y}年`)]
  const body = names.map(name => [
    name,
    ...years.map(y => map[name]?.[y] ?? 0)
  ])
  return { header, body }
}

const handleDownloadTemplate = () => {
  const { header, body } = buildSheetRows()
  const emptyBody = body.map(row => row.map((cell, i) => (i === 0 ? cell : '')))
  const ws = XLSX.utils.aoa_to_sheet([header, ...emptyBody])
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, dimLabel.value.slice(0, 20))
  XLSX.writeFile(wb, `${metricLabel}_${dimLabel.value}_导入模板.xlsx`)
  message.success('模板下载成功')
}

const handleExport = () => {
  const { header, body } = buildSheetRows()
  const ws = XLSX.utils.aoa_to_sheet([header, ...body])
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, dimLabel.value.slice(0, 20))
  XLSX.writeFile(
    wb,
    `${metricLabel}_${dimLabel.value}_${new Date().toISOString().slice(0, 10)}.xlsx`
  )
  message.success('导出成功')
}
</script>

<style scoped>
.scrap-loss-import {
  /* 依赖 style.css 公共 filter-card / report-card */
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

.table-actions {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 16px;
}

.inline-tabs :deep(.ant-tabs-nav) {
  margin-bottom: 0;
}

.inline-tabs :deep(.ant-tabs-tab) {
  padding: 8px 0;
}

.table-unit {
  flex-shrink: 0;
  font-size: 13px;
  color: #666;
}

.zero-value {
  color: #bfbfbf;
}

.upload-tip {
  margin-top: 8px;
  font-size: 12px;
  color: #999;
}
</style>
