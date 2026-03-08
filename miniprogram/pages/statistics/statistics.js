// miniprogram/pages/statistics/statistics.js
let trendChart = null
let distributionChart = null
let heatmapChart = null

// 初始化趋势图
function initTrendChart(canvas, width, height) {
  console.log('初始化趋势图，宽高:', width, height)
  const echarts = require('../../ec-canvas/echarts')
  const chart = echarts.init(canvas, null, {
    width: width,
    height: height
  })
  canvas.setChart(chart)
  trendChart = chart
  return chart
}

// 初始化分布图
function initDistributionChart(canvas, width, height) {
  console.log('初始化分布图，宽高:', width, height)
  const echarts = require('../../ec-canvas/echarts')
  const chart = echarts.init(canvas, null, {
    width: width,
    height: height
  })
  canvas.setChart(chart)
  distributionChart = chart
  return chart
}

// 初始化热力图
function initHeatmapChart(canvas, width, height) {
  console.log('初始化热力图，宽高:', width, height)
  const echarts = require('../../ec-canvas/echarts')
  const chart = echarts.init(canvas, null, {
    width: width,
    height: height
  })
  canvas.setChart(chart)
  heatmapChart = chart
  return chart
}

Page({
  data: {
    ecTrend: {
      onInit: initTrendChart
    },
    ecDistribution: {
      onInit: initDistributionChart
    },
    ecHeatmap: {
      onInit: initHeatmapChart
    },
    
    currentDimension: 'day',  // day, week, month
    loading: true,  // 默认显示加载中
    
    // 统计数据
    totalFocusTime: 0,
    totalSessions: 0,
    avgFocusTime: 0,
    interruptCount: 0
  },

  onLoad: function () {
    console.log('统计页面 onLoad')
  },

  onShow: function () {
    console.log('统计页面 onShow，开始加载数据')
    this.loadAllData()
  },

  // 切换时间维度
  changeDimension: function (e) {
    const dimension = e.currentTarget.dataset.dimension
    console.log('切换时间维度:', dimension)
    this.setData({ 
      currentDimension: dimension,
      loading: true 
    })
    this.loadTrendData(dimension)
  },

  // 加载所有数据
  loadAllData: function () {
    console.log('开始加载所有数据')
    this.setData({ loading: true })
    
    // 创建加载数组
    const promises = [
      this.loadTrendData(this.data.currentDimension),
      this.loadDistributionData(),
      this.loadHeatmapData(),
      this.loadStatisticsOverview()
    ]
    
    // 使用Promise.all等待所有数据加载完成
    Promise.all(promises)
      .then(() => {
        console.log('所有数据加载完成')
        this.setData({ loading: false })
      })
      .catch((error) => {
        console.error('数据加载失败:', error)
        this.setData({ loading: false })
        wx.showToast({
          title: '数据加载失败',
          icon: 'none',
          duration: 2000
        })
      })
  },

  // 加载趋势图数据
  loadTrendData: function (dimension = 'day') {
    return new Promise((resolve, reject) => {
      console.log('调用云函数 getTrendData，维度:', dimension)
      
      wx.cloud.callFunction({
        name: 'getTrendData',
        data: { 
          dimension: dimension 
        }
      })
      .then(res => {
        console.log('趋势图数据返回:', res)
        
        if (res.result && res.result.success) {
          console.log('趋势图数据成功:', res.result.data)
          this.renderTrendChart(res.result.data, dimension)
          resolve()
        } else {
          console.error('趋势图数据失败:', res.result)
          // 如果没有数据，渲染一个空图表
          this.renderTrendChart([], dimension)
          resolve()
        }
      })
      .catch(err => {
        console.error('调用趋势图云函数失败:', err)
        // 即使失败也渲染一个空图表
        this.renderTrendChart([], dimension)
        resolve()
      })
    })
  },

  // 加载分布图数据
  loadDistributionData: function () {
    return new Promise((resolve, reject) => {
      console.log('调用云函数 getDistributionData')
      
      wx.cloud.callFunction({
        name: 'getDistributionData',
        data: { 
          timeRange: 'all' 
        }
      })
      .then(res => {
        console.log('分布图数据返回:', res)
        
        if (res.result && res.result.success) {
          console.log('分布图数据成功:', res.result.data)
          this.renderDistributionChart(res.result.data)
          resolve()
        } else {
          console.error('分布图数据失败:', res.result)
          // 如果没有数据，渲染一个空图表
          this.renderDistributionChart([])
          resolve()
        }
      })
      .catch(err => {
        console.error('调用分布图云函数失败:', err)
        // 即使失败也渲染一个空图表
        this.renderDistributionChart([])
        resolve()
      })
    })
  },

  // 加载热力图数据
  loadHeatmapData: function () {
    return new Promise((resolve, reject) => {
      console.log('调用云函数 getCalendarHeatmapData')
      const currentYear = new Date().getFullYear()
      
      wx.cloud.callFunction({
        name: 'getCalendarHeatmapData',
        data: { 
          year: currentYear 
        }
      })
      .then(res => {
        console.log('热力图数据返回:', res)
        
        if (res.result && res.result.success) {
          console.log('热力图数据成功:', res.result.data)
          this.renderHeatmapChart(res.result.data)
          resolve()
        } else {
          console.error('热力图数据失败:', res.result)
          // 如果没有数据，渲染一个空图表
          this.renderHeatmapChart({ year: currentYear, heatmapData: [] })
          resolve()
        }
      })
      .catch(err => {
        console.error('调用热力图云函数失败:', err)
        // 即使失败也渲染一个空图表
        this.renderHeatmapChart({ year: currentYear, heatmapData: [] })
        resolve()
      })
    })
  },

  // 加载统计概览
  loadStatisticsOverview: function () {
    return new Promise((resolve, reject) => {
      console.log('调用云函数 getStatisticsOverview')
      
      wx.cloud.callFunction({
        name: 'getStatisticsOverview'
      })
      .then(res => {
        console.log('统计概览返回:', res)
        
        if (res.result && res.result.success) {
          console.log('统计概览成功:', res.result.data)
          this.setData(res.result.data)
          resolve()
        } else {
          console.error('统计概览失败:', res.result)
          this.setData({
            totalFocusTime: 0,
            totalSessions: 0,
            avgFocusTime: 0
          })
          resolve()
        }
      })
      .catch(err => {
        console.error('调用统计概览云函数失败:', err)
        this.setData({
          totalFocusTime: 0,
          totalSessions: 0,
          avgFocusTime: 0
        })
        resolve()
      })
    })
  },

  // 渲染趋势图
  renderTrendChart: function (data, dimension) {
    console.log('开始渲染趋势图，数据:', data, '维度:', dimension)
    
    // 如果图表还未初始化，等待一下
    if (!trendChart) {
      console.log('趋势图尚未初始化，等待100ms重试')
      setTimeout(() => {
        this.renderTrendChart(data, dimension)
      }, 100)
      return
    }
    
    // 如果没有数据，显示空状态
    if (!data || data.length === 0) {
      console.log('趋势图无数据，显示空状态')
      
      const echarts = require('../../ec-canvas/echarts')
      
      const option = {
        title: {
          text: '暂无专注数据',
          left: 'center',
          top: 'middle',
          textStyle: {
            color: '#999',
            fontSize: 16,
            fontWeight: 'normal'
          }
        },
        xAxis: { show: false },
        yAxis: { show: false }
      }
      
      trendChart.setOption(option)
      return
    }
    
    const labels = data.map(item => item.label)
    const values = data.map(item => item.value)
    
    const echarts = require('../../ec-canvas/echarts')
    
    const option = {
      backgroundColor: '#ffffff',
      tooltip: {
        trigger: 'axis',
        formatter: function (params) {
          const param = params[0]
          return `${param.name}<br/>专注时长: ${param.value}分钟`
        }
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        containLabel: true
      },
      xAxis: {
        type: 'category',
        data: labels,
        axisLabel: {
          interval: 0,
          rotate: labels.length > 7 ? 45 : 0
        }
      },
      yAxis: {
        type: 'value',
        name: '分钟'
      },
      series: [{
        data: values,
        type: 'line',
        smooth: true,
        lineStyle: {
          color: '#3498db',
          width: 3
        },
        itemStyle: {
          color: '#3498db'
        },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(52, 152, 219, 0.3)' },
            { offset: 1, color: 'rgba(52, 152, 219, 0.1)' }
          ])
        }
      }]
    }
    
    trendChart.setOption(option)
    console.log('趋势图渲染完成')
  },

  // 渲染分布图
  renderDistributionChart: function (data) {
    console.log('开始渲染分布图，数据:', data)
    
    // 如果图表还未初始化，等待一下
    if (!distributionChart) {
      console.log('分布图尚未初始化，等待100ms重试')
      setTimeout(() => {
        this.renderDistributionChart(data)
      }, 100)
      return
    }
    
    // 如果没有数据，显示空状态
    if (!data || data.length === 0) {
      console.log('分布图无数据，显示空状态')
      
      const echarts = require('../../ec-canvas/echarts')
      
      const option = {
        title: {
          text: '暂无任务分布数据',
          left: 'center',
          top: 'middle',
          textStyle: {
            color: '#999',
            fontSize: 16,
            fontWeight: 'normal'
          }
        },
        series: []
      }
      
      distributionChart.setOption(option)
      return
    }
    
    const echarts = require('../../ec-canvas/echarts')
    
    const option = {
      backgroundColor: '#ffffff',
      tooltip: {
        trigger: 'item',
        formatter: '{b}: {c}分钟 ({d}%)'
      },
      legend: {
        type: 'scroll',
        orient: 'vertical',
        right: 10,
        top: 20,
        bottom: 20,
        data: data.map(item => item.name)
      },
      series: [{
        type: 'pie',
        radius: ['40%', '70%'],
        center: ['40%', '50%'],
        data: data.map(item => ({
          name: item.name,
          value: item.value,
          itemStyle: { color: item.color || '#3498db' }
        })),
        emphasis: {
          itemStyle: {
            shadowBlur: 10,
            shadowOffsetX: 0,
            shadowColor: 'rgba(0, 0, 0, 0.5)'
          }
        },
        label: {
          formatter: '{b}: {c}分钟'
        }
      }]
    }
    
    distributionChart.setOption(option)
    console.log('分布图渲染完成')
  },

  // 渲染热力图
  renderHeatmapChart: function (data) {
    console.log('开始渲染热力图，数据:', data)
    
    // 如果图表还未初始化，等待一下
    if (!heatmapChart) {
      console.log('热力图尚未初始化，等待100ms重试')
      setTimeout(() => {
        this.renderHeatmapChart(data)
      }, 100)
      return
    }
    
    // 如果没有数据，显示空状态
    if (!data || !data.heatmapData || data.heatmapData.length === 0) {
      console.log('热力图无数据，显示空状态')
      
      const echarts = require('../../ec-canvas/echarts')
      
      const option = {
        title: {
          text: '暂无热力图数据',
          left: 'center',
          top: 'middle',
          textStyle: {
            color: '#999',
            fontSize: 16,
            fontWeight: 'normal'
          }
        },
        xAxis: { show: false },
        yAxis: { show: false }
      }
      
      heatmapChart.setOption(option)
      return
    }
    
    const { year, heatmapData } = data
    
    // 计算最大值用于颜色映射
    const values = heatmapData.map(item => item[1])
    const max = Math.max(...values)
    
    const echarts = require('../../ec-canvas/echarts')
    
    const option = {
      backgroundColor: '#ffffff',
      tooltip: {
        formatter: function (params) {
          return `${params.data[0]}<br/>专注时长: ${params.data[1]}分钟`
        }
      },
      visualMap: {
        min: 0,
        max: max,
        type: 'piecewise',
        orient: 'horizontal',
        left: 'center',
        top: 10,
        pieces: [
          { min: 0, max: 0, label: '0分钟', color: '#f0f0f0' },
          { min: 1, max: 30, label: '1-30分钟', color: '#d1e7ff' },
          { min: 31, max: 60, label: '30-60分钟', color: '#9cc8ff' },
          { min: 61, max: 120, label: '1-2小时', color: '#6aa8ff' },
          { min: 121, max: 240, label: '2-4小时', color: '#3a89ff' },
          { min: 241, label: '4小时以上', color: '#0a6aff' }
        ]
      },
      calendar: {
        top: 60,
        left: 30,
        right: 30,
        cellSize: ['auto', 20],
        range: year,
        itemStyle: {
          borderWidth: 0.5,
          borderColor: '#f0f0f0'
        },
        yearLabel: { show: false }
      },
      series: {
        type: 'heatmap',
        coordinateSystem: 'calendar',
        data: heatmapData
      }
    }
    
    heatmapChart.setOption(option)
    console.log('热力图渲染完成')
  },

  onUnload: function () {
    console.log('统计页面 onUnload，清理图表实例')
    // 清理图表实例
    if (trendChart) {
      trendChart.dispose()
      trendChart = null
    }
    if (distributionChart) {
      distributionChart.dispose()
      distributionChart = null
    }
    if (heatmapChart) {
      heatmapChart.dispose()
      heatmapChart = null
    }
  }
})