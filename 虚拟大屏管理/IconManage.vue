<template>
  <div class="icon-manage">
    <!-- 搜索栏：条件在左，查询/重置居右 -->
    <a-card :bordered="false" class="filter-card">
      <div class="filter-row">
        <a-form layout="inline" :model="query">
          <a-form-item label="类型名称">
            <a-input
              v-model:value="query.name"
              placeholder="请输入类型名称"
              allow-clear
              style="width: 160px"
              @press-enter="handleSearch"
            />
          </a-form-item>
          <a-form-item label="类型属性">
            <a-select
              v-model:value="query.attr"
              placeholder="全部"
              allow-clear
              style="width: 120px"
            >
              <a-select-option value="device">设备</a-select-option>
              <a-select-option value="station">工位</a-select-option>
            </a-select>
          </a-form-item>
        </a-form>
        <div class="filter-actions">
          <a-button type="primary" @click="handleSearch"><SearchOutlined /> 查询</a-button>
          <a-button @click="handleReset"><ReloadOutlined /> 重置</a-button>
        </div>
      </div>
    </a-card>

    <!-- 节点类型表格：新增在表格左上方 -->
    <a-card :bordered="false" class="panel-card">
      <div class="table-toolbar">
        <a-button type="primary" @click="openTypeModal()"><PlusOutlined /> 新增</a-button>
      </div>
      <a-table
        :columns="typeColumns"
        :data-source="filteredTypes"
        :pagination="false"
        row-key="id"
        size="middle"
        :scroll="{ x: 900 }"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'sort'">
            {{ (record as DeviceTypeItem).sort }}
          </template>
          <template v-else-if="column.key === 'name'">
            <b>{{ (record as DeviceTypeItem).name }}</b>
          </template>
          <template v-else-if="column.key === 'attr'">
            <a-tag :color="typeAttr(record as DeviceTypeItem) === 'station' ? 'blue' : 'green'">
              {{ typeAttrLabel(record as DeviceTypeItem) }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'icon'">
            <div class="icon-cell">
              <div class="type-icon">
                <component
                  v-if="iconOf((record as DeviceTypeItem).code)?.iconName && iconComp(iconOf((record as DeviceTypeItem).code)!.iconName)"
                  :is="iconComp(iconOf((record as DeviceTypeItem).code)!.iconName)"
                />
                <span v-else>{{ (record as DeviceTypeItem).name.slice(0, 1) }}</span>
              </div>
              <span class="icon-name-text">{{ iconOf((record as DeviceTypeItem).code)?.iconName || '—' }}</span>
            </div>
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space :size="4">
              <a-button type="link" size="small" @click="openReference(record as DeviceTypeItem)">
                查看引用
              </a-button>
              <a-button type="link" size="small" @click="openTypeModal(record as DeviceTypeItem)">
                <EditOutlined /> 编辑
              </a-button>
              <a-button type="link" size="small" danger @click="deleteType(record as DeviceTypeItem)">
                <DeleteOutlined /> 删除
              </a-button>
            </a-space>
          </template>
        </template>
      </a-table>
    </a-card>

    <!-- 新增/编辑节点类型（从系统图标库选择） -->
    <a-modal
      v-model:open="typeModalVisible"
      :title="typeModalTitle"
      :width="560"
      ok-text="保存"
      cancel-text="取消"
      @ok="saveType"
    >
      <a-form :label-col="{ span: 5 }" :wrapper-col="{ span: 19 }">
        <a-form-item label="类型名称" required>
          <a-input v-model:value="typeForm.name" placeholder="如：机械手 / 人工工位" />
        </a-form-item>
        <a-form-item label="类型编码" required>
          <a-input v-model:value="typeForm.code" placeholder="如：robot（英文，全局唯一）" :disabled="!!typeForm.id" />
        </a-form-item>
        <a-form-item label="排序">
          <a-input-number v-model:value="typeForm.sort" :min="1" />
        </a-form-item>
        <a-form-item label="节点属性" required>
          <a-select v-model:value="typeForm.attr" style="width: 100%">
            <a-select-option value="device">设备</a-select-option>
            <a-select-option value="station">工位</a-select-option>
          </a-select>
        </a-form-item>
        <a-form-item label="节点图标" required>
          <div class="node-icon-field">
            <div class="icon-pick-input" @click="iconDrawerVisible = true">
              <template v-if="typeForm.iconName">
                <component :is="iconComp(typeForm.iconName)" class="pick-icon" />
                <span class="pick-name">{{ typeForm.iconName }}</span>
              </template>
              <span v-else class="pick-placeholder">点击选择图标</span>
            </div>
            <a-button
              type="primary"
              class="icon-pick-btn"
              @click="iconDrawerVisible = true"
            >
              <AppstoreOutlined />
            </a-button>
            <a-button
              v-if="typeForm.iconName"
              type="text"
              size="small"
              danger
              @click="typeForm.iconName = ''"
            >清除</a-button>
          </div>
        </a-form-item>
      </a-form>
    </a-modal>

    <!-- 系统图标抽屉 -->
    <a-drawer
      v-model:open="iconDrawerVisible"
      title="选择节点图标（系统内置）"
      :width="420"
      placement="right"
    >
      <div class="sys-icon-grid drawer-grid">
        <div
          v-for="item in SYSTEM_ICONS"
          :key="item.name"
          class="sys-icon-item"
          :class="{ active: typeForm.iconName === item.name }"
          :title="item.name"
          @click="pickIcon(item.name)"
        >
          <component :is="iconComp(item.name)" class="drawer-icon" />
          <span class="drawer-icon-label">{{ item.label }}</span>
          <span class="drawer-icon-name">{{ item.name }}</span>
        </div>
      </div>
    </a-drawer>

    <!-- 引用查询 -->
    <a-modal
      v-model:open="referenceVisible"
      :title="`引用查询 · ${referenceTypeName || ''}`"
      :width="780"
      :footer="null"
    >
      <a-alert v-if="!referenceList.length" type="success" show-icon message="没有节点引用该类型图标，可安全删除。" />
      <a-table
        v-else
        :columns="[
          { title: '大屏', dataIndex: 'screenName', width: 130 },
          { title: '节点名称', dataIndex: 'label', width: 150 },
          { title: '(子)工位/设备编码', dataIndex: 'deviceCode', width: 170 },
          { title: '子工位/设备名称', dataIndex: 'deviceName' }
        ]"
        :data-source="referenceList"
        :pagination="false"
        size="small"
        row-key="nodeId"
      />
    </a-modal>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, type Component } from 'vue'
