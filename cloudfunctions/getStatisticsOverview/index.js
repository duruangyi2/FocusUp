// cloudfunctions/getStatisticsOverview/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command
const $ = db.command.aggregate

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  
  try {
    const openid = wxContext.OPENID
    
    // 获取统计数据
    const result = await db.collection('focus_session')
      .aggregate()
      .match({
        _openid: openid,
        status: 'completed'
      })
      .group({
        _id: null,
        totalDuration: $.sum('$effectiveDuration'),
        sessionCount: $.sum(1),
        avgDuration: $.avg('$effectiveDuration')
      })
      .end()
    
    console.log('统计数据概览:', result.list)
    
    if (result.list.length > 0) {
      return {
        success: true,
        data: {
          totalFocusTime: Math.round(result.list[0].totalDuration || 0),
          totalSessions: result.list[0].sessionCount || 0,
          avgFocusTime: Math.round(result.list[0].avgDuration || 0)
        }
      }
    } else {
      return {
        success: true,
        data: {
          totalFocusTime: 0,
          totalSessions: 0,
          avgFocusTime: 0
        }
      }
    }
    
  } catch (err) {
    console.error('获取统计数据失败:', err)
    return {
      success: false,
      error: err.message
    }
  }
}