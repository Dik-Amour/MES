<template>
  <div class="scheduling-rule">
    <!-- 顶部查询栏 -->
    <a-card :bordered="false" class="filter-card">
      <a-form layout="inline" :model="searchForm">
        <a-form-item label="毛坯件号">
          <a-input
            v-model:value="searchForm.blankPartNo"
            placeholder="请输入毛坯件号"
            allow-clear
            style="width: 180px"
            @press-enter="handleSearch"
          />
        </a-form-item>
        <a-form-item label="生产班组">
          <a-select
            v-model:value="searchForm.team"
            placeholder="请选择生产班组"
            allow-clear
            style="width: 150px"
          >
            <a-select-option v-for="t in teamOptions" :key="t" :value="t">{{ t }}</a-select-option>
          </a-select>
        </a-form-item>
        <a-form-item label="研箱区域">
          <a-select
            v-model:value="searchForm.boxArea"
            placeholder="请选择研箱区域"
            allow-clear
            style="width: 150px"
          >
            <a-select-option v-for="a in areaOptions" :key="a" :value="a">{{ a }}</a-select-option>
          </a-select>
        </a-form-item>
        <a-form-item label="规则状态">
          <a-select
            v-model:value="searchForm.status"
            placeholder="请选择状态"
            allow-clear
            style="width: 130px"
          >
            <a-select-option value="enabled">启用</a-select-option>
            <a-select-option value="disabled">停用</a-select-option>
          </a-select>
        </a-form-item>
        <a-form-item>
          <a-space :size="8">
            <a-button type="primary" @click="handleSearch">
              <SearchOutlined /> 查询
            </a-button>
            <a-button @click="handleReset">
              <ReloadOutlined /> 重置
            </a-button>
          </a-space>
        </a-form-item>
      </a-form>
    </a-card>

    <!-- 功能按钮卡片 -->
    <a-card :bordered="false" class="action-card">
      <a-space :size="8">
        <a-button type="primary" @click="handleAdd">
          <PlusOutlined /> 新增排产规则
        </a-button>
        <a-button @click="handleExport">
          <ExportOutlined /> 导出
        </a-button>
      </a-space>
    </a-card>

    <!-- 主表格：排产规则列表 -->
    <a-card :bordered="false" class="table-card">
      <a-table
        :columns="columns"
        :data-source="filteredData"
        :loading="loading"
        :pagination="pagination"
        :scroll="{ x: 2600 }"
        row-key="id"
        size="middle"
        @change="handleTableChange"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'flaskConfig'">
            {{ flaskSummary((record as SchedulingRuleRow).flaskRows) }}
          </template>
          <template v-else-if="column.key === 'autoSchedule'">
            <a-tag v-if="record.autoSchedule" color="blue">是</a-tag>
            <a-tag v-else>否</a-tag>
          </template>
          <template v-else-if="column.key === 'bottleneck'">
            <a-tag :color="bottleneckColor(record.bottleneck)">{{ record.bottleneck }}</a-tag>
          </template>
          <template v-else-if="column.key === 'status'">
            <a-tag v-if="record.status === 'enabled'" color="green">启用</a-tag>
            <a-tag v-else>停用</a-tag>
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space :size="4">
              <a-button type="link" size="small" @click="handleEdit(record as SchedulingRuleRow)">
                <EditOutlined /> 编辑
              </a-button>
              <a-button
                type="link"
                size="small"
                :danger="record.status === 'enabled'"
                @click="handleToggleStatus(record as SchedulingRuleRow)"
              >
                {{ record.status === 'enabled' ? '停用' : '启用' }}
              </a-button>
              <a-button type="link" size="small" danger @click="handleDelete(record as SchedulingRuleRow)">
                <DeleteOutlined /> 删除
              </a-button>
            </a-space>
          </template>
        </template>
        <template #emptyText>
          <span>暂无排产规则</span>
        </template>
      </a-table>
    </a-card>

    <!-- 新增/编辑排产规则弹窗 -->
    <a-modal
      v-model:open="modalVisible"
      :title="isEdit ? '编辑排产规则' : '新增排产规则'"
      :width="960"
      ok-text="保存"
      cancel-text="取消"
      :confirm-loading="saving"
      @ok="handleModalOk"
      @cancel="handleModalCancel"
    >
      <a-form :model="formData" :label-col="{ span: 9 }" :wrapper-col="{ span: 15 }">
        <!-- 基础信息 -->
        <div class="form-section">基础信息</div>
        <a-row :gutter="16">
          <a-col :span="12">
            <a-form-item label="毛坯件号" required>
              <a-select
                v-model:value="formData.blankPartNo"
                placeholder="请选择毛坯件号"
                show-search
                :filter-option="filterPartOption"
                @change="handlePartChange"
              >
                <a-select-option v-for="p in blankParts" :key="p.no" :value="p.no" :title="`${p.no} ${p.name}`">
                  {{ p.no }}
                </a-select-option>
              </a-select>
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="毛坯名称">
              <a-input v-model:value="formData.blankName" placeholder="自动带出" disabled />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="生产班组" required>
              <a-select v-model:value="formData.team" placeholder="请选择生产班组">
                <a-select-option v-for="t in teamOptions" :key="t" :value="t">{{ t }}</a-select-option>
              </a-select>
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="生产方式" required>
              <a-select v-model:value="formData.productionMethod" placeholder="请选择生产方式">
                <a-select-option v-for="m in methodOptions" :key="m" :value="m">{{ m }}</a-select-option>
              </a-select>
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="生产瓶颈">
              <a-select v-model:value="formData.bottleneck" placeholder="请选择生产瓶颈">
                <a-select-option v-for="b in bottleneckOptions" :key="b" :value="b">{{ b }}</a-select-option>
              </a-select>
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="参与排产">
              <a-select v-model:value="formData.autoSchedule">
                <a-select-option :value="true">是</a-select-option>
                <a-select-option :value="false">否</a-select-option>
              </a-select>
            </a-form-item>
          </a-col>
        </a-row>

        <!-- 砂箱配置 -->
        <div class="form-section">砂箱配置</div>
        <a-row :gutter="16">
          <a-col :span="12">
            <a-form-item label="砂箱类型">
              <a-select v-model:value="formData.flaskType" @change="handleFlaskTypeChange">
                <a-select-option v-for="t in flaskTypeOptions" :key="t" :value="t">{{ t }}</a-select-option>
              </a-select>
            </a-form-item>
          </a-col>
        </a-row>
        <a-table
          :columns="flaskColumns"
          :data-source="formData.flaskRows"
          :pagination="false"
          row-key="category"
          size="small"
          class="flask-table"
        >
          <template #bodyCell="{ column, record }">
            <template v-if="column.key === 'spec'">
              <a-select
                v-model:value="(record as FlaskRow).spec"
                placeholder="请选择砂箱规格"
                allow-clear
                style="width: 100%"
              >
                <a-select-option
                  v-for="opt in specOptionsOf((record as FlaskRow).category)"
                  :key="opt.spec"
                  :value="opt.spec"
                >
                  {{ opt.spec }}
                </a-select-option>
              </a-select>
            </template>
            <template v-else-if="column.key === 'usedPerSet'">
              <a-input-number
                v-model:value="(record as FlaskRow).usedPerSet"
                :min="1"
                :precision="0"
                style="width: 100%"
              />
            </template>
            <template v-else-if="column.key === 'available'">
              {{ availableOf((record as FlaskRow).category, (record as FlaskRow).spec) }}
            </template>
          </template>
        </a-table>

        <!-- 生产能力 -->
        <div class="form-section">生产能力</div>
        <a-row :gutter="16">
          <a-col :span="12">
            <a-form-item label="设备人员日产能">
              <div class="num-with-unit">
                <a-input-number
                v-model:value="formData.dailyCapacity"
                :min="0"
                :precision="0"
                placeholder="请输入"
                style="width: 100%"
              />
                <span class="unit">台/天</span>
              </div>
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="型板套数">
              <div class="num-with-unit">
                <a-input-number
                v-model:value="formData.plateSets"
                :min="0"
                :precision="0"
                placeholder="请输入"
                style="width: 100%"
              />
                <span class="unit">套</span>
              </div>
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="型板起模时间">
              <div class="num-with-unit">
                <a-input-number
                v-model:value="formData.plateMoldTime"
                :min="0"
                :precision="1"
                placeholder="请输入"
                style="width: 100%"
              />
                <span class="unit">小时</span>
              </div>
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="型板日产能">
              <div class="num-with-unit">
                <a-input-number
                v-model:value="formData.plateDailyCapacity"
                :min="0"
                :precision="0"
                placeholder="请输入"
                style="width: 100%"
              />
                <span class="unit">台/天</span>
              </div>
            </a-form-item>
          </a-col>
        </a-row>

        <!-- 研箱及周转 -->
        <div class="form-section">研箱及周转</div>
        <a-row :gutter="16">
          <a-col :span="12">
            <a-form-item label="研箱区域">
              <a-select v-model:value="formData.boxArea" placeholder="请选择研箱区域" allow-clear>
                <a-select-option v-for="a in areaOptions" :key="a" :value="a">{{ a }}</a-select-option>
              </a-select>
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="区域最大工位">
              <a-input-number
                v-model:value="formData.maxStations"
                :min="0"
                :precision="0"
                placeholder="请输入"
                style="width: 100%"
              />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="单台占用工位" required>
              <a-input-number
                v-model:value="formData.occupiedStations"
                :min="0"
                :precision="0"
                placeholder="请输入"
                style="width: 100%"
              />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="研箱时长">
              <div class="num-with-unit">
                <a-input-number
                v-model:value="formData.boxDuration"
                :min="0"
                :precision="1"
                placeholder="请输入"
                style="width: 100%"
              />
                <span class="unit">天</span>
              </div>
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="砂箱返回时长">
              <div class="num-with-unit">
                <a-input-number
                v-model:value="formData.flaskReturnDuration"
                :min="0"
                :precision="1"
                placeholder="请输入"
                style="width: 100%"
              />
                <span class="unit">天</span>
              </div>
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="周转总周期">
              <div class="num-with-unit">
              <a-input-number :value="totalCycle" disabled style="width: 100%" />
              <span class="unit">天</span>
            </div>
            </a-form-item>
          </a-col>
        </a-row>

        <!-- 其他信息 -->
        <div class="form-section">其他信息</div>
        <a-row :gutter="16">
          <a-col :span="12">
            <a-form-item label="规则状态">
              <a-select v-model:value="formData.status">
                <a-select-option value="enabled">启用</a-select-option>
                <a-select-option value="disabled">停用</a-select-option>
              </a-select>
            </a-form-item>
          </a-col>
          <a-col :span="24">
            <a-form-item label="备注" :label-col="{ span: 4 }" :wrapper-col="{ span: 19 }">
              <a-textarea
                v-model:value="formData.remark"
                placeholder="请输入备注"
                :rows="2"
                :maxlength="200"
              />
            </a-form-item>
          </a-col>
        </a-row>
      </a-form>
    </a-modal>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed } from 'vue'