import { message, Modal } from 'ant-design-vue'
import {
  PlusOutlined, EditOutlined, DeleteOutlined,
  AppstoreOutlined, SearchOutlined, ReloadOutlined,
  // 系统内置图标库（demo：与菜单配置同源，按需增减）
  RobotOutlined, ToolOutlined, FireOutlined, ExperimentOutlined,
  BuildOutlined, CarOutlined, ContainerOutlined, GatewayOutlined,
  DashboardOutlined, ApartmentOutlined, ClusterOutlined, ControlOutlined,
  DesktopOutlined, DatabaseOutlined, ApiOutlined, BgColorsOutlined,
  ThunderboltOutlined, CompassOutlined, HeatMapOutlined, NodeIndexOutlined,
  ShoppingCartOutlined, TeamOutlined, UserOutlined, SafetyOutlined
} from '@ant-design/icons-vue'
import {
  DEVICE_TYPES, SCREENS, deviceByCode,
  type DeviceTypeItem, type IconItem
} from './mockData'

// 系统图标库：名称 + 中文标签（抽屉里图标下方展示）
const SYSTEM_ICONS: Array<{ name: string; label: string }> = [
  { name: 'RobotOutlined', label: '机械手' },
  { name: 'ToolOutlined', label: '工具' },
  { name: 'FireOutlined', label: '热处理' },
  { name: 'ExperimentOutlined', label: '实验检测' },
  { name: 'BuildOutlined', label: '造型' },
  { name: 'CarOutlined', label: '输送' },
  { name: 'ContainerOutlined', label: '容器仓储' },
  { name: 'GatewayOutlined', label: '网关' },
  { name: 'DashboardOutlined', label: '仪表盘' },
  { name: 'ApartmentOutlined', label: '产线' },
  { name: 'ClusterOutlined', label: '集群转运' },
  { name: 'ControlOutlined', label: '电柜控制' },
  { name: 'DesktopOutlined', label: '工控终端' },
  { name: 'DatabaseOutlined', label: '数据' },
  { name: 'ApiOutlined', label: '接口' },
  { name: 'BgColorsOutlined', label: '喷涂着色' },
  { name: 'ThunderboltOutlined', label: '抛丸' },
  { name: 'CompassOutlined', label: '导航定位' },
  { name: 'HeatMapOutlined', label: '熔炉' },
  { name: 'NodeIndexOutlined', label: '工艺节点' },
  { name: 'ShoppingCartOutlined', label: '物料' },
  { name: 'TeamOutlined', label: '人工工位' },
  { name: 'UserOutlined', label: '人员' },
  { name: 'SafetyOutlined', label: '安全' }
]

