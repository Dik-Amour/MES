<template>
  <div class="node-status-manage">
    <!-- 映射规则表 -->
    <a-card :bordered="false" class="panel-card">
      <div class="table-toolbar">
        <a-button size="small" @click="addStatusRow"><PlusOutlined /> 新增状态</a-button>
        <a-button type="primary" size="small" @click="saveStatusStyles">
          <SaveOutlined /> 保存
        </a-button>
      </div>
      <a-table
        :columns="statusColumns"
        :data-source="statusStyles"
        :pagination="false"
        row-key="key"
        size="middle"
        :scroll="{ x: 780 }"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'label'">
            <a-input
              v-model:value="(record as StatusStyle).label"
              size="small"
              placeholder="显示状态名"
              :disabled="(record as StatusStyle).builtin"
              style="width: 110px"
            />
          </template>
          <template v-else-if="column.key === 'realValue'">
            <a-input
              v-model:value="(record as StatusStyle).realValue"
              size="small"
              placeholder="如 1 / RUN；空=null"
              style="width: 150px"
            />
          </template>
          <template v-else-if="column.key === 'color'">
            <span class="color-cell">
              <input
                type="color"
                class="color-picker"
                :value="(record as StatusStyle).color"
                @input="onColorChange(record as StatusStyle, $event)"
              />
              <span class="color-hex">{{ (record as StatusStyle).color }}</span>
            </span>
          </template>
          <template v-else-if="column.key === 'effect'">
            <a-select v-model:value="(record as StatusStyle).effect" size="small" style="width: 100px">
              <a-select-option value="none">常亮</a-select-option>
              <a-select-option value="blink">闪烁</a-select-option>
              <a-select-option value="breath">呼吸</a-select-option>
            </a-select>
          </template>
          <template v-else-if="column.key === 'preview'">
            <span
              class="state-badge"
              :class="[`effect-${(record as StatusStyle).effect}`]"
              :style="{
                borderColor: (record as StatusStyle).color,
                color: (record as StatusStyle).color,
                background: (record as StatusStyle).color + '18'
              }"
            >{{ (record as StatusStyle).label.slice(0, 1) || '态' }}</span>
          </template>
          <template v-else-if="column.key === 'action'">
            <a-button
              v-if="!(record as StatusStyle).builtin"
              type="link"
              size="small"
              danger
              @click="removeStatusRow(record as StatusStyle)"
            >删除</a-button>
            <span v-else class="text-muted">默认</span>
          </template>
        </template>
      </a-table>
      <div class="status-hint">
        配置「显示名 ← 数采真实值」映射；空真实值表示 null/无数据。初始仅作业/待机/故障三条，其余自行新增；图标固定为节点类型那一张，状态靠颜色与动效区分。
      </div>
    </a-card>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { message, Modal } from 'ant-design-vue'
import { PlusOutlined, SaveOutlined } from '@ant-design/icons-vue'
import { STATUS_STYLES, type StatusStyle } from './mockData'

const statusStyles = ref<StatusStyle[]>(JSON.parse(JSON.stringify(STATUS_STYLES)))

const statusColumns = [
  { title: '显示状态名', key: 'label', width: 130 },
  { title: '真实状态值（数采）', key: 'realValue', width: 170 },
  { title: '颜色', key: 'color', width: 150 },
  { title: '动效', key: 'effect', width: 120 },
  { title: '预览', key: 'preview', width: 90 },
  { title: '操作', key: 'action', width: 90 }
]

const onColorChange = (s: StatusStyle, e: Event) => {
  s.color = (e.target as HTMLInputElement).value
}

const addStatusRow = () => {
  statusStyles.value.push({
    key: `custom_${Date.now()}`,
    label: '',
    realValue: '',
    color: '#722ed1',
    effect: 'none',
    builtin: false
  })
}

const removeStatusRow = (row: StatusStyle) => {
  Modal.confirm({
    title: '确认删除状态',
    content: `确定删除状态「${row.label || row.key}」吗？依赖该映射的节点将回退为默认样式。`,
    okButtonProps: { danger: true },
    onOk() {
      statusStyles.value = statusStyles.value.filter(x => x.key !== row.key)
      message.success('已删除')
    }
  })
}

const saveStatusStyles = () => {
  for (const s of statusStyles.value) {
    if (!s.label.trim()) {
      message.warning('请填写所有状态的显示名')
      return
    }
  }
  STATUS_STYLES.length = 0
  statusStyles.value.forEach(s => STATUS_STYLES.push({ ...s }))
  message.success('状态映射已保存，所有大屏节点即时生效（模拟）')
}
</script>

<style scoped>
.node-status-manage {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.panel-card {
  background: #fff;
  border-radius: 8px;
  border: 1px solid #f0f0f0;
}

.table-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.color-cell {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.color-picker {
  width: 36px;
  height: 26px;
  padding: 0;
  border: 1px solid #d9d9d9;
  border-radius: 4px;
  background: none;
  cursor: pointer;
}

.color-hex {
  font-size: 11px;
  color: #8c8c8c;
  font-family: monospace;
}

.status-hint {
  margin-top: 12px;
  font-size: 12px;
  color: #8c8c8c;
  line-height: 1.6;
}

.text-muted {
  color: #bfbfbf;
  font-size: 12px;
}

.state-badge {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 2px solid;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 700;
}

.effect-blink {
  animation: blink 1s step-start infinite;
}

.effect-breath {
  animation: breath 2s ease-in-out infinite;
}

@keyframes blink {
  50% { opacity: 0.25; }
}

@keyframes breath {
  0%, 100% { box-shadow: 0 0 0 0 transparent; }
  50% { box-shadow: 0 0 12px 2px currentColor; }
}
</style>