import { message, Modal } from 'ant-design-vue'
import dayjs from 'dayjs'
import * as XLSX from 'xlsx'
import {
  SearchOutlined,
  ReloadOutlined,
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  ExportOutlined
} from '@ant-design/icons-vue'

// ---------- 类型定义 ----------
interface FlaskRow {
  category: string
  spec: string
  usedPerSet: number
}

interface SchedulingRuleRow {
  id: number
  blankPartNo: string
  blankName: string
  team: string
  productionMethod: string
  bottleneck: string
  autoSchedule: boolean
  flaskType: string
  flaskRows: FlaskRow[]
  dailyCapacity: number | null
  plateSets: number | null
  plateMoldTime: number | null
  plateDailyCapacity: number | null
  boxArea: string
  maxStations: number | null
  occupiedStations: number | null
  boxDuration: number | null
  flaskReturnDuration: number | null
  totalCycle: number | null
  status: 'enabled' | 'disabled'
  remark: string
  updateTime: string
}

type RuleStatus = 'enabled' | 'disabled'

// ---------- 主数据（mock） ----------
const blankParts = [
  { no: 'MP615010101', name: '机体毛坯（缸体）' },
  { no: 'MP615010201', name: '机体毛坯（油底壳面）' },
  { no: 'MP618020101', name: '曲轴毛坯' },
  { no: 'MP620030101', name: '缸盖毛坯' },
  { no: 'MP630040101', name: '进气歧管毛坯' },
  { no: 'MP650060101', name: '飞轮壳毛坯' }
]

