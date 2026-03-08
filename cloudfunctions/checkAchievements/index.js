// cloudfunctions/checkAchievements/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const { session } = event
  const openid = wxContext.OPENID
  
  console.log('🎯 开始检查成就，openid:', openid)
  
  try {
    if (!session) {
      throw new Error('缺少session参数')
    }
    
    const unlockedAchievements = []
    
    // 1. 检查是否是第一次专注
    if (session.status === 'completed') {
      console.log('🔍 检查成就条件，专注状态: 已完成')
      
      // 获取用户已完成的专注次数
      const countRes = await db.collection('focus_session')
        .where({
          _openid: openid,
          status: 'completed'
        })
        .count()
      
      console.log('📈 用户已完成专注次数:', countRes.total)
      
      // 检查各种成就条件
      
      // 1. 首次专注成就
      if (countRes.total === 1) {
        console.log('🎉 解锁: 首次专注成就')
        const achievement = await unlockAchievement(openid, 'achv_first_blood')
        if (achievement) unlockedAchievements.push(achievement)
      }
      
      // 2. 无中断成就
      if (session.interruptCount === 0) {
        console.log('🎉 解锁: 无中断成就')
        const achievement = await unlockAchievement(openid, 'achv_focused')
        if (achievement) unlockedAchievements.push(achievement)
      }
      
      // 3. 完美专注成就 (FQS=100)
      if (session.fqs === 100) {
        console.log('🎉 解锁: 完美专注成就')
        const achievement = await unlockAchievement(openid, 'achv_perfect')
        if (achievement) unlockedAchievements.push(achievement)
      }
      
      // 4. 马拉松成就 (专注60分钟以上)
      if (session.plannedDuration >= 60) {
        console.log('🎉 解锁: 马拉松成就')
        const achievement = await unlockAchievement(openid, 'achv_marathon')
        if (achievement) unlockedAchievements.push(achievement)
      }
      
      // 5. 累计时长成就
      const sessionsRes = await db.collection('focus_session')
        .where({
          _openid: openid,
          status: 'completed'
        })
        .get()
      
      const totalDuration = sessionsRes.data.reduce((sum, s) => {
        return sum + (s.effectiveDuration || 0)
      }, 0)
      
      console.log('⏱️ 累计专注时长:', totalDuration, '分钟')
      
      if (totalDuration >= 100) {
        console.log('🎉 解锁: 100分钟成就')
        const achievement = await unlockAchievement(openid, 'achv_hundred')
        if (achievement) unlockedAchievements.push(achievement)
      }
      
      if (totalDuration >= 1000) {
        console.log('🎉 解锁: 1000分钟成就')
        const achievement = await unlockAchievement(openid, 'achv_thousand')
        if (achievement) unlockedAchievements.push(achievement)
      }
      
      // 6. 检查连续专注成就
      const weekAgo = new Date()
      weekAgo.setDate(weekAgo.getDate() - 7)
      
      const recentSessions = await db.collection('focus_session')
        .where({
          _openid: openid,
          status: 'completed',
          startTime: _.gte(weekAgo)
        })
        .orderBy('startTime', 'asc')
        .get()
      
      // 计算连续天数
      const dates = recentSessions.data.map(s => {
        const date = new Date(s.startTime)
        return date.toDateString()
      })
      
      const uniqueDates = [...new Set(dates)]
      
      // 简单检查连续天数
      if (uniqueDates.length >= 3) {
        console.log('🎉 解锁: 连续3天成就')
        const achievement = await unlockAchievement(openid, 'achv_streak_3')
        if (achievement) unlockedAchievements.push(achievement)
      }
      
      if (uniqueDates.length >= 7) {
        console.log('🎉 解锁: 连续7天成就')
        const achievement = await unlockAchievement(openid, 'achv_persistent')
        if (achievement) unlockedAchievements.push(achievement)
      }
      
      // 7. 检查时间段成就
      const sessionTime = new Date(session.startTime)
      const hour = sessionTime.getHours()
      
      if (hour >= 6 && hour < 9) {
        console.log('🎉 解锁: 早起鸟成就')
        const achievement = await unlockAchievement(openid, 'achv_early_bird')
        if (achievement) unlockedAchievements.push(achievement)
      }
      
      if (hour >= 21 || hour < 3) {
        console.log('🎉 解锁: 夜猫子成就')
        const achievement = await unlockAchievement(openid, 'achv_night_owl')
        if (achievement) unlockedAchievements.push(achievement)
      }
    }
    
    console.log('✅ 成就检查完成，解锁数量:', unlockedAchievements.length)
    
    return {
      success: true,
      data: {
        unlockedAchievements,
        totalUnlocked: unlockedAchievements.length
      }
    }
    
  } catch (err) {
    console.error('❌ 检查成就失败:', err)
    return {
      success: false,
      error: err.message
    }
  }
}

// 解锁成就辅助函数
async function unlockAchievement(openid, achievementId) {
  try {
    // 1. 检查成就是否存在
    const achievement = await db.collection('achievement')
      .doc(achievementId)
      .get()
    
    if (!achievement.data) {
      console.log(`⚠️ 成就 ${achievementId} 不存在，跳过`)
      return null
    }
    
    // 2. 检查是否已解锁
    const existing = await db.collection('user_achievement')
      .where({
        _openid: openid,
        achievementId: achievementId
      })
      .get()
    
    if (existing.data.length > 0) {
      console.log(`✅ 成就 ${achievementId} 已解锁`)
      return null
    }
    
    // 3. 解锁成就
    const unlockTime = new Date()
    await db.collection('user_achievement').add({
      data: {
        _openid: openid,
        achievementId: achievementId,
        unlockTime: unlockTime
      }
    })
    
    console.log(`🎊 成就 ${achievementId} 解锁成功!`)
    
    return {
      id: achievementId,
      name: achievement.data.name,
      description: achievement.data.description,
      unlockTime: unlockTime
    }
    
  } catch (err) {
    console.error(`❌ 解锁成就 ${achievementId} 失败:`, err)
    return null
  }
}