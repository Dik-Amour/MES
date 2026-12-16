<template>
  <div class="scheduling-plan">
    <div class="plan-layout">
      <!-- 左侧：毛坯待排产计划 -->
      <div class="plan-left">
        <div class="plan-left-header">
          <a-button type="text" size="small" class="nav-btn nav-prev">
            <LeftOutlined />
          </a-button>
          <span class="plan-title">{{ monthLabel }}毛坯待排产计划</span>
          <a-button type="text" size="small" class="nav-btn nav-next">
            <RightOutlined />
          </a-button>
        </div>
        <div class="plan-left-body">
          <a-table
            :columns="planColumns"
            :data-source="[]"
            :pagination="false"
            :scroll="{ x: 340 }"
            size="small"
            row-key="id"
          >
            <template #emptyText>
              <span>暂无数据</span>
            </template>
          </a-table>
        </div>
      </div>

      <!-- 右侧：日历排产区 -->
      <div class="plan-right">
        <div class="toolbar">
          <a-space :size="8">
            <a-button type="primary">
              <UploadOutlined /> 导入
            </a-button>
            <a-button type="primary" class="dispatch-btn">
              <SendOutlined /> 下发
            </a-button>
            <a-button type="primary">
              <CalendarOutlined /> 毛坯排产明细
            </a-button>
            <a-button type="primary" @click="checkVisible = true">
              <CheckCircleOutlined /> 排产校验
            </a-button>
            <a-button type="primary">
              <ThunderboltOutlined /> 智能排产
            </a-button>
          </a-space>
          <a-space :size="8">
            <a-button type="primary" @click="goCurrentMonth">当前月</a-button>
            <a-button @click="goPrevMonth">
              <LeftOutlined /> 上月
            </a-button>
            <a-date-picker
              v-model:value="currentMonth"
              picker="month"
              :allow-clear="false"
              style="width: 140px"
            />
            <a-button @click="goNextMonth">
              下月 <RightOutlined />
            </a-button>
          </a-space>
        </div>

        <div class="calendar">
          <div class="cal-head">
            <div v-for="w in weekLabels" :key="w" class="cal-head-cell">{{ w }}</div>
          </div>
          <div class="cal-body" :style="gridTemplateRows">
            <div
              v-for="(day, idx) in calendarDays"
              :key="idx"
              class="cal-cell"
              :class="{ out: !day.inMonth }"
            >
              <span class="day-num">{{ day.day }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 排产规则校验弹窗 -->
    <a-modal
      v-model:open="checkVisible"
      title="排产规则校验"
      :width="960"
      :footer="null"
      @cancel="checkVisible = false"
    >
      <!-- 排产日期与操作 -->
      <div class="check-toolbar">
        <span class="check-label">排产日期：</span>
        <a-range-picker
          v-model:value="checkRange"
          :allow-clear="false"
          style="width: 260px"
        />
        <a-button type="primary" :loading="checking" @click="handleRecheck">
          重新校验
        </a-button>
        <a-button @click="handleCheckExport">
          <ExportOutlined /> 导出
        </a-button>
      </div>

      <!-- 校验结果统计 -->
      <div class="check-stats">
        <span>校验计划：<b>{{ stats.plan }}</b>条</span>
        <span class="stat-normal">正常：<b>{{ stats.normal }}</b>条</span>
        <span class="stat-abnormal">异常：<b>{{ stats.abnormal }}</b>条</span>
      </div>

      <!-- 异常分类页签 -->
      <div class="check-tabs">
        <span
          v-for="t in checkTabs"
          :key="t"
          class="check-tab"
          :class="{ active: activeTab === t }"
          @click="handleTabChange(t)"
        >
          {{ t }}({{ tabCount(t) }})
        </span>
      </div>

      <!-- 异常明细：按页签切换分类专属列 -->
      <a-table
        :columns="activeColumns"
        :data-source="filteredChecks"
        :pagination="checkPagination"
        :scroll="{ x: 780 }"
        row-key="id"
        size="middle"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'type'">
            <a-tag :color="typeColor((record as CheckRow).type)">
              {{ (record as CheckRow).type }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'maxDaily'">
            {{ (record as CheckRow).maxDaily ?? '—' }}
          </template>
          <template v-else-if="column.key === 'blankPartNo'">
            {{ (record as CheckRow).blankPartNo || '-' }}
          </template>
          <template v-else-if="column.key === 'blankName'">
            {{ (record as CheckRow).blankName || '-' }}
          </template>
          <template v-else-if="column.key === 'action'">
            <a-button
              v-if="(record as CheckRow).type === '规则缺失'"
              type="link"
              size="small"
              @click="handleMaintain"
            >
              去维护
            </a-button>
            <a-button v-else type="link" size="small" @click="openDetail(record as CheckRow)">
              查看详情
            </a-button>
          </template>
        </template>
        <template #emptyText>
          <span>暂无异常数据</span>
        </template>
      </a-table>

      <div v-if="activeTab === '工位异常'" class="check-hint">
        已占用工位按已安排的生产任务及研箱时长计算
      </div>
    </a-modal>

    <!-- 异常记录详情弹窗 -->
    <a-modal
      v-model:open="detailVisible"
      :title="`${detailRow?.type ?? ''}详情`"
      :width="640"
      :footer="null"
      @cancel="detailVisible = false"
    >
      <a-descriptions v-if="detailRow" :column="2" bordered size="small">
        <a-descriptions-item
          v-for="item in detailItems"
          :key="item.label"
          :label="item.label"
          :span="item.span ?? 1"
        >
          {{ item.value }}
        </a-descriptions-item>
      </a-descriptions>
      <div class="check-footer">
        <a-button type="primary" @click="detailVisible = false">关闭</a-button>
      </div>
    </a-modal>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import dayjs, { type Dayjs } from 'dayjs'
import { message } from 'ant-design-vue'
import * as XLSX from 'xlsx'
import {
  LeftOutlined,
  RightOutlined,
  UploadOutlined,
  SendOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ExportOutlined,
  ThunderboltOutlined
} from '@ant-design/icons-vue'

const router = useRouter()

// ---------- 左侧待排产计划表头（仅展示） ----------
const planColumns = [
  { title: '毛坯件号', dataIndex: 'blankPartNo', key: 'blankPartNo', width: 90 },
  { title: '计划(件)', dataIndex: 'planQty', key: 'planQty', width: 70 },
  { title: '单重(kg)', dataIndex: 'unitWeight', key: 'unitWeight', width: 75 },
  { title: '浇注重量(kg)', dataIndex: 'pourWeight', key: 'pourWeight', width: 100 },
  { title: '砂箱总数', dataIndex: 'flaskTotal', key: 'flaskTotal', width: 75 }
]

// ---------- 日历（仅按月份渲染空格子） ----------
const weekLabels = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日']

const currentMonth = ref<Dayjs>(dayjs('2026-12-01'))

const monthLabel = computed(() => currentMonth.value.format('YYYY年M月'))

interface CalendarDay {
  day: number
  inMonth: boolean
}

// 以周一开始，生成当月所在周的完整格子（含前后月补位）
const calendarDays = computed<CalendarDay[]>(() => {
  const monthStart = currentMonth.value.startOf('month')
  const daysInMonth = monthStart.daysInMonth()
  // JS: Sunday=0 … Saturday=6；转成以周一为 0
  const offset = (monthStart.day() + 6) % 7
  const totalCells = Math.ceil((offset + daysInMonth) / 7) * 7

  const days: CalendarDay[] = []
  for (let i = 0; i < totalCells; i++) {
    const date = monthStart.subtract(offset, 'day').add(i, 'day')
    days.push({ day: date.date(), inMonth: date.month() === monthStart.month() })
  }
  return days
})

const gridTemplateRows = computed(() => {
  const weeks = calendarDays.value.length / 7
  return { gridTemplateRows: `repeat(${weeks}, minmax(96px, 1fr))` }
})

const goPrevMonth = () => {
  currentMonth.value = currentMonth.value.subtract(1, 'month')
}

const goNextMonth = () => {
  currentMonth.value = currentMonth.value.add(1, 'month')
}

const goCurrentMonth = () => {
  currentMonth.value = dayjs('2026-12-01')
}

// ---------- 排产规则校验 ----------
type CheckType = '砂箱异常' | '型板异常' | '产能异常' | '工位异常' | '规则缺失'

interface CheckRow {
  id: number
  date: string // 排产日期（规则缺失无日期）
  blankPartNo: string
  blankName: string
  type: CheckType
  reason: string // 异常原因 / 缺失内容
  // 砂箱异常
  flaskType?: string
  requiredQty?: number
  availableQty?: number
  // 型板异常 / 产能异常
  scheduledQty?: number
  maxDaily?: number | null
  // 工位异常
  areaName?: string
  maxStations?: number
  occupiedStations?: number
  requiredStations?: number
}

const checkVisible = ref(false)
const checking = ref(false)
const checkRange = ref<[Dayjs, Dayjs]>([dayjs('2026-12-01'), dayjs('2026-12-31')])
const activeTab = ref<string>('全部异常')
const checkTabs = ['全部异常', '砂箱异常', '型板异常', '产能异常', '工位异常', '规则缺失']

// 校验计划总条数（通过校验的不进异常明细）
const PLAN_TOTAL = 120

const buildCheckRows = (): CheckRow[] => {
  const rows: CheckRow[] = []
  let id = 1
  const push = (row: Omit<CheckRow, 'id'>) => rows.push({ id: id++, ...row })

  // 砂箱异常
  push({ date: '12-16', blankPartNo: 'A001', blankName: '机体A', type: '砂箱异常', reason: '缺少2个上箱', flaskType: '上箱', requiredQty: 10, availableQty: 8 })
  push({ date: '12-16', blankPartNo: 'A002', blankName: '机体B', type: '砂箱异常', reason: '缺少3个下箱', flaskType: '下箱', requiredQty: 6, availableQty: 3 })
  push({ date: '12-17', blankPartNo: 'A003', blankName: '机体C', type: '砂箱异常', reason: '砂箱预计12月19日返回', flaskType: '中箱', requiredQty: 4, availableQty: 0 })

  // 型板异常
  push({ date: '12-16', blankPartNo: 'A001', blankName: '机体A', type: '型板异常', reason: '超出型板产能2台', scheduledQty: 6, maxDaily: 4 })
  push({ date: '12-17', blankPartNo: '', blankName: '12WH32机体', type: '型板异常', reason: '共用型板已被18WH30占用', scheduledQty: 1, maxDaily: null })

  // 产能异常
  push({ date: '12-16', blankPartNo: '', blankName: 'WHM6160机体', type: '产能异常', reason: '超出日产能3台', scheduledQty: 15, maxDaily: 12 })
  push({ date: '12-17', blankPartNo: '', blankName: 'WHM6160曲轴', type: '产能异常', reason: '超出日产能5台', scheduledQty: 20, maxDaily: 15 })

  // 工位异常（已占用工位按已排生产任务及研箱时长计算）
  push({ date: '12-16', blankPartNo: '', blankName: '', type: '工位异常', reason: '超出3个工位', areaName: '大机地坑', maxStations: 6, occupiedStations: 3, requiredStations: 6 })
  push({ date: '12-17', blankPartNo: '', blankName: '', type: '工位异常', reason: '超出2个工位', areaName: '曲轴地坑', maxStations: 8, occupiedStations: 6, requiredStations: 4 })

  // 规则缺失
  push({ date: '', blankPartNo: 'A001', blankName: '机体A', type: '规则缺失', reason: '未维护排产规则' })
  push({ date: '', blankPartNo: 'A002', blankName: '机体B', type: '规则缺失', reason: '未配置砂箱类型' })
  push({ date: '', blankPartNo: 'A003', blankName: '机体C', type: '规则缺失', reason: '未维护最大产能' })
  push({ date: '', blankPartNo: 'A004', blankName: '机体D', type: '规则缺失', reason: '未维护研箱时长' })

  return rows
}

const checkRows = ref<CheckRow[]>(buildCheckRows())

const stats = computed(() => {
  const abnormal = checkRows.value.length
  return {
    plan: PLAN_TOTAL,
    normal: PLAN_TOTAL - abnormal,
    abnormal
  }
})

const tabCount = (tab: string) =>
  tab === '全部异常'
    ? checkRows.value.length
    : checkRows.value.filter(r => r.type === tab).length

const handleTabChange = (tab: string) => {
  activeTab.value = tab
  checkPagination.current = 1
}

const checkPagination = reactive({
  current: 1,
  pageSize: 10,
  showSizeChanger: true,
  showTotal: (total: number) => `共 ${total} 条`
})

const filteredChecks = computed(() =>
  activeTab.value === '全部异常'
    ? checkRows.value
    : checkRows.value.filter(r => r.type === activeTab.value)
)

interface CheckColumn {
  title: string
  dataIndex?: string
  key: string
  width?: number
}

// 全部异常：通用列
const allColumns: CheckColumn[] = [
  { title: '排产日期', dataIndex: 'date', key: 'date', width: 110 },
  { title: '毛坯件号', dataIndex: 'blankPartNo', key: 'blankPartNo', width: 120 },
  { title: '毛坯名称', dataIndex: 'blankName', key: 'blankName', width: 140 },
  { title: '异常类型', key: 'type', width: 110 },
  { title: '异常原因', dataIndex: 'reason', key: 'reason' },
  { title: '操作', key: 'action', width: 110 }
]

// 分类页签：各类异常专属列
const categoryColumns: Record<string, CheckColumn[]> = {
  砂箱异常: [
    { title: '排产日期', dataIndex: 'date', key: 'date', width: 110 },
    { title: '毛坯名称', dataIndex: 'blankName', key: 'blankName', width: 130 },
    { title: '砂箱类型', dataIndex: 'flaskType', key: 'flaskType', width: 110 },
    { title: '所需数量', dataIndex: 'requiredQty', key: 'requiredQty', width: 110 },
    { title: '可用数量', dataIndex: 'availableQty', key: 'availableQty', width: 110 },
    { title: '异常原因', dataIndex: 'reason', key: 'reason' }
  ],
  型板异常: [
    { title: '排产日期', dataIndex: 'date', key: 'date', width: 110 },
    { title: '毛坯名称', dataIndex: 'blankName', key: 'blankName', width: 150 },
    { title: '排产数量', dataIndex: 'scheduledQty', key: 'scheduledQty', width: 110 },
    { title: '型板最大日产能', dataIndex: 'maxDaily', key: 'maxDaily', width: 150 },
    { title: '异常原因', dataIndex: 'reason', key: 'reason' }
  ],
  产能异常: [
    { title: '排产日期', dataIndex: 'date', key: 'date', width: 110 },
    { title: '毛坯名称', dataIndex: 'blankName', key: 'blankName', width: 160 },
    { title: '排产数量', dataIndex: 'scheduledQty', key: 'scheduledQty', width: 110 },
    { title: '设备人员最大产能', dataIndex: 'maxDaily', key: 'maxDaily', width: 170 },
    { title: '异常原因', dataIndex: 'reason', key: 'reason' }
  ],
  工位异常: [
    { title: '排产日期', dataIndex: 'date', key: 'date', width: 110 },
    { title: '研箱区域', dataIndex: 'areaName', key: 'areaName', width: 130 },
    { title: '最大工位', dataIndex: 'maxStations', key: 'maxStations', width: 110 },
    { title: '已占用工位', dataIndex: 'occupiedStations', key: 'occupiedStations', width: 120 },
    { title: '本次需要', dataIndex: 'requiredStations', key: 'requiredStations', width: 110 },
    { title: '异常原因', dataIndex: 'reason', key: 'reason' }
  ],
  规则缺失: [
    { title: '毛坯件号', dataIndex: 'blankPartNo', key: 'blankPartNo', width: 130 },
    { title: '毛坯名称', dataIndex: 'blankName', key: 'blankName', width: 140 },
    { title: '缺失内容', dataIndex: 'reason', key: 'reason' },
    { title: '操作', key: 'action', width: 110 }
  ]
}

const activeColumns = computed(() =>
  activeTab.value === '全部异常'
    ? allColumns
    : categoryColumns[activeTab.value] ?? allColumns
)

const typeColor = (type: CheckType) => {
  switch (type) {
    case '砂箱异常':
      return 'orange'
    case '型板异常':
      return 'purple'
    case '产能异常':
      return 'red'
    case '工位异常':
      return 'geekblue'
    default:
      return 'default'
  }
}

// ---------- 异常记录详情 ----------
const detailVisible = ref(false)
const detailRow = ref<CheckRow | null>(null)

const openDetail = (row: CheckRow) => {
  detailRow.value = row
  detailVisible.value = true
}

const detailItems = computed(() => {
  const r = detailRow.value
  if (!r) return []
  const items: Array<{ label: string; value: string; span?: number }> = []
  const push = (label: string, value: string | number | null | undefined, span?: number) => {
    const text =
      value === null || value === undefined || value === '' ? '-' : String(value)
    items.push(span ? { label, value: text, span } : { label, value: text })
  }

  if (r.type === '工位异常') {
    push('排产日期', r.date)
    push('研箱区域', r.areaName)
    push('最大工位', r.maxStations)
    push('已占用工位', r.occupiedStations)
    push('本次需要', r.requiredStations)
    push('异常原因', r.reason, 2)
  } else if (r.type === '规则缺失') {
    push('毛坯件号', r.blankPartNo)
    push('毛坯名称', r.blankName)
    push('缺失内容', r.reason, 2)
  } else if (r.type === '砂箱异常') {
    push('排产日期', r.date)
    push('毛坯件号', r.blankPartNo)
    push('毛坯名称', r.blankName)
    push('砂箱类型', r.flaskType)
    push('所需数量', r.requiredQty)
    push('可用数量', r.availableQty)
    push('异常原因', r.reason, 2)
  } else if (r.type === '型板异常') {
    push('排产日期', r.date)
    push('毛坯件号', r.blankPartNo)
    push('毛坯名称', r.blankName)
    push('排产数量', r.scheduledQty)
    push('型板最大日产能', r.maxDaily === null ? '—' : r.maxDaily)
    push('异常原因', r.reason, 2)
  } else {
    push('排产日期', r.date)
    push('毛坯件号', r.blankPartNo)
    push('毛坯名称', r.blankName)
    push('排产数量', r.scheduledQty)
    push('设备人员最大产能', r.maxDaily === null ? '—' : r.maxDaily)
    push('异常原因', r.reason, 2)
  }
  return items
})

// 规则缺失：跳转排产规则维护
const handleMaintain = () => {
  detailVisible.value = false
  checkVisible.value = false
  router.push('/blank-scheduling/rule')
}

const handleRecheck = () => {
  checking.value = true
  setTimeout(() => {
    checking.value = false
    message.success('排产规则校验完成')
  }, 600)
}

const handleCheckExport = () => {
  const list = filteredChecks.value
  if (!list.length) {
    message.warning('当前筛选结果无数据可导出')
    return
  }
  const header = ['排产日期', '毛坯件号', '毛坯名称', '异常类型', '异常原因']
  const rows = list.map(r => [r.date, r.blankPartNo, r.blankName, r.type, r.reason])
  const ws = XLSX.utils.aoa_to_sheet([header, ...rows])
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, '排产规则校验')
  XLSX.writeFile(wb, `排产规则校验_${dayjs().format('YYYYMMDDHHmm')}.xlsx`)
  message.success(`导出成功，共 ${list.length} 条`)
}
</script>

<style scoped>
.scheduling-plan {
  padding: 16px;
}

.plan-layout {
  display: flex;
  gap: 12px;
  height: calc(100vh - 190px);
  min-height: 620px;
}

/* ---------- 左侧待排产计划 ---------- */
.plan-left {
  width: 320px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 4px;
  overflow: hidden;
}

.plan-left-header {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 10px 8px;
  border-bottom: 1px solid #f0f0f0;
  background: #fff;
}

.plan-title {
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
}

.nav-btn {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  color: #999;
}

.nav-prev {
  left: 6px;
}

.nav-next {
  right: 6px;
}

.plan-left-body {
  flex: 1;
  overflow: auto;
}

/* ---------- 右侧工具栏与日历 ---------- */
.plan-right {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 4px;
  padding: 12px;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.dispatch-btn {
  background: #52c41a;
  border-color: #52c41a;
}

.calendar {
  flex: 1;
  display: flex;
  flex-direction: column;
  border-top: 1px solid #e8e8e8;
  border-left: 1px solid #e8e8e8;
  min-height: 0;
}

.cal-head {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  background: #f0f5ff;
  border-bottom: 1px solid #e8e8e8;
}

.cal-head-cell {
  padding: 9px 0;
  text-align: center;
  font-size: 13px;
  font-weight: 600;
  color: #2f54eb;
  border-right: 1px solid #e8e8e8;
}

.cal-body {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  min-height: 0;
}

.cal-cell {
  position: relative;
  padding: 8px;
  border-right: 1px solid #e8e8e8;
  border-bottom: 1px solid #e8e8e8;
  background: #fff;
}

.cal-cell.out {
  background: #fafafa;
}

.cal-cell.out .day-num {
  color: #bbb;
}

.day-num {
  font-size: 13px;
  color: #1f2937;
}

/* ---------- 排产规则校验弹窗 ---------- */
.check-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
}

.check-label {
  color: #595959;
}

.check-stats {
  display: flex;
  align-items: center;
  gap: 32px;
  padding: 10px 16px;
  margin-bottom: 14px;
  background: #f7f9fc;
  border: 1px solid #eef1f6;
  border-radius: 4px;
  font-size: 14px;
  color: #595959;
}

.check-stats b {
  font-size: 18px;
  color: #1f2937;
  margin: 0 2px;
}

.check-stats .stat-normal b {
  color: #52c41a;
}

.check-stats .stat-abnormal b {
  color: #fa8c16;
}

.check-tabs {
  display: flex;
  align-items: center;
  gap: 24px;
  margin-bottom: 8px;
  border-bottom: 1px solid #f0f0f0;
}

.check-tab {
  padding: 6px 2px;
  font-size: 14px;
  color: #595959;
  cursor: pointer;
  user-select: none;
  border-bottom: 2px solid transparent;
  margin-bottom: -1px;
}

.check-tab:hover {
  color: #1890ff;
}

.check-tab.active {
  color: #1890ff;
  font-weight: 600;
  border-bottom-color: #1890ff;
}

.check-hint {
  margin-top: 8px;
  font-size: 12px;
  color: #999;
}

.check-footer {
  display: flex;
  justify-content: flex-end;
  margin-top: 14px;
}
</style>
