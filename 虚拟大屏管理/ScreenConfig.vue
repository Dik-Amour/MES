<template>
  <div class="screen-config">
    <!-- ==================== 大屏列表 ==================== -->
    <template v-if="!editing">
      <a-card :bordered="false" class="filter-card">
        <a-form layout="inline" :model="searchForm">
          <a-form-item label="大屏名称">
            <a-input v-model:value="searchForm.name" placeholder="请输入大屏名称" allow-clear style="width: 180px" />
          </a-form-item>
          <a-form-item label="状态">
            <a-select v-model:value="searchForm.status" placeholder="请选择状态" allow-clear style="width: 140px">
              <a-select-option value="draft">草稿</a-select-option>
              <a-select-option value="published">已发布</a-select-option>
              <a-select-option value="offline">已下线</a-select-option>
            </a-select>
          </a-form-item>
          <a-form-item>
            <a-space :size="8">
              <a-button type="primary" @click="handleSearch"><SearchOutlined /> 查询</a-button>
              <a-button @click="handleReset"><ReloadOutlined /> 重置</a-button>
            </a-space>
          </a-form-item>
        </a-form>
      </a-card>

      <a-card :bordered="false" class="action-card">
        <a-space :size="8">
          <a-button type="primary" @click="handleAddScreen"><PlusOutlined /> 新增大屏</a-button>
        </a-space>
        <span class="tip-text">操作顺序：图标管理维护图标 → 本页拖节点连线 → 设备绑定绑 MES 设备 → 预览发布</span>
      </a-card>

      <a-card :bordered="false" class="table-card">
        <a-table
          :columns="screenColumns"
          :data-source="filteredScreens"
          :pagination="pagination"
          row-key="screenId"
          size="middle"
        >
          <template #bodyCell="{ column, record }">
            <template v-if="column.key === 'status'">
              <a-tag :color="screenStatusColor(record.status)">{{ screenStatusLabel(record.status) }}</a-tag>
            </template>
            <template v-else-if="column.key === 'count'">
              {{ record.nodes.length }} 节点 / {{ record.lines.length }} 连线
            </template>
            <template v-else-if="column.key === 'action'">
              <a-space :size="4">
                <a-button type="link" size="small" @click="handleEditCanvas(record as ScreenConfig)">
                  <EditOutlined /> 编辑画布
                </a-button>
                <a-button type="link" size="small" @click="handleEditScreen(record as ScreenConfig)">
                  <FormOutlined /> 编辑
                </a-button>
                <a-button type="link" size="small" @click="handleCopyScreen(record as ScreenConfig)">
                  <CopyOutlined /> 复制
                </a-button>
                <a-button
                  v-if="record.status === 'published'"
                  type="link"
                  size="small"
                  danger
                  @click="handleOffline(record as ScreenConfig)"
                >下线</a-button>
                <a-button
                  v-else
                  type="link"
                  size="small"
                  @click="handlePublishList(record as ScreenConfig)"
                >发布</a-button>
                <a-button type="link" size="small" danger @click="handleDeleteScreen(record as ScreenConfig)">
                  <DeleteOutlined /> 删除
                </a-button>
              </a-space>
            </template>
          </template>
        </a-table>
      </a-card>
    </template>

    <!-- ==================== 画布编辑 ==================== -->
    <template v-else>
      <a-card :bordered="false" class="editor-toolbar">
        <div class="toolbar-row">
          <div class="toolbar-left">
            <a-button @click="backToList"><ArrowLeftOutlined /> 返回列表</a-button>
          </div>
          <a-space :size="8" wrap class="toolbar-actions">
            <a-button :type="tool === 'select' ? 'primary' : 'default'" @click="tool = 'select'">
              <SelectOutlined /> 选择
            </a-button>
            <a-button :type="tool === 'add' ? 'primary' : 'default'" @click="tool = 'add'">
              <PlusOutlined /> 添加节点
            </a-button>
            <a-button :type="tool === 'link' ? 'primary' : 'default'" @click="toggleLinkTool">
              <ShareAltOutlined /> 连线
            </a-button>
            <a-divider type="vertical" />
            <a-button @click="undo" :disabled="!history.length"><UndoOutlined /> 撤销</a-button>
            <a-button @click="redo" :disabled="!future.length"><RedoOutlined /> 重做</a-button>
            <a-divider type="vertical" />
            <a-checkbox v-model:checked="showGrid">网格</a-checkbox>
            <a-checkbox v-model:checked="snapToGrid">吸附</a-checkbox>
            <a-divider type="vertical" />
            <a-button @click="zoomOut"><MinusOutlined /></a-button>
            <span class="zoom-label">{{ Math.round(scale * 100) }}%</span>
            <a-button @click="zoomIn"><PlusOutlined /></a-button>
            <a-button @click="zoomFit">适应</a-button>
            <span class="pan-hint">空白处拖动可平移画布</span>
            <a-divider type="vertical" />
            <a-button @click="openPreview"><EyeOutlined /> 预览</a-button>
            <a-button type="primary" @click="handlePublish"><SendOutlined /> 发布</a-button>
            <a-button @click="handleSave"><SaveOutlined /> 保存</a-button>
          </a-space>
        </div>
      </a-card>

      <div class="editor-body">
        <!-- 左侧：节点/连线列表 -->
        <div class="side-panel left-panel">
          <a-tabs size="small" v-model:activeKey="leftTab">
            <a-tab-pane key="nodes" :tab="`节点 (${current!.nodes.length})`">
              <div
                v-for="n in current!.nodes"
                :key="n.nodeId"
                class="layer-item"
                :class="{ active: selectedType === 'node' && selectedId === n.nodeId }"
                @click="selectNode(n.nodeId)"
              >
                <div class="layer-main">
                  <span class="layer-label">{{ n.label }}</span>
                  <span class="layer-id">{{ n.nodeId }}</span>
                </div>
                <a-tag v-if="n.stationCode" color="green" class="bind-tag">已绑</a-tag>
                <a-tag v-else color="red" class="bind-tag">未绑</a-tag>
              </div>
            </a-tab-pane>
            <a-tab-pane key="lines" :tab="`连线 (${current!.lines.length})`">
              <div
                v-for="l in current!.lines"
                :key="l.id"
                class="layer-item"
                :class="{ active: selectedType === 'line' && selectedId === l.id }"
                @click="selectLine(l.id)"
              >
                <div class="layer-main">
                  <span class="layer-label">{{ l.from }} → {{ l.to }}</span>
                  <span class="layer-id">{{ lineTypeLabel(l.type) }}</span>
                </div>
              </div>
            </a-tab-pane>
          </a-tabs>
        </div>

        <!-- 中间：画布（标题居中置于画布上方） -->
        <div class="canvas-col">
          <div class="canvas-title">
            <span class="screen-title-name">{{ current!.screenName }}</span>
            <a-tag v-if="linkSource" color="blue">连线中：请点击目标节点（{{ linkSource }}）</a-tag>
          </div>
          <div
            class="canvas-wrap"
            ref="canvasWrapRef"
            :class="{ panning: isPanning }"
            @click.self="clearSelection"
          >
            <div class="canvas-stage" :style="stageStyle">
            <!-- 设计分辨率世界层：内部一律用设计坐标，整体 transform: scale -->
            <div
              class="canvas-world"
              :style="worldStyle"
              @click="onCanvasClick"
              @mousedown="onCanvasMouseDown"
              @mousemove="onCanvasMouseMove"
              @mouseup="onCanvasMouseUp"
              @mouseleave="onCanvasMouseUp"
            >
              <!-- 底图：有文件=深色底图样式；清除后=浅色空白画布 -->
              <div
                class="canvas-bg"
                :class="{ 'show-grid': showGrid, 'no-bg': !current!.background }"
              >
                <div class="bg-placeholder">
                  <PictureOutlined class="bg-icon" />
                  <span v-if="current!.background">底图：{{ current!.background }}</span>
                  <span v-else>未设置底图，可在右侧大屏属性中选择</span>
                </div>
              </div>

              <!-- 连线层 -->
              <svg class="line-layer" :width="current!.designWidth" :height="current!.designHeight">
                <defs>
                  <marker id="arrow-blue" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto">
                    <path d="M0,0 L8,3 L0,6 Z" fill="#1890ff" />
                  </marker>
                  <marker id="arrow-gray" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto">
                    <path d="M0,0 L8,3 L0,6 Z" fill="#8c8c8c" />
                  </marker>
                  <marker id="arrow-orange" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto">
                    <path d="M0,0 L8,3 L0,6 Z" fill="#fa8c16" />
                  </marker>
                </defs>
                <g v-for="l in current!.lines" :key="l.id">
                  <line
                    :x1="nodeCenter(l.from).x"
                    :y1="nodeCenter(l.from).y"
                    :x2="nodeCenter(l.to).x"
                    :y2="nodeCenter(l.to).y"
                    :stroke="lineTypeColor(l.type)"
                    :stroke-width="selectedType === 'line' && selectedId === l.id ? 4 : 2"
                    :stroke-dasharray="l.type === 'aux_flow' ? '8,6' : l.type === 'agv' ? '4,4' : ''"
                    :marker-end="`url(#arrow-${l.type === 'main_flow' ? 'blue' : l.type === 'aux_flow' ? 'gray' : 'orange'})`"
                    class="line-hit"
                    @click.stop="selectLine(l.id)"
                  />
                </g>
              </svg>

              <!-- 节点层 -->
              <div
                v-for="n in current!.nodes"
                :key="n.nodeId"
                v-show="n.visible"
                class="canvas-node"
                :class="{
                  selected: selectedType === 'node' && selectedId === n.nodeId,
                  linking: tool === 'link' && linkSource === n.nodeId
                }"
                :style="{ left: n.x + 'px', top: n.y + 'px', width: n.w + 'px', height: n.h + 'px' }"
                @click.stop="onNodeClick(n)"
                @mousedown.stop="onNodeMouseDown($event, n)"
              >
                <span class="node-status-dot" :style="{ background: statusColor(n.status) }" />
                <div class="node-icon" :style="{ background: statusColor(n.status) + '22', color: statusColor(n.status) }">
                  {{ typeName(n.deviceType).slice(0, 1) }}
                </div>
                <div class="node-info">
                  <div class="node-label">{{ n.label }}</div>
                  <div class="node-code" :class="{ unbound: !n.stationCode }">
                  {{ n.stationCode || '未绑定工位' }}
                </div>
                </div>
              </div>
            </div>

            <!-- 坐标提示（不随缩放） -->
            <div class="coord-hint" v-if="hoverCoord">x: {{ hoverCoord.x }} · y: {{ hoverCoord.y }}</div>
            </div>
          </div>
        </div>

        <!-- 右侧：属性面板 -->
        <div class="side-panel right-panel">
          <!-- 未选中：大屏属性 -->
          <template v-if="!selectedId">
            <div class="prop-title">大屏属性</div>
            <a-form layout="vertical" size="small" class="prop-form">
              <a-form-item label="大屏名称">
                <a-input v-model:value="current!.screenName" />
              </a-form-item>
              <a-form-item label="大屏编码">
                <a-input v-model:value="current!.code" />
              </a-form-item>
              <a-form-item label="底图文件">
                <div class="node-icon-field">
                  <div class="icon-pick-input" @click="openMapDrawer('canvas')">
                    <span v-if="current!.background" class="pick-name">{{ current!.background }}</span>
                    <span v-else class="pick-placeholder">点击选择地图文件</span>
                  </div>
                  <a-button
                    type="primary"
                    class="icon-pick-btn"
                    @click="openMapDrawer('canvas')"
                  >
                    <PictureOutlined />
                  </a-button>
                  <a-button
                    v-if="current!.background"
                    type="text"
                    size="small"
                    danger
                    @click="current!.background = ''"
                  >清除</a-button>
                </div>
              </a-form-item>
              <a-form-item label="坐标约定">
                <a-alert type="info" show-icon message="原点=底图左上角(0,0)，X右Y下，单位px。" />
              </a-form-item>
            </a-form>
          </template>

          <!-- 节点属性 -->
          <template v-else-if="selectedType === 'node' && selectedNode">
            <div class="prop-title">节点属性</div>
            <a-form layout="vertical" size="small" class="prop-form">
              <a-form-item label="节点类型">
                <a-select v-model:value="selectedNode.deviceType">
                  <a-select-option v-for="t in DEVICE_TYPES" :key="t.code" :value="t.code">{{ t.name }}</a-select-option>
                </a-select>
              </a-form-item>
              <a-form-item label="绑定工位">
                <a-input
                  v-model:value="selectedNode.stationCode"
                  placeholder="输入子工位编号，或点击选择"
                  allow-clear
                >
                  <template #suffix>
                    <a-button type="link" size="small" @click="openBindModal">选择</a-button>
                  </template>
                </a-input>
                <div class="bind-hint" v-if="boundStation">
                  {{ boundStation.lineName }} / {{ boundStation.stationName }} / {{ boundStation.subStationName }}
                  <template v-if="boundStation.isDevice && boundStation.deviceName">
                    · 设备：{{ boundStation.deviceName }}
                  </template>
                  <template v-else>（纯工位）</template>
                </div>
                <div class="bind-hint warn" v-else-if="selectedNode.stationCode">
                  子工位编号在 MES 中不存在
                </div>
              </a-form-item>
              <a-form-item label="显示名称">
                <div class="label-field">
                  <a-input v-model:value="selectedNode.label" />
                  <a-button
                    size="small"
                    :disabled="!boundStation"
                    :title="boundStation ? `复用名称：${stationDisplayName(boundStation)}` : '先绑定工位'"
                    @click="fillLabelFromStation"
                  >
                    复用工位名称
                  </a-button>
                </div>
              </a-form-item>
              <a-form-item label="坐标">
                <a-space>
                  <a-input-number v-model:value="selectedNode.x" :min="0" style="width: 90px" @change="pushHistory" />
                  <a-input-number v-model:value="selectedNode.y" :min="0" style="width: 90px" @change="pushHistory" />
                </a-space>
              </a-form-item>
              <a-form-item label="状态（预览模拟）">
                <a-select v-model:value="selectedNode.status">
                  <a-select-option v-for="s in STATUS_STYLES" :key="s.key" :value="s.key">
                    <span class="status-dot" :style="{ background: s.color }" /> {{ s.label }}
                  </a-select-option>
                </a-select>
              </a-form-item>
              <a-form-item label="显示">
                <a-switch v-model:checked="selectedNode.visible" />
              </a-form-item>
              <a-form-item label="备注">
                <a-textarea v-model:value="selectedNode.remark" :rows="2" />
              </a-form-item>
            </a-form>
            <a-button danger block @click="deleteSelected"><DeleteOutlined /> 删除节点</a-button>
          </template>

          <!-- 连线属性 -->
          <template v-else-if="selectedType === 'line' && selectedLine">
            <div class="prop-title">连线属性</div>
            <a-form layout="vertical" size="small" class="prop-form">
              <a-form-item label="连线 ID">
                <a-input :value="selectedLine.id" disabled />
              </a-form-item>
              <a-form-item label="起点节点">
                <a-input :value="selectedLine.from" disabled />
              </a-form-item>
              <a-form-item label="终点节点">
                <a-input :value="selectedLine.to" disabled />
              </a-form-item>
              <a-form-item label="类型">
                <a-select v-model:value="selectedLine.type">
                  <a-select-option value="main_flow">主物料流</a-select-option>
                  <a-select-option value="aux_flow">辅助流</a-select-option>
                  <a-select-option value="agv">AGV</a-select-option>
                </a-select>
              </a-form-item>
              <a-form-item label="说明">
                <a-alert type="info" show-icon message="主物料流=实线蓝；辅助流=虚线灰；AGV=点线橙。箭头方向=物料流向。" />
              </a-form-item>
            </a-form>
            <a-button danger block @click="deleteSelected"><DeleteOutlined /> 删除连线</a-button>
          </template>
        </div>
      </div>
    </template>

    <!-- ==================== 绑定工位弹窗（单节点） ==================== -->
    <a-modal v-model:open="bindModalVisible" title="绑定工位" :width="1040" ok-text="绑定" cancel-text="取消" @ok="confirmBind">
      <a-form layout="inline" style="margin-bottom: 12px">
        <a-form-item label="产线">
          <a-input v-model:value="bindSearchLine" placeholder="产线名称" allow-clear style="width: 140px" />
        </a-form-item>
        <a-form-item label="工位名称">
          <a-input v-model:value="bindSearchStation" placeholder="工位名称" allow-clear style="width: 140px" />
        </a-form-item>
        <a-form-item label="子工位名称">
          <a-input v-model:value="bindSearchSub" placeholder="子工位名称" allow-clear style="width: 140px" />
        </a-form-item>
        <a-form-item label="是否设备">
          <a-select v-model:value="bindSearchIsDevice" placeholder="全部" allow-clear style="width: 110px">
            <a-select-option :value="true">是</a-select-option>
            <a-select-option :value="false">否</a-select-option>
          </a-select>
        </a-form-item>
      </a-form>
      <a-table
        :columns="stationColumns"
        :data-source="bindStationList"
        :pagination="{ pageSize: 6 }"
        size="small"
        row-key="subStationCode"
        :scroll="{ y: 340 }"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'isDevice'">
            <a-tag :color="(record as MesStation).isDevice ? 'blue' : 'default'">
              {{ (record as MesStation).isDevice ? '是' : '否' }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'device'">
            <span v-if="(record as MesStation).isDevice">
              {{ (record as MesStation).deviceName || '—' }}
            </span>
            <span v-else class="text-muted">—</span>
          </template>
          <template v-else-if="column.key === 'bound'">
            <a-tag v-if="stationOwner(record as MesStation)" color="orange">
              {{ stationOwner(record as MesStation) }}
            </a-tag>
            <span v-else class="text-muted">可用</span>
          </template>
          <template v-else-if="column.key === 'action'">
            <a-radio
              :checked="bindSelectedCode === (record as MesStation).subStationCode"
              @click="bindSelectedCode = (record as MesStation).subStationCode"
            />
          </template>
        </template>
      </a-table>
    </a-modal>

    <!-- ==================== 全屏预览 ==================== -->
    <div v-if="previewVisible" class="preview-fullscreen">
      <div class="preview-fs-header">
        <span class="preview-fs-title">{{ current?.screenName }}</span>
        <a-button size="small" type="text" class="preview-fs-close" @click="previewVisible = false">
          关闭预览
        </a-button>
      </div>
      <div class="preview-viewport">
        <div class="preview-stage" :style="previewStageStyle">
          <div class="preview-bg" />
          <svg class="line-layer" :width="current!.designWidth" :height="current!.designHeight">
            <defs>
              <marker id="fs-arrow-blue" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto">
                <path d="M0,0 L8,3 L0,6 Z" fill="#1890ff" />
              </marker>
            </defs>
            <g v-for="l in current!.lines" :key="l.id">
              <line
                :x1="nodeCenter(l.from).x" :y1="nodeCenter(l.from).y"
                :x2="nodeCenter(l.to).x" :y2="nodeCenter(l.to).y"
                :stroke="lineTypeColor(l.type)" stroke-width="3"
                :stroke-dasharray="l.type === 'aux_flow' ? '8,6' : l.type === 'agv' ? '4,4' : ''"
                marker-end="url(#fs-arrow-blue)"
              />
            </g>
          </svg>
          <div
            v-for="n in current!.nodes.filter(x => x.visible)"
            :key="n.nodeId"
            class="canvas-node preview-node"
            :style="{ left: n.x + 'px', top: n.y + 'px', width: n.w + 'px', height: n.h + 'px', borderColor: statusColor(n.status) }"
            @click="openDevicePopup(n)"
          >
            <span class="node-status-dot" :style="{ background: statusColor(n.status) }" />
            <div class="node-icon" :style="{ background: statusColor(n.status) + '22', color: statusColor(n.status) }">
              {{ typeName(n.deviceType).slice(0, 1) }}
            </div>
            <div class="node-info">
              <div class="node-label">{{ n.label }}</div>
              <div class="node-code">{{ statusLabel(n.status) }}</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ==================== 工位/设备详情弹框（点击节点） ==================== -->
    <a-modal v-model:open="devicePopupVisible" :title="devicePopup?.label || '工位详情'" :width="560" :footer="null">
      <template v-if="devicePopup">
        <a-descriptions :column="2" size="small" bordered>
          <a-descriptions-item label="子工位编号">{{ devicePopup.stationCode || '未绑定' }}</a-descriptions-item>
          <a-descriptions-item label="节点类型">{{ typeName(devicePopup.deviceType) }}</a-descriptions-item>
          <a-descriptions-item label="产线">{{ boundStationOf(devicePopup)?.lineName || '—' }}</a-descriptions-item>
          <a-descriptions-item label="工位名称">{{ boundStationOf(devicePopup)?.stationName || '—' }}</a-descriptions-item>
          <a-descriptions-item label="子工位名称">{{ boundStationOf(devicePopup)?.subStationName || '—' }}</a-descriptions-item>
          <a-descriptions-item label="是否设备">
            <a-tag :color="boundStationOf(devicePopup)?.isDevice ? 'blue' : 'default'">
              {{ boundStationOf(devicePopup)?.isDevice ? '是' : '否' }}
            </a-tag>
          </a-descriptions-item>
          <a-descriptions-item label="设备编码">{{ devicePopup.deviceCode || '—' }}</a-descriptions-item>
          <a-descriptions-item label="设备名称">{{ boundStationOf(devicePopup)?.deviceName || '—' }}</a-descriptions-item>
          <a-descriptions-item label="资产编号">{{ boundStationOf(devicePopup)?.assetCode || '—' }}</a-descriptions-item>
          <a-descriptions-item label="状态">
            <a-tag :style="{ background: statusColor(devicePopup.status), color: '#fff', border: 'none' }">
              {{ statusLabel(devicePopup.status) }}
            </a-tag>
          </a-descriptions-item>
          <a-descriptions-item label="当前产量" :span="2">{{ devicePopup.stationCode ? 120 + (devicePopup.nodeId.charCodeAt(9) || 0) % 80 : '—' }}</a-descriptions-item>
          <a-descriptions-item label="操作人">王强</a-descriptions-item>
          <a-descriptions-item label="运行时长">{{ devicePopup.stationCode ? '6h 32min' : '—' }}</a-descriptions-item>
        </a-descriptions>
        <a-divider orientation="left">实时参数（模拟）</a-divider>
        <a-row :gutter="12">
          <a-col :span="8" v-for="p in mockParams" :key="p.name">
            <a-statistic :title="p.name" :value="p.value" :suffix="p.unit" :value-style="{ fontSize: 18 }" />
          </a-col>
        </a-row>
      </template>
    </a-modal>

    <!-- ==================== 发布校验弹窗 ==================== -->
    <a-modal v-model:open="publishVisible" title="发布校验" :width="720" :footer="null">
      <a-alert
        :type="publishIssues.length ? 'warning' : 'success'"
        show-icon
        :message="publishIssues.length ? `发现 ${publishIssues.length} 个问题，修复后方可发布` : '校验通过，可以发布'"
        style="margin-bottom: 12px"
      />
      <a-table
        v-if="publishIssues.length"
        :columns="[
          { title: '级别', key: 'level', dataIndex: 'level', width: 80 },
          { title: '问题', key: 'msg', dataIndex: 'msg' },
          { title: '定位', key: 'loc', width: 90 }
        ]"
        :data-source="publishIssues"
        :pagination="false"
        size="small"
        row-key="id"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'level'">
            <a-tag :color="(record as any).level === 'error' ? 'red' : 'orange'">
              {{ (record as any).level === 'error' ? '阻断' : '警告' }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'loc'">
            <a-button type="link" size="small" @click="locateIssue(record as any)">定位</a-button>
          </template>
        </template>
      </a-table>
      <div class="publish-footer">
        <a-button @click="publishVisible = false">关闭</a-button>
        <a-button type="primary" :disabled="publishIssues.some(i => i.level === 'error')" @click="doPublish">
          确认发布
        </a-button>
      </div>
    </a-modal>

    <!-- ==================== 新增大屏 ==================== -->
    <a-modal v-model:open="screenModalVisible" :title="screenModalTitle" :width="560" ok-text="保存" cancel-text="取消" @ok="saveScreenModal">
      <a-form :model="screenForm" :label-col="{ span: 5 }" :wrapper-col="{ span: 19 }">
        <a-form-item label="大屏名称" required>
          <a-input v-model:value="screenForm.screenName" placeholder="如：造型三线" />
        </a-form-item>
        <a-form-item label="大屏编码" required>
          <a-input v-model:value="screenForm.code" placeholder="如：SCREEN-LINE3" />
        </a-form-item>
        <a-form-item label="选择地图文件">
          <div class="node-icon-field">
            <div class="icon-pick-input" @click="openMapDrawer('form')">
              <span v-if="screenForm.background" class="pick-name">{{ screenForm.background }}</span>
              <span v-else class="pick-placeholder">点击选择地图文件</span>
            </div>
            <a-button
              type="primary"
              class="icon-pick-btn"
              @click="openMapDrawer('form')"
            >
              <PictureOutlined />
            </a-button>
            <a-button
              v-if="screenForm.background"
              type="text"
              size="small"
              danger
              @click="screenForm.background = ''"
            >清除</a-button>
          </div>
        </a-form-item>
      </a-form>
    </a-modal>

    <!-- 地图文件抽屉 -->
    <a-drawer
      v-model:open="mapDrawerVisible"
      title="选择地图文件（系统内置）"
      :width="420"
      placement="right"
    >
      <div class="map-list">
        <div
          v-for="m in MAP_FILES"
          :key="m.name"
          class="map-item"
          :class="{ active: mapSelectedName === m.name }"
          @click="pickMapFile(m.name)"
        >
          <div class="map-thumb">
            <PictureOutlined />
          </div>
          <div class="map-info">
            <div class="map-name">{{ m.label }}</div>
            <div class="map-file">{{ m.name }}</div>
          </div>
        </div>
      </div>
    </a-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, onMounted, onBeforeUnmount } from 'vue'