const ICON_COMP_MAP: Record<string, Component> = {
  RobotOutlined, ToolOutlined, FireOutlined, ExperimentOutlined,
  BuildOutlined, CarOutlined, ContainerOutlined, GatewayOutlined,
  DashboardOutlined, ApartmentOutlined, ClusterOutlined, ControlOutlined,
  DesktopOutlined, DatabaseOutlined, ApiOutlined, BgColorsOutlined,
  ThunderboltOutlined, CompassOutlined, HeatMapOutlined, NodeIndexOutlined,
  ShoppingCartOutlined, TeamOutlined, UserOutlined, SafetyOutlined
}

const iconComp = (name?: string): Component | null => (name ? ICON_COMP_MAP[name] || null : null)

// ---------- 图标（与类型 1:1） ----------
const allIcons = ref<IconItem[]>([
  { id: 'ic_01', name: '机械手-默认', deviceType: 'robot', iconName: 'RobotOutlined', dataUrl: '', uploadTime: '2026-03-01 10:00', refs: 0 },
  { id: 'ic_02', name: '热处理炉-默认', deviceType: 'heat_treatment', iconName: 'FireOutlined', dataUrl: '', uploadTime: '2026-03-01 10:05', refs: 0 },
  { id: 'ic_03', name: '磨床-默认', deviceType: 'grinder', iconName: 'ToolOutlined', dataUrl: '', uploadTime: '2026-03-02 09:20', refs: 0 },
  { id: 'ic_04', name: '造型机-默认', deviceType: 'molding', iconName: 'BuildOutlined', dataUrl: '', uploadTime: '2026-03-02 09:30', refs: 0 },
  { id: 'ic_05', name: '制芯机-默认', deviceType: 'core_machine', iconName: 'ExperimentOutlined', dataUrl: '', uploadTime: '2026-03-03 14:00', refs: 0 },
  { id: 'ic_06', name: '抛丸机-默认', deviceType: 'shot_blast', iconName: 'ThunderboltOutlined', dataUrl: '', uploadTime: '2026-03-03 14:10', refs: 0 },
  { id: 'ic_07', name: '喷粉机-默认', deviceType: 'powder_coating', iconName: 'BgColorsOutlined', dataUrl: '', uploadTime: '2026-03-04 11:00', refs: 0 },
  { id: 'ic_08', name: '输送线-默认', deviceType: 'conveyor', iconName: 'CarOutlined', dataUrl: '', uploadTime: '2026-03-04 11:20', refs: 0 },
  { id: 'ic_09', name: 'AGV-默认', deviceType: 'agv', iconName: 'ClusterOutlined', dataUrl: '', uploadTime: '2026-03-05 16:40', refs: 0 },
  { id: 'ic_10', name: '检测台-默认', deviceType: 'inspect', iconName: 'DashboardOutlined', dataUrl: '', uploadTime: '2026-03-05 16:45', refs: 0 },
  { id: 'ic_11', name: '熔炉-默认', deviceType: 'furnace', iconName: 'HeatMapOutlined', dataUrl: '', uploadTime: '2026-03-06 08:30', refs: 0 },
  { id: 'ic_12', name: '电柜-默认', deviceType: 'electric_cabinet', iconName: 'ControlOutlined', dataUrl: '', uploadTime: '2026-03-06 08:35', refs: 0 },
  { id: 'ic_13', name: '人工工位-通用', deviceType: 'manual_station', iconName: 'TeamOutlined', dataUrl: '', uploadTime: '2026-03-07 10:00', refs: 0 }
])