const teamOptions = ['大机班', '中机班', '小机班', '造型一班', '造型二班']
const methodOptions = ['手工生产', '自动生产', '半自动生产']
const bottleneckOptions = ['砂箱', '设备', '人员', '型板', '无']
const areaOptions = ['大机地坑', '二号线地坑', '三号线地坑', '手工地坑']
const flaskTypeOptions = ['上箱+中箱+下箱', '上箱+下箱', '中箱+下箱']

// 砂箱规格主数据（按砂箱类别区分，含当前可用数量）
const flaskSpecOptions: Record<string, Array<{ spec: string; available: number }>> = {
  上箱: [
    { spec: '1400×900×500', available: 8 },
    { spec: '1300×800×450', available: 5 }
  ],
  中箱: [
    { spec: '1300×800×450', available: 6 },
    { spec: '1200×750×400', available: 4 }
  ],
  下箱: [
    { spec: '1200×750×400', available: 7 },
    { spec: '1000×700×350', available: 3 }
  ]
}

const specOptionsOf = (category: string) => flaskSpecOptions[category] ?? []

const availableOf = (category: string, spec: string) => {
  if (!spec) return '-'
  return flaskSpecOptions[category]?.find(o => o.spec === spec)?.available ?? '-'
}

const flaskSummary = (rows: FlaskRow[]) =>
  rows.map(r => `${r.category}×${r.usedPerSet}`).join('、')