import { message, Modal } from 'ant-design-vue'
import {
  SearchOutlined, ReloadOutlined, PlusOutlined, EditOutlined, FormOutlined, CopyOutlined,
  DeleteOutlined, ArrowLeftOutlined, SelectOutlined,
  ShareAltOutlined, UndoOutlined, RedoOutlined, MinusOutlined, EyeOutlined,
  SendOutlined, SaveOutlined, PictureOutlined
} from '@ant-design/icons-vue'
import {
  SCREENS, DEVICE_TYPES, MES_DEVICES, MES_STATIONS, STATUS_STYLES,
  statusColor, statusLabel, lineTypeLabel, lineTypeColor,
  screenStatusLabel, screenStatusColor, typeName, deviceByCode,
  stationByCode, stationByDeviceCode,
  type ScreenConfig, type ScreenNode, type ScreenLine, type MesDevice, type MesStation, type NodeStatus
} from './mockData'

// ---------- 列表 ----------
const screens = ref<ScreenConfig[]>(JSON.parse(JSON.stringify(SCREENS)))
const searchForm = reactive({ name: '', status: undefined as string | undefined })
const appliedSearch = reactive({ name: '', status: undefined as string | undefined })
const pagination = reactive({ pageSize: 10, current: 1 })

const screenColumns = [
  { title: '大屏名称', dataIndex: 'screenName', width: 160 },
  { title: '编码', dataIndex: 'code', width: 160 },
  { title: '状态', key: 'status', width: 100 },
  { title: '规模', key: 'count', width: 150 },
  { title: '更新时间', dataIndex: 'updatedAt', width: 160 },
  { title: '操作', key: 'action', width: 360 }
]