const iconOf = (typeCode: string) => allIcons.value.find(i => i.deviceType === typeCode)
const iconsOf = (typeCode: string) => allIcons.value.filter(i => i.deviceType === typeCode)

// ---------- 节点类型表格 ----------
const types = ref<DeviceTypeItem[]>(JSON.parse(JSON.stringify(DEVICE_TYPES)))
const sortedTypes = computed(() => [...types.value].sort((a, b) => a.sort - b.sort))

// 节点属性：优先存的 attr，缺省按编码推断（人工工位=工位）
const typeAttr = (t: DeviceTypeItem): 'device' | 'station' =>
  t.attr ?? (t.code === 'manual_station' ? 'station' : 'device')

const typeAttrLabel = (t: DeviceTypeItem) => (typeAttr(t) === 'station' ? '工位' : '设备')

// 搜索
const query = reactive({ name: '', attr: undefined as string | undefined })
const applied = reactive({ name: '', attr: undefined as string | undefined })

const handleSearch = () => {
  applied.name = query.name.trim()
  applied.attr = query.attr
}
const handleReset = () => {
  query.name = ''
  query.attr = undefined
  handleSearch()
}

const filteredTypes = computed(() =>
  sortedTypes.value.filter(t => {
    if (applied.name && !t.name.includes(applied.name)) return false
    if (applied.attr && typeAttr(t) !== applied.attr) return false
    return true
  })
)

const typeColumns = [
  { title: '排序', key: 'sort', width: 80 },
  { title: '类型名称', key: 'name', width: 150 },
  { title: '类型编码', dataIndex: 'code', width: 150 },
  { title: '类型属性', key: 'attr', width: 100 },
  { title: '节点图标', key: 'icon', width: 220 },
  { title: '操作', key: 'action', width: 240 }
]

const typeModalVisible = ref(false)
const iconDrawerVisible = ref(false)
const typeModalTitle = ref('新增节点类型')
const typeForm = reactive({ id: '', name: '', code: '', sort: 1, attr: 'device' as 'device' | 'station', iconName: '' })

const pickIcon = (name: string) => {
  typeForm.iconName = name
  iconDrawerVisible.value = false
}

const openTypeModal = (t?: DeviceTypeItem) => {
  typeModalTitle.value = t ? '编辑节点类型' : '新增节点类型'
  if (t) {
    Object.assign(typeForm, {
      id: t.id, name: t.name, code: t.code, sort: t.sort,
      attr: typeAttr(t),
      iconName: iconOf(t.code)?.iconName || ''
    })
  } else {
    Object.assign(typeForm, {
      id: '', name: '', code: '', sort: types.value.length + 1,
      attr: 'device' as const, iconName: ''
    })
  }
  typeModalVisible.value = true
}

const saveType = () => {
  const name = typeForm.name.trim()
  const code = typeForm.code.trim()
  if (!name || !code) {
    message.warning('请填写名称和编码')
    return
  }
  if (!typeForm.id && types.value.some(t => t.code === code)) {
    message.warning('类型编码已存在')
    return
  }
  if (!typeForm.iconName) {
    message.warning('请选择系统图标')
    return
  }

  let typeCode = code
  if (typeForm.id) {
    const t = types.value.find(x => x.id === typeForm.id)!
    t.name = name
    t.sort = typeForm.sort
    t.attr = typeForm.attr
    typeCode = t.code
  } else {
    types.value.push({
      id: 't_' + Date.now(), code, name, sort: typeForm.sort, attr: typeForm.attr
    })
  }

  const existing = iconOf(typeCode)
  if (existing) {
    existing.iconName = typeForm.iconName
    existing.name = `${name}-默认`
    existing.dataUrl = ''
  } else {
    allIcons.value.unshift({
      id: 'ic_' + Date.now(),
      name: `${name}-默认`,
      deviceType: typeCode,
      iconName: typeForm.iconName,
      dataUrl: '',
      uploadTime: nowStr(),
      refs: 0
    })
  }

  message.success(typeForm.id ? '已保存' : '已新增')
  typeModalVisible.value = false
}