// ---------- 规则 mock 数据 ----------
const defaultFlaskRows = (): FlaskRow[] => [
  { category: '上箱', spec: '1400×900×500', usedPerSet: 1 },
  { category: '中箱', spec: '1300×800×450', usedPerSet: 1 },
  { category: '下箱', spec: '1200×750×400', usedPerSet: 1 }
]

const rules = ref<SchedulingRuleRow[]>([
  {
    id: 1,
    blankPartNo: 'MP615010101',
    blankName: '机体毛坯（缸体）',
    team: '大机班',
    productionMethod: '自动生产',
    bottleneck: '砂箱',
    autoSchedule: true,
    flaskType: '上箱+中箱+下箱',
    flaskRows: defaultFlaskRows(),
    dailyCapacity: 4,
    plateSets: 2,
    plateMoldTime: 3,
    plateDailyCapacity: 4,
    boxArea: '大机地坑',
    maxStations: 6,
    occupiedStations: 3,
    boxDuration: 1,
    flaskReturnDuration: 4,
    totalCycle: 5,
    status: 'enabled',
    remark: '机体毛坯主力规则',
    updateTime: '2026-02-20 09:15'
  },
  {
    id: 2,
    blankPartNo: 'MP615010201',
    blankName: '机体毛坯（油底壳面）',
    team: '中机班',
    productionMethod: '自动生产',
    bottleneck: '型板',
    autoSchedule: true,
    flaskType: '上箱+中箱+下箱',
    flaskRows: defaultFlaskRows(),
    dailyCapacity: 3,
    plateSets: 2,
    plateMoldTime: 2.5,
    plateDailyCapacity: 3,
    boxArea: '二号线地坑',
    maxStations: 5,
    occupiedStations: 2,
    boxDuration: 1,
    flaskReturnDuration: 3,
    totalCycle: 4,
    status: 'enabled',
    remark: '',
    updateTime: '2026-02-21 14:32'
  },
  {
    id: 3,
    blankPartNo: 'MP618020101',
    blankName: '曲轴毛坯',
    team: '小机班',
    productionMethod: '手工生产',
    bottleneck: '人员',
    autoSchedule: false,
    flaskType: '上箱+下箱',
    flaskRows: [
      { category: '上箱', spec: '1400×900×500', usedPerSet: 1 },
      { category: '下箱', spec: '1200×750×400', usedPerSet: 1 }
    ],
    dailyCapacity: 2,
    plateSets: 1,
    plateMoldTime: 4,
    plateDailyCapacity: 2,
    boxArea: '手工地坑',
    maxStations: 4,
    occupiedStations: 4,
    boxDuration: 2,
    flaskReturnDuration: 4,
    totalCycle: 6,
    status: 'enabled',
    remark: '小批量件，暂不参与自动排产',
    updateTime: '2026-02-22 10:08'
  },
  {
    id: 4,
    blankPartNo: 'MP620030101',
    blankName: '缸盖毛坯',
    team: '造型一班',
    productionMethod: '半自动生产',
    bottleneck: '砂箱',
    autoSchedule: true,
    flaskType: '上箱+中箱+下箱',
    flaskRows: defaultFlaskRows(),
    dailyCapacity: 5,
    plateSets: 3,
    plateMoldTime: 3,
    plateDailyCapacity: 5,
    boxArea: '三号线地坑',
    maxStations: 6,
    occupiedStations: 3,
    boxDuration: 1,
    flaskReturnDuration: 4,
    totalCycle: 5,
    status: 'disabled',
    remark: '待工艺验证后启用',
    updateTime: '2026-02-23 16:45'
  },
  {
    id: 5,
    blankPartNo: 'MP650060101',
    blankName: '飞轮壳毛坯',
    team: '造型二班',
    productionMethod: '自动生产',
    bottleneck: '无',
    autoSchedule: true,
    flaskType: '中箱+下箱',
    flaskRows: [
      { category: '中箱', spec: '1300×800×450', usedPerSet: 1 },
      { category: '下箱', spec: '1000×700×350', usedPerSet: 1 }
    ],
    dailyCapacity: 4,
    plateSets: 2,
    plateMoldTime: 3,
    plateDailyCapacity: 4,
    boxArea: '大机地坑',
    maxStations: 6,
    occupiedStations: 3,
    boxDuration: 1,
    flaskReturnDuration: 4,
    totalCycle: 5,
    status: 'enabled',
    remark: '',
    updateTime: '2026-02-24 08:20'
  }
])