const filteredScreens = computed(() =>
  screens.value.filter(s =>
    (!appliedSearch.name || s.screenName.includes(appliedSearch.name)) &&
    (!appliedSearch.status || s.status === appliedSearch.status)
  )
)

const handleSearch = () => {
  appliedSearch.name = searchForm.name.trim()
  appliedSearch.status = searchForm.status
}
const handleReset = () => {
  searchForm.name = ''
  searchForm.status = undefined
  handleSearch()
}

// ---------- 大屏 CRUD ----------
// 系统内置地图/底图文件（demo）
const MAP_FILES = [
  { name: 'line_3_bg.svg', label: '造型三线底图' },
  { name: 'clean_1_bg.svg', label: '清理一线底图' },
  { name: 'core_1_bg.svg', label: '制芯一线底图' },
  { name: 'plant_overview.svg', label: '厂区总览底图' },
  { name: 'molding_area.svg', label: '造型区域底图' },
  { name: 'heat_area.svg', label: '热处理区域底图' }
]

const mapDrawerVisible = ref(false)
/** form=新增/编辑弹窗；canvas=画布大屏属性 */
const mapTarget = ref<'form' | 'canvas'>('form')

const mapSelectedName = computed(() =>
  mapTarget.value === 'canvas' ? current.value?.background || '' : screenForm.background
)

