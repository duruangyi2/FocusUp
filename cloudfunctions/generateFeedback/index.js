// cloudfunctions/generateFeedback/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

// 反馈生成规则引擎
class FeedbackEngine {
  constructor(userData, sessions) {
    this.userData = userData
    this.sessions = sessions
  }
  
  // 计算统计数据
  calculateStats() {
    const stats = {
      totalSessions: this.sessions.length,
      totalDuration: 0,
      avgFQS: 0,
      avgInterruptCount: 0,
      completionRate: 0,
      bestFQS: 0,
      worstFQS: 100
    }
    
    let completedSessions = 0
    let totalFQS = 0
    
    this.sessions.forEach(session => {
      if (session.status === 'completed') {
        completedSessions++
        stats.totalDuration += session.effectiveDuration || 0
        stats.avgInterruptCount += session.interruptCount || 0
        
        if (session.fqs) {
          totalFQS += session.fqs
          stats.bestFQS = Math.max(stats.bestFQS, session.fqs)
          stats.worstFQS = Math.min(stats.worstFQS, session.fqs)
        }
      }
    })
    
    if (completedSessions > 0) {
      stats.avgFQS = totalFQS / completedSessions
      stats.avgInterruptCount = stats.avgInterruptCount / completedSessions
      stats.completionRate = (completedSessions / this.sessions.length) * 100
    }
    
    return stats
  }
  
  // 生成反馈
  generate() {
    const stats = this.calculateStats()
    const feedback = {
      strengths: [],
      improvements: [],
      suggestions: [],
      overall: ''
    }
    
    // 规则1: 基于专注时长
    if (stats.totalDuration >= 300) { // 5小时以上
      feedback.strengths.push('你有很强的专注耐力')
    } else if (stats.totalDuration >= 100) { // 1.5小时以上
      feedback.strengths.push('你保持了良好的专注习惯')
    } else {
      feedback.improvements.push('可以尝试增加每日专注时长')
    }
    
    // 规则2: 基于专注质量
    if (stats.avgFQS >= 85) {
      feedback.strengths.push('你的专注质量非常优秀')
    } else if (stats.avgFQS >= 70) {
      feedback.strengths.push('你的专注质量良好')
    } else if (stats.avgFQS > 0) {
      feedback.improvements.push('专注质量有提升空间')
      feedback.suggestions.push('尝试在专注时关闭手机通知')
    }
    
    // 规则3: 基于中断次数
    if (stats.avgInterruptCount === 0 && stats.totalSessions > 0) {
      feedback.strengths.push('你能够做到全程无中断，非常难得')
    } else if (stats.avgInterruptCount <= 1) {
      feedback.strengths.push('你有效控制了中断次数')
    } else if (stats.avgInterruptCount > 3) {
      feedback.improvements.push('中断次数较多')
      feedback.suggestions.push('每次专注前做好充分准备，减少中途打断')
    }
    
    // 规则4: 基于完成率
    if (stats.completionRate >= 90) {
      feedback.strengths.push('你很少放弃已开始的专注')
    } else if (stats.completionRate < 70) {
      feedback.improvements.push('专注完成率有待提高')
      feedback.suggestions.push('设置更合理的专注时长，提高完成信心')
    }
    
    // 规则5: 基于最佳表现
    if (stats.bestFQS >= 95) {
      feedback.strengths.push(`你曾达到${stats.bestFQS}分的优异表现`)
    }
    
    // 生成总体反馈
    if (feedback.strengths.length > 0 && feedback.improvements.length === 0) {
      feedback.overall = '你的专注表现非常出色，继续保持！'
    } else if (feedback.strengths.length > feedback.improvements.length) {
      feedback.overall = '你的专注习惯良好，在保持优势的同时可以关注改进点'
    } else {
      feedback.overall = '专注习惯有提升空间，从小处着手逐步改进'
    }
    
    return {
      feedback,
      stats: {
        totalSessions: stats.totalSessions,
        totalDuration: Math.round(stats.totalDuration),
        avgFQS: Math.round(stats.avgFQS * 100) / 100,
        avgInterruptCount: Math.round(stats.avgInterruptCount * 10) / 10,
        completionRate: Math.round(stats.completionRate)
      }
    }
  }
}

// 云函数入口
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const { timeRange = 'week', limit = 50 } = event
  
  try {
    const openid = wxContext.OPENID
    
    // 设置查询条件
    const query = {
      _openid: openid
    }
    
    // 时间范围筛选
    if (timeRange === 'week') {
      const oneWeekAgo = new Date()
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7)
      query.startTime = _.gte(oneWeekAgo)
    } else if (timeRange === 'month') {
      const oneMonthAgo = new Date()
      oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1)
      query.startTime = _.gte(oneMonthAgo)
    }
    
    // 查询专注记录
    const sessionsRes = await db.collection('focus_session')
      .where(query)
      .orderBy('startTime', 'desc')
      .limit(limit)
      .get()
    
    if (sessionsRes.data.length === 0) {
      return {
        success: true,
        data: {
          feedback: {
            strengths: ['你刚刚开始使用FocusUp，专注之旅即将启程'],
            improvements: [],
            suggestions: ['完成第一次专注，解锁你的专注数据'],
            overall: '开始你的第一次专注吧！'
          },
          stats: {
            totalSessions: 0,
            totalDuration: 0,
            avgFQS: 0,
            avgInterruptCount: 0,
            completionRate: 0
          },
          message: '暂无专注记录'
        }
      }
    }
    
    // 查询用户信息
    const userRes = await db.collection('user')
      .doc(openid)
      .get()
    
    // 生成反馈
    const engine = new FeedbackEngine(userRes.data, sessionsRes.data)
    const result = engine.generate()
    
    return {
      success: true,
      data: result
    }
    
  } catch (err) {
    console.error('生成反馈失败:', err)
    return {
      success: false,
      error: err.message
    }
  }
}