const deleteType = (t: DeviceTypeItem) => {
  const used = iconsOf(t.code).length
  Modal.confirm({
    title: '确认删除类型',
    content: used
      ? `类型「${t.name}」下还有 ${used} 个图标，删除类型将一并删除这些图标，确定吗？`
      : `确定删除类型「${t.name}」吗？`,
    okButtonProps: { danger: true },
    onOk() {
      types.value = types.value.filter(x => x.id !== t.id)
      allIcons.value = allIcons.value.filter(i => i.deviceType !== t.code)
      message.success('已删除')
    }
  })
}

// ---------- 引用查询（按类型） ----------
const referenceVisible = ref(false)
const referenceTypeName = ref('')
const referenceList = ref<Array<{
  screenName: string
  label: string
  nodeId: string
  deviceCode?: string
  deviceName?: string
}>>([])

const openReference = (t: DeviceTypeItem) => {
  referenceTypeName.value = `${t.name}（${t.code}）`
  const list: typeof referenceList.value = []
  SCREENS.forEach(s => {
    s.nodes.forEach(n => {
      if (n.deviceType === t.code) {
        const dev = deviceByCode(n.deviceCode)
        list.push({
          screenName: s.screenName,
          label: n.label,
          nodeId: n.nodeId,
          deviceCode: n.deviceCode || '—',
          deviceName: dev?.deviceName || '—'
        })
      }
    })
  })
  referenceList.value = list
  referenceVisible.value = true
}

const nowStr = () => {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}
</script>

<style scoped>
.icon-manage {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.filter-card,
.panel-card {
  background: #fff;
  border-radius: 8px;
  border: 1px solid #f0f0f0;
}

.filter-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.filter-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.table-toolbar {
  margin-bottom: 12px;
}

.icon-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}

.type-icon {
  width: 36px;
  height: 36px;
  border-radius: 6px;
  background: #f5f5f5;
  border: 1px solid #f0f0f0;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 16px;
  font-weight: 700;
  color: #1890ff;
}

.icon-name-text {
  font-size: 12px;
  color: #8c8c8c;
  font-family: monospace;
}

/* 节点图标：输入框样式 + 右侧按钮 */
.node-icon-field {
  display: flex;
  align-items: center;
  gap: 8px;
}

.icon-pick-input {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 32px;
  padding: 0 11px;
  border: 1px solid #d9d9d9;
  border-radius: 6px;
  background: #fff;
  cursor: pointer;
  min-width: 0;
  transition: border-color 0.15s;
}

.icon-pick-input:hover {
  border-color: #4096ff;
}

.pick-icon {
  font-size: 16px;
  color: #1890ff;
  flex-shrink: 0;
}

.pick-name {
  font-size: 13px;
  color: #262626;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.pick-placeholder {
  font-size: 13px;
  color: #bfbfbf;
}

.icon-pick-btn {
  width: 32px;
  min-width: 32px;
  height: 32px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
}

/* 系统图标抽屉 */
.sys-icon-grid.drawer-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
}

.sys-icon-item {
  width: 100%;
  min-height: 96px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 12px 6px 8px;
  border: 1px solid #f0f0f0;
  border-radius: 8px;
  background: #fff;
  cursor: pointer;
  font-size: 20px;
  color: #595959;
  transition: all 0.15s;
}

.sys-icon-item:hover {
  border-color: #91d5ff;
  color: #1890ff;
  background: #f0f9ff;
}

.sys-icon-item.active {
  border-color: #1890ff;
  background: #e6f7ff;
  color: #1890ff;
  box-shadow: 0 0 0 2px rgba(24, 144, 255, 0.2);
}

.drawer-icon {
  font-size: 28px;
}

.drawer-icon-label {
  font-size: 13px;
  color: #262626;
  line-height: 1.3;
  text-align: center;
}

.drawer-icon-name {
  font-size: 11px;
  color: #8c8c8c;
  line-height: 1.3;
  text-align: center;
  word-break: break-all;
}
</style>