const openMapDrawer = (target: 'form' | 'canvas') => {
  mapTarget.value = target
  mapDrawerVisible.value = true
}

const pickMapFile = (name: string) => {
  if (mapTarget.value === 'canvas' && current.value) {
    current.value.background = name
  } else {
    screenForm.background = name
  }
  mapDrawerVisible.value = false
}

const screenModalVisible = ref(false)
const screenModalTitle = ref('新增大屏')
const editingScreenId = ref('')
const screenForm = reactive({ screenName: '', code: '', designWidth: 3840, designHeight: 2160, background: '' })

const handleAddScreen = () => {
  screenModalTitle.value = '新增大屏'
  editingScreenId.value = ''
  Object.assign(screenForm, { screenName: '', code: '', designWidth: 3840, designHeight: 2160, background: '' })
  screenModalVisible.value = true
}

const saveScreenModal = () => {
  if (!screenForm.screenName.trim() || !screenForm.code.trim()) {
    message.warning('请填写大屏名称和编码')
    return
  }
  if (editingScreenId.value) {
    const s = screens.value.find(x => x.screenId === editingScreenId.value)!
    Object.assign(s, {
      screenName: screenForm.screenName, code: screenForm.code,
      designWidth: screenForm.designWidth, designHeight: screenForm.designHeight,
      background: screenForm.background, updatedAt: nowStr()
    })
    message.success('已保存')
  } else {
    const id = 'screen_' + Date.now()
    screens.value.unshift({
      screenId: id, screenName: screenForm.screenName, code: screenForm.code,
      designWidth: screenForm.designWidth, designHeight: screenForm.designHeight,
      background: screenForm.background, status: 'draft', version: 0,
      updatedAt: nowStr(), nodes: [], lines: []
    })
    message.success('已新增，可进入编辑')
  }
  screenModalVisible.value = false
}