// ---------- 顶部查询 ----------
const searchForm = reactive({
  blankPartNo: '',
  team: undefined as string | undefined,
  boxArea: undefined as string | undefined,
  status: undefined as RuleStatus | undefined
})

const loading = ref(false)

const pagination = reactive({
  current: 1,
  pageSize: 10,
  total: 0,
  showSizeChanger: true,
  showQuickJumper: true,
  showTotal: (total: number) => `共 ${total} 条`
})

const filteredData = computed(() => {
  let list = rules.value
  const partNo = searchForm.blankPartNo.trim().toLowerCase()
  if (partNo) list = list.filter(r => r.blankPartNo.toLowerCase().includes(partNo))
  if (searchForm.team) list = list.filter(r => r.team === searchForm.team)
  if (searchForm.boxArea) list = list.filter(r => r.boxArea === searchForm.boxArea)
  if (searchForm.status) list = list.filter(r => r.status === searchForm.status)
  pagination.total = list.length
  return list
})

const columns = [
  { title: '毛坯件号', dataIndex: 'blankPartNo', key: 'blankPartNo', width: 145, fixed: 'left' as const },
  { title: '毛坯名称', dataIndex: 'blankName', key: 'blankName', width: 170 },
  { title: '生产班组', dataIndex: 'team', key: 'team', width: 100 },
  { title: '生产方式', dataIndex: 'productionMethod', key: 'productionMethod', width: 105 },
  { title: '生产瓶颈', key: 'bottleneck', width: 95 },
  { title: '参与排产', key: 'autoSchedule', width: 95 },
  { title: '砂箱类型', dataIndex: 'flaskType', key: 'flaskType', width: 140 },
  { title: '砂箱配置', key: 'flaskConfig', width: 170 },
  { title: '设备人员日产能(台/天)', dataIndex: 'dailyCapacity', key: 'dailyCapacity', width: 170 },
  { title: '型板套数', dataIndex: 'plateSets', key: 'plateSets', width: 95 },
  { title: '型板起模时间(小时)', dataIndex: 'plateMoldTime', key: 'plateMoldTime', width: 150 },
  { title: '型板日产能(台/天)', dataIndex: 'plateDailyCapacity', key: 'plateDailyCapacity', width: 150 },
  { title: '研箱区域', dataIndex: 'boxArea', key: 'boxArea', width: 110 },
  { title: '区域最大工位', dataIndex: 'maxStations', key: 'maxStations', width: 115 },
  { title: '单台占用工位', dataIndex: 'occupiedStations', key: 'occupiedStations', width: 115 },
  { title: '研箱时长(天)', dataIndex: 'boxDuration', key: 'boxDuration', width: 115 },
  { title: '砂箱返回时长(天)', dataIndex: 'flaskReturnDuration', key: 'flaskReturnDuration', width: 140 },
  { title: '周转总周期(天)', dataIndex: 'totalCycle', key: 'totalCycle', width: 125 },
  { title: '规则状态', key: 'status', width: 90 },
  { title: '备注', dataIndex: 'remark', key: 'remark', width: 170 },
  { title: '更新时间', dataIndex: 'updateTime', key: 'updateTime', width: 155 },
  { title: '操作', key: 'action', width: 200, fixed: 'right' as const }
]

