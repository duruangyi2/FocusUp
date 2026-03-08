// cloudfunctions/getTrendData/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command
const $ = db.command.aggregate

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const { dimension = 'day', startDate, endDate } = event
  
  try {
    const openid = wxContext.OPENID
    
    // 设置查询条件
    const matchCondition = {
      _openid: openid,
      status: 'completed'
    }
    
    // 如果有日期范围
    if (startDate && endDate) {
      matchCondition.startTime = _.and(_.gte(new Date(startDate)), _.lt(new Date(endDate)))
    }
    
    // 聚合逻辑
    let groupField
    let dateFormat
    
    switch (dimension) {
      case 'day':
        // 按天分组
        dateFormat = {
          year: $.year('$startTime'),
          month: $.month('$startTime'),
          day: $.dayOfMonth('$startTime')
        }
        break
      case 'week':
        // 按周分组
        dateFormat = {
          year: $.year('$startTime'),
          week: $.week('$startTime')
        }
        break
      case 'month':
        // 按月分组
        dateFormat = {
          year: $.year('$startTime'),
          month: $.month('$startTime')
        }
        break
    }
    
    const result = await db.collection('focus_session')
      .aggregate()
      .match(matchCondition)
      .group({
        _id: dateFormat,
        totalDuration: $.sum('$effectiveDuration'),
        sessionCount: $.sum(1)
      })
      .sort({
        '_id.year': 1,
        '_id.month': 1,
        '_id.day': 1,
        '_id.week': 1
      })
      .end()
    
    console.log('趋势数据聚合结果:', result.list)
    
    // 处理返回数据格式
    const processedData = result.list.map(item => {
      let label
      const { year, month, day, week } = item._id
      
      switch (dimension) {
        case 'day':
          label = `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`
          break
        case 'week':
          label = `${year}年第${week}周`
          break
        case 'month':
          label = `${year}-${month.toString().padStart(2, '0')}`
          break
      }
      
      return {
        label,
        value: item.totalDuration,
        count: item.sessionCount
      }
    })
    
    return {
      success: true,
      data: processedData
    }
    
  } catch (err) {
    console.error('获取趋势数据失败:', err)
    return {
      success: false,
      error: err.message
    }
  }
}