const handleEditScreen = (r: ScreenConfig) => {
  screenModalTitle.value = '编辑大屏信息'
  editingScreenId.value = r.screenId
  Object.assign(screenForm, {
    screenName: r.screenName, code: r.code,
    designWidth: r.designWidth, designHeight: r.designHeight, background: r.background
  })
  screenModalVisible.value = true
}

const handleCopyScreen = (r: ScreenConfig) => {
  const copy: ScreenConfig = JSON.parse(JSON.stringify(r))
  copy.screenId = r.screenId + '_copy_' + Date.now()
  copy.screenName = r.screenName + '（副本）'
  copy.code = r.code + '-COPY'
  copy.status = 'draft'
  copy.version = 0
  copy.updatedAt = nowStr()
  screens.value.unshift(copy)
  message.success('已复制为草稿')
}

const handleOffline = (r: ScreenConfig) => {
  Modal.confirm({
    title: '确认下线',
    content: `确定下线大屏「${r.screenName}」吗？下线后不再对外展示，可发布恢复。`,
    okButtonProps: { danger: true },
    okText: '下线',
    onOk() {
      r.status = 'offline'
      r.updatedAt = nowStr()
      message.success('已下线')
    }
  })
}

const handlePublishList = (r: ScreenConfig) => {
  Modal.confirm({
    title: '确认发布',
    content: `确定发布大屏「${r.screenName}」吗？发布后对外展示。`,
    okText: '发布',
    onOk() {
      r.status = 'published'
      r.updatedAt = nowStr()
      message.success('发布成功')
    }
  })
}

const handleDeleteScreen = (r: ScreenConfig) => {
  if (r.status === 'published') {
    message.warning('已发布的大屏不允许删除，请先下线后再删除')
    return
  }
  Modal.confirm({
    title: '确认删除',
    content: `确定删除大屏「${r.screenName}」吗？节点与连线配置将一并删除。`,
    okButtonProps: { danger: true },
    onOk() {
      screens.value = screens.value.filter(s => s.screenId !== r.screenId)
      message.success('删除成功')
    }
  })
}