const bottleneckColor = (value: string) => {
  switch (value) {
    case '设备':
      return 'orange'
    case '人员':
      return 'purple'
    case '型板':
      return 'geekblue'
    case '砂箱':
      return 'red'
    default:
      return 'green'
  }
}

const handleSearch = () => {
  pagination.current = 1
}

const handleReset = () => {
  searchForm.blankPartNo = ''
  searchForm.team = undefined
  searchForm.boxArea = undefined
  searchForm.status = undefined
  pagination.current = 1
}

const handleTableChange = (pag: { current?: number; pageSize?: number }) => {
  pagination.current = pag.current ?? 1
  pagination.pageSize = pag.pageSize ?? pagination.pageSize
}

// ---------- 导出 ----------
const handleExport = () => {
  const list = filteredData.value
  if (!list.length) {
    message.warning('当前筛选结果无数据可导出')
    return
  }
  const header = [
    '毛坯件号',
    '毛坯名称',
    '生产班组',
    '生产方式',
    '生产瓶颈',
    '参与排产',
    '砂箱类型',
    '砂箱配置',
    '设备人员日产能(台/天)',
    '型板套数',
    '型板起模时间(小时)',
    '型板日产能(台/天)',
    '研箱区域',
    '区域最大工位',
    '单台占用工位',
    '研箱时长(天)',
    '砂箱返回时长(天)',
    '周转总周期(天)',
    '规则状态',
    '备注',
    '更新时间'
  ]
  const rows = list.map(r => [
    r.blankPartNo,
    r.blankName,
    r.team,
    r.productionMethod,
    r.bottleneck,
    r.autoSchedule ? '是' : '否',
    r.flaskType,
    flaskSummary(r.flaskRows),
    r.dailyCapacity ?? '',
    r.plateSets ?? '',
    r.plateMoldTime ?? '',
    r.plateDailyCapacity ?? '',
    r.boxArea,
    r.maxStations ?? '',
    r.occupiedStations ?? '',
    r.boxDuration ?? '',
    r.flaskReturnDuration ?? '',
    r.totalCycle ?? '',
    r.status === 'enabled' ? '启用' : '停用',
    r.remark,
    r.updateTime
  ])
  const ws = XLSX.utils.aoa_to_sheet([header, ...rows])
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, '毛坯排产规则')
  XLSX.writeFile(wb, `毛坯排产规则_${dayjs().format('YYYYMMDDHHmm')}.xlsx`)
  message.success(`导出成功，共 ${list.length} 条`)
}

