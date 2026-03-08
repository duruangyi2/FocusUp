// cloudfunctions/getDistributionData/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command
const $ = db.command.aggregate

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const { timeRange = 'all' } = event
  
  try {
    const openid = wxContext.OPENID
    
    // 设置时间范围
    const matchCondition = {
      _openid: openid,
      status: 'completed'
    }
    
    if (timeRange !== 'all') {
      const now = new Date()
      const startDate = new Date()
      
      switch (timeRange) {
        case 'month':
          startDate.setMonth(now.getMonth() - 1)
          break
        case 'year':
          startDate.setFullYear(now.getFullYear() - 1)
          break
      }
      
      matchCondition.startTime = _.gte(startDate)
    }
    
    // 聚合查询：按任务标签分组
    const result = await db.collection('focus_session')
      .aggregate()
      .match(matchCondition)
      .lookup({
        from: 'task_tag',
        localField: 'taskTagId',
        foreignField: '_id',
        as: 'tagInfo'
      })
      .group({
        _id: {
          taskTagId: '$taskTagId',
          tagName: { $arrayElemAt: ['$tagInfo.name', 0] },
          tagColor: { $arrayElemAt: ['$tagInfo.color', 0] }
        },
        totalDuration: $.sum('$effectiveDuration'),
        sessionCount: $.sum(1)
      })
      .sort({
        totalDuration: -1
      })
      .end()
    
    console.log('分布数据聚合结果:', result.list)
    
    // 处理数据格式
    const processedData = result.list.map(item => {
      const tagName = item._id.tagName || '未分类'
      const tagColor = item._id.tagColor || '#CCCCCC'
      
      return {
        name: tagName,
        value: item.totalDuration || 0,
        count: item.sessionCount || 0,
        color: tagColor
      }
    })
    
    return {
      success: true,
      data: processedData
    }
    
  } catch (err) {
    console.error('获取分布数据失败:', err)
    return {
      success: false,
      error: err.message
    }
  }
}