const nowStr = () => {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

// ---------- 编辑器 ----------
const editing = ref(false)
const current = ref<ScreenConfig | null>(null)
const tool = ref<'select' | 'add' | 'link'>('select')
const showGrid = ref(true)
const snapToGrid = ref(true)
const scale = ref(0.55)
const selectedType = ref<'node' | 'line' | null>(null)
const selectedId = ref('')
const leftTab = ref<'nodes' | 'lines'>('nodes')
const linkSource = ref('')
const hoverCoord = ref<{ x: number; y: number } | null>(null)
const canvasWrapRef = ref<HTMLElement | null>(null)

// 历史
const history = ref<string[]>([])
const future = ref<string[]>([])

const snapshot = () => current.value ? JSON.stringify({ nodes: current.value.nodes, lines: current.value.lines }) : ''
const pushHistory = () => {
  if (!current.value) return
  history.value.push(snapshot())
  if (history.value.length > 50) history.value.shift()
  future.value = []
}
const undo = () => {
  if (!current.value || !history.value.length) return
  future.value.push(snapshot())
  const prev = history.value.pop()!
  const data = JSON.parse(prev)
  current.value.nodes = data.nodes
  current.value.lines = data.lines
  clearSelection()
}
const redo = () => {
  if (!current.value || !future.value.length) return
  history.value.push(snapshot())
  const next = future.value.pop()!
  const data = JSON.parse(next)
  current.value.nodes = data.nodes
  current.value.lines = data.lines
  clearSelection()
}

const stageStyle = computed(() => {
  if (!current.value) return {}
  return {
    width: current.value.designWidth * scale.value + 'px',
    height: current.value.designHeight * scale.value + 'px'
  }
})

// 世界层：按设计分辨率铺开，再整体缩放（节点/连线一律用设计坐标）
const worldStyle = computed(() => {
  if (!current.value) return {}
  return {
    width: current.value.designWidth + 'px',
    height: current.value.designHeight + 'px',
    transform: `scale(${scale.value})`,
    transformOrigin: '0 0'
  }
})

const zoomIn = () => { scale.value = Math.min(1.5, scale.value + 0.1) }
const zoomOut = () => { scale.value = Math.max(0.2, scale.value - 0.1) }
const zoomFit = () => {
  if (!current.value || !canvasWrapRef.value) return
  const rect = canvasWrapRef.value.getBoundingClientRect()
  const s = Math.min(rect.width / current.value.designWidth, rect.height / current.value.designHeight) * 0.95
  scale.value = Math.max(0.2, Math.min(1.5, s))
}

const handleEditCanvas = (r: ScreenConfig) => {
  current.value = r
  editing.value = true
  history.value = []
  future.value = []
  clearSelection()
  tool.value = 'select'
  setTimeout(zoomFit, 50)
}
// 列表「编辑」同时支持直接进画布：双击行也可
const backToList = () => {
  editing.value = false
  current.value = null
}

const clearSelection = () => {
  selectedType.value = null
  selectedId.value = ''
  linkSource.value = ''
}

const selectedNode = computed(() =>
  selectedType.value === 'node' && current.value
    ? current.value.nodes.find(n => n.nodeId === selectedId.value) || null
    : null
)
const selectedLine = computed(() =>
  selectedType.value === 'line' && current.value
    ? current.value.lines.find(l => l.id === selectedId.value) || null
    : null
)

const selectNode = (id: string) => {
  selectedType.value = 'node'
  selectedId.value = id
  leftTab.value = 'nodes'
}
const selectLine = (id: string) => {
  selectedType.value = 'line'
  selectedId.value = id
  leftTab.value = 'lines'
}

const nodeById = (id: string) => current.value?.nodes.find(n => n.nodeId === id)
const nodeCenter = (id: string) => {
  const n = nodeById(id)
  return n ? { x: n.x + n.w / 2, y: n.y + n.h / 2 } : { x: 0, y: 0 }
}

// 点击画布
const onCanvasClick = (e: MouseEvent) => {
  if (!current.value) return
  // 刚拖动过画布：不当作点击（不清空选择、不添加节点）
  if (panMoved) {
    panMoved = false
    return
  }
  if (tool.value === 'add') {
    const pos = eventToDesign(e)
    pushHistory()
    const seq = String(current.value.nodes.length + 1).padStart(3, '0')
    const node: ScreenNode = {
      nodeId: 'node_' + seq + '_' + Date.now().toString().slice(-4),
      deviceType: 'other',
      x: snap(pos.x - 70), y: snap(pos.y - 38),
      w: 140, h: 76,
      label: '新节点',
      visible: true,
      status: 'idle'
    }
    current.value.nodes.push(node)
    selectNode(node.nodeId)
    tool.value = 'select'
    message.success('已添加节点，请在右侧绑定设备')
    return
  }
  if (tool.value === 'link') return // 连线模式下点空白不取消，便于连续观察
  clearSelection()
}

const toggleLinkTool = () => {
  tool.value = tool.value === 'link' ? 'select' : 'link'
  linkSource.value = ''
  if (tool.value === 'link') message.info('连线模式：先点起点节点，再点终点节点')
}

const onNodeClick = (n: ScreenNode) => {
  if (tool.value === 'link') {
    if (!linkSource.value) {
      linkSource.value = n.nodeId
      message.info(`起点 ${n.nodeId}，请点击终点`)
      return
    }
    if (linkSource.value === n.nodeId) {
      linkSource.value = ''
      return
    }
    if (!current.value) return
    const exists = current.value.lines.some(
      l => (l.from === linkSource.value && l.to === n.nodeId) || (l.to === linkSource.value && l.from === n.nodeId)
    )
    if (exists) {
      message.warning('这两个节点之间已有连线')
      return
    }
    pushHistory()
    const line: ScreenLine = {
      id: 'ln_' + Date.now().toString().slice(-6),
      from: linkSource.value,
      to: n.nodeId,
      type: 'main_flow'
    }
    current.value.lines.push(line)
    message.success('连线成功')
    linkSource.value = ''
    selectLine(line.id)
    return
  }
  selectNode(n.nodeId)
}

// 拖拽
let dragging: { node: ScreenNode; offsetX: number; offsetY: number } | null = null
let historyPushed = false

// 画布平移（墨刀式：空白处按住拖动）
const isPanning = ref(false)
let panMoved = false
let panOrigin = { x: 0, y: 0, sl: 0, st: 0 }
const PAN_THRESHOLD = 4

const onCanvasMouseDown = (e: MouseEvent) => {
  if (e.button !== 0) return
  const wrap = canvasWrapRef.value
  if (!wrap) return
  // 节点 mousedown 已 stop，这里只处理空白区
  isPanning.value = true
  panMoved = false
  panOrigin = { x: e.clientX, y: e.clientY, sl: wrap.scrollLeft, st: wrap.scrollTop }
  window.addEventListener('mousemove', panMove)
  window.addEventListener('mouseup', panEndOnce)
}

const panMove = (e: MouseEvent) => {
  if (!isPanning.value || !canvasWrapRef.value) return
  const dx = e.clientX - panOrigin.x
  const dy = e.clientY - panOrigin.y
  if (!panMoved && Math.hypot(dx, dy) < PAN_THRESHOLD) return
  panMoved = true
  canvasWrapRef.value.scrollLeft = panOrigin.sl - dx
  canvasWrapRef.value.scrollTop = panOrigin.st - dy
}

const panEndOnce = () => {
  panEnd()
  window.removeEventListener('mousemove', panMove)
  window.removeEventListener('mouseup', panEndOnce)
}

const panEnd = () => {
  if (!isPanning.value) return
  isPanning.value = false
  // panMoved 保留到 click，用于区分「拖动平移」和「单击」
}

const eventToDesign = (e: MouseEvent) => {
  // currentTarget 是 canvas-world（已 scale），getBoundingClientRect 返回视觉矩形
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
  return {
    x: Math.round((e.clientX - rect.left) / scale.value),
    y: Math.round((e.clientY - rect.top) / scale.value)
  }
}

const snap = (v: number) => (snapToGrid.value ? Math.round(v / 10) * 10 : Math.round(v))

const onNodeMouseDown = (e: MouseEvent, n: ScreenNode) => {
  if (tool.value !== 'select' || e.button !== 0) return
  const rect = (e.currentTarget as HTMLElement).parentElement!.getBoundingClientRect()
  dragging = {
    node: n,
    offsetX: (e.clientX - rect.left) / scale.value - n.x,
    offsetY: (e.clientY - rect.top) / scale.value - n.y
  }
  historyPushed = false
  selectNode(n.nodeId)
}

const onCanvasMouseMove = (e: MouseEvent) => {
  // 平移优先
  if (isPanning.value && !dragging) {
    panMove(e)
    return
  }
  const pos = eventToDesign(e)
  hoverCoord.value = { x: snap(pos.x), y: snap(pos.y) }
  if (!dragging || !current.value) return
  if (!historyPushed) {
    pushHistory()
    historyPushed = true
  }
  const n = dragging.node
  const maxX = current.value.designWidth - n.w
  const maxY = current.value.designHeight - n.h
  n.x = Math.max(0, Math.min(maxX, snap(pos.x - dragging.offsetX)))
  n.y = Math.max(0, Math.min(maxY, snap(pos.y - dragging.offsetY)))
}

const onCanvasMouseUp = () => {
  dragging = null
  historyPushed = false
  // 若正在画布平移，交给 window 的 mouseup 收尾（避免 mouseleave 提前打断）
  if (isPanning.value) {
    panEndOnce()
  }
}

const deleteSelected = () => {
  if (!current.value || !selectedId.value) return
  pushHistory()
  if (selectedType.value === 'node') {
    const id = selectedId.value
    current.value.nodes = current.value.nodes.filter(n => n.nodeId !== id)
    current.value.lines = current.value.lines.filter(l => l.from !== id && l.to !== id)
    message.success('节点及其连线已删除')
  } else {
    current.value.lines = current.value.lines.filter(l => l.id !== selectedId.value)
    message.success('连线已删除')
  }
  clearSelection()
}

// 键盘删除
const onKeydown = (e: KeyboardEvent) => {
  if (!editing.value) return
  if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId.value) {
    const tag = (e.target as HTMLElement)?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement)?.isContentEditable) return
    e.preventDefault()
    deleteSelected()
  }
}

// ---------- 绑定工位（属性面板入口） ----------
const bindModalVisible = ref(false)
const bindSearchLine = ref('')
const bindSearchStation = ref('')
const bindSearchSub = ref('')
const bindSearchIsDevice = ref<boolean | undefined>(undefined)
const bindSelectedCode = ref('')

const stationColumns = [
  { title: '选择', key: 'action', width: 56 },
  { title: '产线名称', dataIndex: 'lineName', width: 110 },
  { title: '工位名称', dataIndex: 'stationName', width: 110 },
  { title: '子工位名称', dataIndex: 'subStationName', width: 130 },
  { title: '子工位编号', dataIndex: 'subStationCode', width: 120 },
  { title: '是否设备', key: 'isDevice', width: 80 },
  { title: '设备名称', key: 'device', width: 120 },
  { title: '设备编码', dataIndex: 'deviceCode', width: 130 },
  { title: '设备资产编号', dataIndex: 'assetCode', width: 130 },
  { title: '占用', key: 'bound', width: 110 }
]