// ---------- 行操作：编辑 / 启用停用 / 删除 ----------
const handleToggleStatus = (record: SchedulingRuleRow) => {
  const next: RuleStatus = record.status === 'enabled' ? 'disabled' : 'enabled'
  Modal.confirm({
    title: next === 'disabled' ? '确认停用' : '确认启用',
    content:
      next === 'disabled'
        ? `确定停用毛坯件号「${record.blankPartNo}」的排产规则吗？停用后该规则不参与自动排产。`
        : `确定启用毛坯件号「${record.blankPartNo}」的排产规则吗？`,
    onOk() {
      record.status = next
      record.updateTime = dayjs().format('YYYY-MM-DD HH:mm')
      message.success(next === 'disabled' ? '已停用' : '已启用')
    }
  })
}

const handleDelete = (record: SchedulingRuleRow) => {
  Modal.confirm({
    title: '确认删除',
    content: `确定删除毛坯件号「${record.blankPartNo}」的排产规则吗？删除后需重新维护。`,
    okButtonProps: { danger: true },
    onOk() {
      rules.value = rules.value.filter(r => r.id !== record.id)
      message.success('删除成功')
    }
  })
}

// ---------- 新增/编辑弹窗 ----------
const modalVisible = ref(false)
const isEdit = ref(false)
const editingId = ref(0)
const saving = ref(false)

const flaskColumns = [
  { title: '砂箱类别', dataIndex: 'category', key: 'category', width: 140 },
  { title: '砂箱规格', key: 'spec', width: 240 },
  { title: '单台使用数量', key: 'usedPerSet', width: 160 },
  { title: '当前可用数量', key: 'available', width: 160 }
]

const defaultFormData = () => ({
  blankPartNo: undefined as string | undefined,
  blankName: '',
  team: undefined as string | undefined,
  productionMethod: undefined as string | undefined,
  bottleneck: undefined as string | undefined,
  autoSchedule: true,
  flaskType: '上箱+中箱+下箱',
  flaskRows: defaultFlaskRows() as FlaskRow[],
  dailyCapacity: null as number | null,
  plateSets: null as number | null,
  plateMoldTime: null as number | null,
  plateDailyCapacity: null as number | null,
  boxArea: undefined as string | undefined,
  maxStations: null as number | null,
  occupiedStations: null as number | null,
  boxDuration: null as number | null,
  flaskReturnDuration: null as number | null,
  status: 'enabled' as RuleStatus,
  remark: ''
})

const formData = reactive(defaultFormData())

// 周转总周期 = 研箱时长 + 砂箱返回时长
const totalCycle = computed(() => {
  const a = formData.boxDuration ?? 0
  const b = formData.flaskReturnDuration ?? 0
  return a + b
})

const resetForm = () => {
  Object.assign(formData, defaultFormData())
}

const filterPartOption = (input: string, option: any) => {
  const kw = input.toLowerCase()
  const no = String(option.value ?? '').toLowerCase()
  const name = blankParts.find(p => p.no === option.value)?.name ?? ''
  return no.includes(kw) || name.toLowerCase().includes(kw)
}

// 选择毛坯件号后自动带出毛坯名称
const handlePartChange = (value: string) => {
  formData.blankName = blankParts.find(p => p.no === value)?.name ?? ''
}

// 砂箱类型切换：按类别重建砂箱明细（保留同类已填规格）
const handleFlaskTypeChange = (value: string) => {
  const categories = String(value).split('+')
  formData.flaskRows = categories.map(cat => {
    const kept = formData.flaskRows.find(r => r.category === cat)
    if (kept) return { ...kept }
    const first = specOptionsOf(cat)[0]
    return { category: cat, spec: first?.spec ?? '', usedPerSet: 1 }
  })
}

const handleAdd = () => {
  isEdit.value = false
  editingId.value = 0
  resetForm()
  modalVisible.value = true
}

const handleEdit = (record: SchedulingRuleRow) => {
  isEdit.value = true
  editingId.value = record.id
  Object.assign(formData, {
    blankPartNo: record.blankPartNo,
    blankName: record.blankName,
    team: record.team,
    productionMethod: record.productionMethod,
    bottleneck: record.bottleneck,
    autoSchedule: record.autoSchedule,
    flaskType: record.flaskType,
    flaskRows: record.flaskRows.map(r => ({ ...r })),
    dailyCapacity: record.dailyCapacity,
    plateSets: record.plateSets,
    plateMoldTime: record.plateMoldTime,
    plateDailyCapacity: record.plateDailyCapacity,
    boxArea: record.boxArea,
    maxStations: record.maxStations,
    occupiedStations: record.occupiedStations,
    boxDuration: record.boxDuration,
    flaskReturnDuration: record.flaskReturnDuration,
    status: record.status,
    remark: record.remark
  })
  modalVisible.value = true
}

