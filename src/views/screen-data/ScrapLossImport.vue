<template>
  <div class="scrap-loss-import">
    <!-- 报表卡片：操作按钮在表格上方左侧 -->
    <a-card :bordered="false" class="report-card">
      <div class="table-toolbar">
        <div class="table-actions">
          <a-tabs v-model:activeKey="dimKey" class="inline-tabs">
            <a-tab-pane key="plant" tab="厂区" />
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
        :scroll="{ x: dimKey === 'plant' ? 1400 : 1200 }"
        size="middle"
        bordered
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key.startsWith('c') || column.key === 'target'">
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
  UploadOutlined,
  DownloadOutlined,
  ExportOutlined
} from '@ant-design/icons-vue'
import * as XLSX from 'xlsx'

// ========== 常量：与质量大屏「吨均废品损失」一致 ==========
const unit = '元/吨'
const metricLabel = '吨均废品损失'
const STORAGE_KEY = 'mes_screen_data_scrap_loss'

type DimKey = 'plant' | 'line' | 'material' | 'product'

const monthLabels = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']

const dimMeta: Record<DimKey, { label: string; firstCol: string; names: string[] }> = {
  plant: {
    label: '厂区',
    firstCol: '年份',
    names: []
  },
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

const dimKey = ref<DimKey>('plant')

const yearOptions = (() => {
  const y = new Date().getFullYear()
  return Array.from({ length: 6 }, (_, i) => String(y - 5 + i))
})()

const dimLabel = computed(() => dimMeta[dimKey.value].label)
const rowNames = computed(() => dimMeta[dimKey.value].names)
const firstCol = computed(() => dimMeta[dimKey.value].firstCol)

const activeYears = computed(() => yearOptions)

/** 厂区 Tab：年份 → { 12 月, 目标值 }（无厂区字段）；其他维度：名称 → 年份 → 数值 */
type PlantYearRow = { months: number[]; target: number }
type LossStore = {
  plant: Record<string, PlantYearRow>
  line: Record<string, Record<string, number>>
  material: Record<string, Record<string, number>>
  product: Record<string, Record<string, number>>
}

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
      const row = yearData[yi] ?? yearData[yearData.length - 1] ?? []
      out[name][y] = row[i] ?? 0
    })
  })
  return out
}

function defaultPlantStore(): LossStore['plant'] {
  const out: LossStore['plant'] = {}
  const base = 3000
  yearOptions.forEach((y, yi) => {
    const months = monthLabels.map((_, mi) => {
      const seed = yi * 13 + mi + Number(y)
      return Math.round((base + Math.sin(seed * 0.5) * 80 + mi * 2) * 10) / 10
    })
    out[y] = {
      months,
      target: Math.round(base * 1.05 * 10) / 10
    }
  })
  return out
}

function defaultStore(): LossStore {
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
    plant: defaultPlantStore(),
    line: buildFromYears(dimMeta.line.names, lineYears),
    material: buildFromYears(dimMeta.material.names, materialYears),
    product: buildFromYears(dimMeta.product.names, productYears)
  }
}

function loadStore(): LossStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LossStore> & {
        plant?: Record<string, unknown>
      }
      const def = defaultStore()
      if (parsed && (parsed.line || parsed.plant)) {
        // 兼容旧结构：plant 为 厂区→年份→row，迁移为 年份→row（取第一个厂区或按年合并）
        let plant: LossStore['plant'] = { ...def.plant }
        if (parsed.plant) {
          const p = parsed.plant as Record<string, unknown>
          const firstKey = Object.keys(p)[0]
          if (firstKey && p[firstKey] && typeof p[firstKey] === 'object' && !('months' in (p[firstKey] as object))) {
            // 旧：name → year → {months,target}
            Object.values(p).forEach(byYear => {
              Object.entries(byYear as Record<string, PlantYearRow>).forEach(([y, row]) => {
                plant[y] = row
              })
            })
          } else {
            // 新：year → {months,target}
            plant = { ...plant, ...(p as Record<string, PlantYearRow>) }
          }
        }
        return {
          plant,
          line: { ...def.line, ...parsed.line },
          material: { ...def.material, ...parsed.material },
          product: { ...def.product, ...parsed.product }
        }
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
const columns = computed(() => {
  if (dimKey.value === 'plant') {
    // 厂区 Tab：年份 + 12 个月 + 目标值（无厂区字段）
    return [
      { title: '序号', key: 'index', dataIndex: 'index', width: 60, align: 'center' },
      { title: '年份', key: 'year', dataIndex: 'year', width: 100, align: 'center' },
      ...monthLabels.map((m, i) => ({
        title: m,
        key: `c${i + 1}`,
        dataIndex: `c${i + 1}`,
        width: 80,
        align: 'center'
      })),
      { title: '目标值', key: 'target', dataIndex: 'target', width: 100, align: 'center' }
    ]
  }
  return [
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
  ]
})

const tableData = computed(() => {
  if (dimKey.value === 'plant') {
    return activeYears.value.map((y, idx) => {
      const item = store.plant[y]
      const row: Record<string, any> = {
        key: y,
        index: idx + 1,
        year: `${y}年`,
        target: item?.target ?? 0
      }
      monthLabels.forEach((_, mi) => {
        row[`c${mi + 1}`] = item?.months?.[mi] ?? 0
      })
      return row
    })
  }

  const years = activeYears.value
  const map = store[dimKey.value as 'line' | 'material' | 'product']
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

const importTip = computed(() => {
  if (dimKey.value === 'plant') {
    return `导入【厂区】吨均废品损失：列含 年份、${monthLabels.join('、')}、目标值（${unit}）。行=年份。`
  }
  return `导入【${dimLabel.value}】吨均废品损失，覆盖 ${activeYears.value[0]}年~${activeYears.value[activeYears.value.length - 1]}年 数据。列格式：${firstCol.value}、${activeYears.value.map(y => `${y}年`).join('、')}（${unit}）。`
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

      const years = activeYears.value
      const dim = dimKey.value
      const names = rowNames.value
      const keyCol = firstCol.value

      if (dim === 'plant') {
        const plantMap = store.plant
        rows.forEach(row => {
          const year = String(row['年份'] ?? row['year'] ?? '').trim().replace(/年$/, '')
          if (!year) return
          const months = monthLabels.map((_, mi) => {
            const v = Number(row[`${mi + 1}月`] ?? row[monthLabels[mi]] ?? 0)
            return Number.isNaN(v) ? 0 : v
          })
          const target = Number(row['目标值'] ?? row['target'] ?? 0) || 0
          plantMap[year] = { months, target }
        })
      } else {
        const map = store[dim as 'line' | 'material' | 'product']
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
      }

      persistStore()
      message.success(`导入成功（${dimLabel.value}），共处理 ${rows.length} 行`)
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
  if (dimKey.value === 'plant') {
    const header = ['年份', ...monthLabels, '目标值']
    const body: unknown[][] = activeYears.value.map(y => {
      const item = store.plant[y]
      return [
        `${y}年`,
        ...(item?.months ?? Array(12).fill(0)),
        item?.target ?? 0
      ]
    })
    return { header, body }
  }
  const years = activeYears.value
  const names = rowNames.value
  const map = store[dimKey.value as 'line' | 'material' | 'product']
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
  /* 依赖 style.css 公共 report-card */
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