const bindStationList = computed(() => {
  const lineKw = bindSearchLine.value.trim().toLowerCase()
  const stKw = bindSearchStation.value.trim().toLowerCase()
  const subKw = bindSearchSub.value.trim().toLowerCase()
  return MES_STATIONS.filter(s => {
    if (lineKw && !s.lineName.toLowerCase().includes(lineKw)) return false
    if (stKw && !s.stationName.toLowerCase().includes(stKw)) return false
    if (subKw && !s.subStationName.toLowerCase().includes(subKw)) return false
    if (bindSearchIsDevice.value !== undefined && bindSearchIsDevice.value !== null && s.isDevice !== bindSearchIsDevice.value) return false
    return true
  })
})

const stationOwner = (s: MesStation) => {
  if (!current.value) return ''
  const owner = current.value.nodes.find(
    n => n.stationCode === s.subStationCode && n.nodeId !== selectedId.value
  )
  return owner ? owner.label : ''
}

const openBindModal = () => {
  if (!selectedNode.value) return
  bindSearchLine.value = ''
  bindSearchStation.value = ''
  bindSearchSub.value = ''
  bindSearchIsDevice.value = undefined
  bindSelectedCode.value = selectedNode.value.stationCode || ''
  bindModalVisible.value = true
}

const confirmBind = () => {
  if (!bindSelectedCode.value || !selectedNode.value) {
    message.warning('请选择工位')
    return
  }
  const st = stationByCode(bindSelectedCode.value)
  if (!st) {
    message.warning('子工位编号不存在')
    return
  }
  const owner = stationOwner(st)
  if (owner) {
    message.warning(`该工位已被「${owner}」绑定，请先解绑或换绑`)
    return
  }
  pushHistory()
  selectedNode.value.stationCode = st.subStationCode
  // 工位带设备时同步设备编码，供详情/取数使用
  selectedNode.value.deviceCode = st.isDevice ? st.deviceCode : undefined
  selectedNode.value.label = stationDisplayName(st)
  bindModalVisible.value = false
  message.success(`已绑定工位 ${st.subStationCode}`)
}

const boundStation = computed(() => stationByCode(selectedNode.value?.stationCode))
const boundDevice = computed(() => deviceByCode(selectedNode.value?.deviceCode))
const boundDeviceOf = (n: ScreenNode) => deviceByCode(n.deviceCode)
const boundStationOf = (n: ScreenNode) => stationByCode(n.stationCode) || stationByDeviceCode(n.deviceCode)

const stationDisplayName = (s: MesStation) =>
  s.isDevice && s.deviceName ? s.deviceName : s.subStationName

const fillLabelFromStation = () => {
  if (!boundStation.value || !selectedNode.value) return
  selectedNode.value.label = stationDisplayName(boundStation.value)
  message.success('已复用工位名称')
}

// ---------- 预览 ----------
const previewVisible = ref(false)
const previewScale = ref(1)

const previewStageStyle = computed(() => {
  if (!current.value) return {}
  return {
    width: current.value.designWidth + 'px',
    height: current.value.designHeight + 'px',
    position: 'absolute' as const,
    left: '50%' as const,
    top: '50%' as const,
    transform: `translate(-50%, -50%) scale(${previewScale.value})`,
    transformOrigin: 'center center'
  }
})

const openPreview = () => {
  if (!current.value?.nodes.length) {
    message.warning('当前大屏没有节点')
    return
  }
  // 按浏览器视口等比铺满（仅留顶部窄条标题栏）
  const pad = 24
  const headerH = 44
  const vw = window.innerWidth - pad
  const vh = window.innerHeight - headerH - pad
  previewScale.value = Math.min(
    vw / current.value.designWidth,
    vh / current.value.designHeight
  )
  previewVisible.value = true
}

const devicePopupVisible = ref(false)
const devicePopup = ref<ScreenNode | null>(null)
const mockParams = [
  { name: '温度', value: 856, unit: '℃' },
  { name: '电流', value: 128, unit: 'A' },
  { name: '节拍', value: 42, unit: 's' }
]

const openDevicePopup = (n: ScreenNode) => {
  devicePopup.value = n
  devicePopupVisible.value = true
}

// ---------- 发布 ----------
const publishVisible = ref(false)
const publishIssues = ref<Array<{ id: string; level: 'error' | 'warn'; msg: string; locateType?: 'node' | 'line'; locateId?: string }>>([])

const runValidation = () => {
  const issues: typeof publishIssues.value = []
  if (!current.value) return issues
  const { nodes, lines, designWidth, designHeight } = current.value

  const stationCount = new Map<string, string[]>()
  nodes.forEach(n => {
    if (!n.stationCode) {
      issues.push({ id: 'u_' + n.nodeId, level: 'error', msg: `节点 ${n.label}（${n.nodeId}）未绑定工位`, locateType: 'node', locateId: n.nodeId })
    } else {
      const arr = stationCount.get(n.stationCode) || []
      arr.push(n.nodeId)
      stationCount.set(n.stationCode, arr)
      if (!stationByCode(n.stationCode)) {
        issues.push({ id: 'e_' + n.nodeId, level: 'error', msg: `节点 ${n.label} 的子工位编号 ${n.stationCode} 在 MES 中不存在`, locateType: 'node', locateId: n.nodeId })
      }
    }
    if (n.x < 0 || n.y < 0 || n.x + n.w > designWidth || n.y + n.h > designHeight) {
      issues.push({ id: 'b_' + n.nodeId, level: 'warn', msg: `节点 ${n.label} 坐标超出设计分辨率（${designWidth}×${designHeight}）`, locateType: 'node', locateId: n.nodeId })
    }
    if (n.stationCode && !n.label) {
      issues.push({ id: 'l_' + n.nodeId, level: 'warn', msg: `节点 ${n.nodeId} 未填写显示名称`, locateType: 'node', locateId: n.nodeId })
    }
  })

  stationCount.forEach((ids, code) => {
    if (ids.length > 1) {
      ids.forEach(id => {
        const n = nodes.find(x => x.nodeId === id)!
        issues.push({ id: 'd_' + id, level: 'error', msg: `工位 ${code} 被重复绑定：${ids.join('、')}（节点 ${n.label}）`, locateType: 'node', locateId: id })
      })
    }
  })

  lines.forEach(l => {
    if (!nodeById(l.from) || !nodeById(l.to)) {
      issues.push({ id: 'ln_' + l.id, level: 'error', msg: `连线 ${l.id} 的起止节点不存在`, locateType: 'line', locateId: l.id })
    }
  })

  if (!nodes.length) {
    issues.push({ id: 'empty', level: 'error', msg: '大屏没有任何节点' })
  }
  return issues
}

const handlePublish = () => {
  publishIssues.value = runValidation()
  publishVisible.value = true
}

const locateIssue = (issue: { locateType?: string; locateId?: string }) => {
  if (!issue.locateType || !issue.locateId) return
  publishVisible.value = false
  if (issue.locateType === 'node') selectNode(issue.locateId)
  else selectLine(issue.locateId)
}

const doPublish = () => {
  if (!current.value) return
  current.value.status = 'published'
  current.value.updatedAt = nowStr()
  publishVisible.value = false
  message.success('发布成功')
}

const handleSave = () => {
  if (!current.value) return
  current.value.updatedAt = nowStr()
  message.success('配置已保存（草稿）')
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('mousemove', panMove)
  window.removeEventListener('mouseup', panEndOnce)
})
</script>

<style scoped>
.screen-config {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tip-text {
  margin-left: 16px;
  color: #8c8c8c;
  font-size: 12px;
}

.action-card,
.filter-card,
.table-card {
  background: #fff;
  border-radius: 8px;
  border: 1px solid #f0f0f0;
}

/* 选择地图文件：与节点图标选择同一样式 */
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

.map-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.map-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid #f0f0f0;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s;
}