const handleModalCancel = () => {
  modalVisible.value = false
}

const handleModalOk = () => {
  if (!formData.blankPartNo) {
    message.warning('请选择毛坯件号')
    return
  }
  if (!formData.team) {
    message.warning('请选择生产班组')
    return
  }
  if (!formData.productionMethod) {
    message.warning('请选择生产方式')
    return
  }
  for (const row of formData.flaskRows) {
    if (!row.spec) {
      message.warning(`请选择${row.category}的砂箱规格`)
      return
    }
    if (!row.usedPerSet || row.usedPerSet < 1) {
      message.warning(`请填写${row.category}的单台使用数量`)
      return
    }
  }
  if (formData.occupiedStations === null) {
    message.warning('请填写单台占用工位')
    return
  }
  if (formData.maxStations !== null && formData.occupiedStations > formData.maxStations) {
    message.warning('单台占用工位不能大于区域最大工位')
    return
  }
  const duplicate = rules.value.some(
    r => r.blankPartNo === formData.blankPartNo && r.team === formData.team && r.id !== editingId.value
  )
  if (duplicate) {
    message.warning(`毛坯件号「${formData.blankPartNo}」在该生产班组下已存在排产规则`)
    return
  }

  saving.value = true
  setTimeout(() => {
    const payload: Omit<SchedulingRuleRow, 'id' | 'updateTime'> = {
      blankPartNo: formData.blankPartNo!,
      blankName: formData.blankName,
      team: formData.team!,
      productionMethod: formData.productionMethod!,
      bottleneck: formData.bottleneck ?? '无',
      autoSchedule: formData.autoSchedule,
      flaskType: formData.flaskType,
      flaskRows: formData.flaskRows.map(r => ({ ...r })),
      dailyCapacity: formData.dailyCapacity,
      plateSets: formData.plateSets,
      plateMoldTime: formData.plateMoldTime,
      plateDailyCapacity: formData.plateDailyCapacity,
      boxArea: formData.boxArea ?? '',
      maxStations: formData.maxStations,
      occupiedStations: formData.occupiedStations,
      boxDuration: formData.boxDuration,
      flaskReturnDuration: formData.flaskReturnDuration,
      totalCycle: totalCycle.value,
      status: formData.status,
      remark: formData.remark.trim()
    }
    const updateTime = dayjs().format('YYYY-MM-DD HH:mm')

    if (isEdit.value) {
      const idx = rules.value.findIndex(r => r.id === editingId.value)
      if (idx !== -1) {
        rules.value[idx] = { ...rules.value[idx], ...payload, updateTime }
      }
      message.success('保存成功')
    } else {
      rules.value.unshift({ id: Date.now(), ...payload, updateTime })
      message.success('新增成功')
      pagination.current = 1
    }
    saving.value = false
    modalVisible.value = false
  }, 400)
}
</script>

<style scoped>
.scheduling-rule {
  padding: 16px;
}

.filter-card {
  margin-bottom: 16px;
}

.action-card {
  margin-bottom: 16px;
}

.table-card {
  margin-bottom: 16px;
}

.form-section {
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
  padding-bottom: 6px;
  border-bottom: 1px solid #f0f0f0;
  margin: 4px 0 16px;
}

.flask-table {
  margin: -4px 0 16px;
}

.num-with-unit {
  display: flex;
  align-items: center;
  width: 100%;
}

.num-with-unit :deep(.ant-input-number) {
  flex: 1;
}

.unit {
  margin-left: 8px;
  color: #999;
  white-space: nowrap;
}

:deep(.ant-form-item) {
  margin-bottom: 12px;
}

:deep(.ant-input-number) {
  width: 100%;
}
</style>
