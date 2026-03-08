// cloudfunctions/getCalendarHeatmapData/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command
const $ = db.command.aggregate

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const { year = new Date().getFullYear() } = event
  
  try {
    const openid = wxContext.OPENID
    
    // 计算年份的开始和结束日期
    const startDate = new Date(year, 0, 1)  // 1月1日
    const endDate = new Date(year + 1, 0, 1)  // 下一年的1月1日
    
    // 聚合查询：按天分组
    const result = await db.collection('focus_session')
      .aggregate()
      .match({
        _openid: openid,
        status: 'completed',
        startTime: _.and(_.gte(startDate), _.lt(endDate))
      })
      .group({
        _id: {
          year: $.year('$startTime'),
          month: $.month('$startTime'),
          day: $.dayOfMonth('$startTime')
        },
        totalDuration: $.sum('$effectiveDuration')
      })
      .end()
    
    console.log('热力图数据聚合结果:', result.list)
    
    // 处理为ECharts日历热力图需要的格式
    const heatmapData = result.list.map(item => {
      const { year, month, day } = item._id
      const dateStr = [year, month.toString().padStart(2, '0'), day.toString().padStart(2, '0')].join('-')
      return [dateStr, item.totalDuration || 0]
    })
    
    return {
      success: true,
      data: {
        year,
        heatmapData
      }
    }
    
  } catch (err) {
    console.error('获取热力图数据失败:', err)
    return {
      success: false,
      error: err.message
    }
  }
}