.map-item:hover {
  border-color: #91d5ff;
  background: #f0f9ff;
}

.map-item.active {
  border-color: #1890ff;
  background: #e6f7ff;
  box-shadow: 0 0 0 2px rgba(24, 144, 255, 0.15);
}

.map-thumb {
  width: 48px;
  height: 36px;
  border-radius: 4px;
  background: linear-gradient(135deg, #10233d 0%, #1a3a5c 100%);
  color: rgba(255, 255, 255, 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  flex-shrink: 0;
}

.map-info {
  min-width: 0;
}

.map-name {
  font-size: 13px;
  color: #262626;
}

.map-file {
  font-size: 11px;
  color: #8c8c8c;
  font-family: monospace;
}

/* ---------- 编辑器 ---------- */
.editor-toolbar {
  background: #fff;
  border-radius: 8px;
  border: 1px solid #f0f0f0;
  padding: 10px 16px;
}

.toolbar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex-shrink: 0;
}

.toolbar-actions {
  flex-wrap: wrap;
  justify-content: flex-end;
}

/* 画布列：标题居中 + 画布占满剩余高度 */
.canvas-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.canvas-title {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 6px 0 10px;
  flex-shrink: 0;
}

.screen-title-name {
  font-size: 16px;
  font-weight: 600;
  color: #1f2937;
  white-space: nowrap;
}

.screen-title-code {
  margin-right: 0;
  font-family: monospace;
}

.zoom-label {
  display: inline-block;
  width: 48px;
  text-align: center;
  color: #595959;
}

.pan-hint {
  font-size: 12px;
  color: #8c8c8c;
  white-space: nowrap;
}

.editor-body {
  display: flex;
  gap: 12px;
  height: calc(100vh - 260px);
  min-height: 520px;
}

.side-panel {
  background: #fff;
  border: 1px solid #f0f0f0;
  border-radius: 8px;
  overflow: auto;
  flex-shrink: 0;
}

.left-panel {
  width: 250px;
  padding: 0 8px;
}

.right-panel {
  width: 300px;
  padding: 12px 14px;
}

.layer-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  border-radius: 6px;
  cursor: pointer;
  margin-bottom: 4px;
  border: 1px solid transparent;
}

.layer-item:hover {
  background: #f5f5f5;
}

.layer-item.active {
  background: #e6f7ff;
  border-color: #91d5ff;
}

.layer-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.layer-label {
  font-size: 13px;
  color: #262626;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.layer-id {
  font-size: 11px;
  color: #8c8c8c;
}

.bind-tag {
  margin-right: 0;
  font-size: 11px;
}

.prop-title {
  font-weight: 600;
  font-size: 14px;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid #f0f0f0;
}

.prop-form :deep(.ant-form-item) {
  margin-bottom: 10px;
}

.bind-hint {
  font-size: 12px;
  color: #52c41a;
  margin-top: 4px;
}

.bind-hint.warn {
  color: #ff4d4f;
}

.label-field {
  display: flex;
  align-items: center;
  gap: 6px;
}

.label-field :deep(.ant-input) {
  flex: 1;
  min-width: 0;
}

.status-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-right: 6px;
}

.text-muted {
  color: #bfbfbf;
  font-size: 12px;
}

/* ---------- 画布 ---------- */
/* 不用 flex + center：内容比视口宽时 center 会把左侧裁掉且滚不回去 */
.canvas-wrap {
  flex: 1;
  background: #f0f2f5;
  border: 1px solid #f0f0f0;
  border-radius: 8px;
  overflow: auto;
  display: block;
  padding: 16px;
  position: relative;
}

.canvas-wrap.panning {
  cursor: grabbing;
  user-select: none;
}

.canvas-wrap.panning .canvas-world {
  cursor: grabbing;
}

.canvas-stage {
  position: relative;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
  /* 未超宽时水平居中；超宽时 margin 归 0，左侧可滚动到 */
  margin: 0 auto;
  overflow: hidden;
}

.canvas-world {
  position: absolute;
  left: 0;
  top: 0;
  transform-origin: 0 0;
  cursor: grab;
}

.canvas-world:active {
  cursor: grabbing;
}

.canvas-bg {
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, #10233d 0%, #1a3a5c 50%, #0d1b2e 100%);
  overflow: hidden;
}

/* 清除底图后：浅色空白画布，与深色底图明显区分 */
.canvas-bg.no-bg {
  background: #f5f7fa;
  border: 1px dashed #d9d9d9;
  box-sizing: border-box;
}

.canvas-bg.show-grid {
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.06) 1px, transparent 1px),
    linear-gradient(135deg, #10233d 0%, #1a3a5c 50%, #0d1b2e 100%);
  background-size: 40px 40px, 40px 40px, 100% 100%;
}

.canvas-bg.show-grid.no-bg {
  background-image:
    linear-gradient(rgba(0, 0, 0, 0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(0, 0, 0, 0.06) 1px, transparent 1px);
  background-size: 40px 40px, 40px 40px;
  background-color: #f5f7fa;
}

.bg-placeholder {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: rgba(255, 255, 255, 0.25);
  font-size: 14px;
  gap: 8px;
  pointer-events: none;
}

.canvas-bg.no-bg .bg-placeholder {
  color: #b0b8c4;
}

.canvas-bg.no-bg .bg-icon {
  color: #c5ccd6;
}

.bg-icon {
  font-size: 48px;
}

.line-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: visible;
}

.line-layer .line-hit {
  pointer-events: stroke;
  cursor: pointer;
}

.canvas-node {
  position: absolute;
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(255, 255, 255, 0.96);
  border: 2px solid #d9d9d9;
  border-radius: 8px;
  padding: 6px 10px;
  cursor: move;
  user-select: none;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
  box-sizing: border-box;
}

.canvas-node.selected {
  border-color: #1890ff;
  box-shadow: 0 0 0 3px rgba(24, 144, 255, 0.3);
}

.canvas-node.linking {
  border-color: #52c41a;
  box-shadow: 0 0 0 3px rgba(82, 196, 26, 0.35);
}

.node-status-dot {
  position: absolute;
  top: -6px;
  right: -6px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 2px solid #fff;
}

.node-icon {
  width: 34px;
  height: 34px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 15px;
  flex-shrink: 0;
}

.node-info {
  min-width: 0;
}

.node-label {
  font-size: 13px;
  font-weight: 600;
  color: #262626;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.node-code {
  font-size: 11px;
  color: #8c8c8c;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.node-code.unbound {
  color: #ff4d4f;
}

.coord-hint {
  position: absolute;
  right: 8px;
  bottom: 6px;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.55);
  pointer-events: none;
}

/* ---------- 全屏预览 ---------- */
.preview-fullscreen {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: #0a1628;
  display: flex;
  flex-direction: column;
}

.preview-fs-header {
  height: 44px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  background: rgba(0, 0, 0, 0.35);
  color: #fff;
}

.preview-fs-title {
  font-size: 14px;
  font-weight: 600;
}

.preview-fs-close {
  color: rgba(255, 255, 255, 0.85) !important;
}

.preview-viewport {
  flex: 1;
  position: relative;
  overflow: hidden;
  min-height: 0;
}

.preview-stage {
  overflow: hidden;
  box-shadow: 0 0 40px rgba(0, 0, 0, 0.45);
}

.preview-bg {
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, #10233d 0%, #1a3a5c 50%, #0d1b2e 100%);
}

.preview-node {
  cursor: pointer;
  zoom: 1;
}

.publish-footer {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
