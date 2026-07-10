<template>
  <div class="glucose-trend">
    <div ref="chartContainer" class="chart-container"></div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import * as echarts from 'echarts/core'
import { LineChart } from 'echarts/charts'
import {
  GridComponent,
  TooltipComponent,
  MarkLineComponent,
  MarkAreaComponent,
  LegendComponent,
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import type { GlucoseRecord } from '@/types'
import { GLUCOSE_RANGES } from '@/types'
import { formatDate, formatTime } from '@/utils/date'

echarts.use([
  LineChart,
  GridComponent,
  TooltipComponent,
  MarkLineComponent,
  MarkAreaComponent,
  LegendComponent,
  CanvasRenderer,
])

const props = withDefaults(
  defineProps<{
    records: GlucoseRecord[]
    days?: number
  }>(),
  { days: 7 }
)

const chartContainer = ref<HTMLElement | null>(null)
let chartInstance: echarts.ECharts | null = null
let resizeObserver: ResizeObserver | null = null

function buildChart() {
  if (!chartContainer.value) return

  if (chartInstance) {
    chartInstance.dispose()
  }
  chartInstance = echarts.init(chartContainer.value)

  // 按日期分组并排序
  const sorted = [...props.records].sort(
    (a, b) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime()
  )

  const xData = sorted.map(r => {
    const date = formatDate(r.recorded_at)
    const time = formatTime(r.recorded_at)
    return `${date}\n${time}`
  })

  const yData = sorted.map(r => r.value)

  // 异常点标记
  const abnormalPoints = sorted
    .filter(r => r.is_abnormal)
    .map(r => ({
      xAxis: `${formatDate(r.recorded_at)}\n${formatTime(r.recorded_at)}`,
      yAxis: r.value,
    }))

  // 整体正常范围（取空腹范围作为通用参考区域）
  const fastingRange = GLUCOSE_RANGES.fasting
  const postprandialRange = GLUCOSE_RANGES.postprandial

  // 时段标注点
  const periodLabels: Record<string, string> = {
    fasting: '空腹',
    postprandial: '餐后2h',
    random: '随机',
    before_bed: '睡前',
  }

  const option = {
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(255,255,255,0.96)',
      borderColor: '#e8e8e8',
      borderWidth: 1,
      textStyle: { fontSize: 13, color: '#333' },
      formatter: (params: any) => {
        const p = params[0]
        const idx = p.dataIndex
        const record = sorted[idx]
        if (!record) return ''
        const periodLabel = GLUCOSE_RANGES[record.period]?.label ?? record.period
        const range = GLUCOSE_RANGES[record.period]
        const status = record.is_abnormal
          ? `<span style="color:#ee0a24">⚠️ 异常</span>`
          : `<span style="color:#07c160">✅ 正常</span>`
        const noteHtml = record.note ? `<br/>备注：${record.note}` : ''
        return `<div style="font-weight:600;margin-bottom:4px">${formatDate(record.recorded_at)} ${formatTime(record.recorded_at)}</div>
          🩸 血糖：<b style="font-size:18px;color:${record.is_abnormal?'#ee0a24':'#07c160'}">${record.value.toFixed(1)}</b> mmol/L<br/>
          📋 时段：${periodLabel}（正常范围 ${range.min}-${range.max}）<br/>
          ${status}${noteHtml}`
      },
    },
    grid: {
      left: 46,
      right: 20,
      top: 20,
      bottom: 40,
    },
    xAxis: {
      type: 'category',
      data: xData,
      boundaryGap: false,
      axisLabel: {
        fontSize: 10,
        color: '#999',
        interval: Math.max(0, Math.floor(xData.length / 7)),
      },
      axisLine: { lineStyle: { color: '#eee' } },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      name: 'mmol/L',
      nameTextStyle: { fontSize: 11, color: '#aaa', padding: [0, 30, 0, 0] },
      min: (value: any) => Math.max(0, Math.floor(value.min - 2)),
      max: (value: any) => Math.ceil(value.max + 2),
      axisLabel: { fontSize: 11, color: '#999' },
      splitLine: { lineStyle: { color: '#f5f5f5', type: 'dashed' } },
    },
    series: [
      {
        name: '血糖值',
        type: 'line',
        data: yData,
        smooth: true,
        symbol: 'circle',
        symbolSize: (value: number, params: any) => {
          const record = sorted[params.dataIndex]
          return record?.is_abnormal ? 10 : 6
        },
        lineStyle: { color: '#07c160', width: 2.5 },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(7,193,96,0.15)' },
              { offset: 1, color: 'rgba(7,193,96,0.02)' },
            ],
          },
        },
        itemStyle: {
          color: (params: any) => {
            const record = sorted[params.dataIndex]
            if (!record) return '#07c160'
            const range = GLUCOSE_RANGES[record.period]
            if (record.value > range.max) return '#ee0a24'
            if (record.value < range.min) return '#1989fa'
            return '#07c160'
          },
          borderColor: '#fff',
          borderWidth: 2,
        },
        markArea: {
          silent: true,
          label: { show: false },
          data: [
            [
              { yAxis: fastingRange.min, itemStyle: { color: 'rgba(7,193,96,0.06)' } },
              { yAxis: fastingRange.max },
            ],
          ],
        },
        markLine: {
          silent: true,
          symbol: 'none',
          lineStyle: { type: 'dashed', color: '#d9d9d9', width: 1 },
          label: { fontSize: 10, color: '#bbb', formatter: '{c}' },
          data: [
            { yAxis: fastingRange.min },
            { yAxis: fastingRange.max },
          ],
        },
      },
    ],
  }

  chartInstance.setOption(option)
}

onMounted(() => {
  nextTick(() => buildChart())

  if (chartContainer.value) {
    resizeObserver = new ResizeObserver(() => {
      chartInstance?.resize()
    })
    resizeObserver.observe(chartContainer.value)
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  chartInstance?.dispose()
})

watch(
  () => [props.records, props.days],
  () => {
    nextTick(() => buildChart())
  },
  { deep: true }
)
</script>

<style scoped>
.glucose-trend {
  width: 100%;
}

.chart-container {
  width: 100%;
  height: 280px;
}
</style>
