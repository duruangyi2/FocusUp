// cloudfunctions/fixAchievements/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  
  console.log('🔧 开始修复成就数据，openid:', openid)
  
  try {
    // 1. 获取用户所有专注记录
    const sessions = await db.collection('focus_session')
      .where({
        _openid: openid,
        status: 'completed'
      })
      .orderBy('startTime', 'asc')
      .get()
    
    console.log('📊 用户专注记录数量:', sessions.data.length)
    
    if (sessions.data.length === 0) {
      return {
        success: true,
        message: '没有专注记录，无需修复'
      }
    }
    
    const unlockedAchievements = []
    
    // 2. 检查首次专注成就
    if (sessions.data.length >= 1) {
      const firstAchievement = await unlockAchievement(openid, 'achv_first_blood')
      if (firstAchievement) unlockedAchievements.push(firstAchievement)
    }
    
    // 3. 检查无中断成就
    const noInterruptSessions = sessions.data.filter(s => s.interruptCount === 0)
    if (noInterruptSessions.length > 0) {
      const achievement = await unlockAchievement(openid, 'achv_focused')
      if (achievement) unlockedAchievements.push(achievement)
    }
    
    // 4. 检查累计时长成就
    const totalDuration = sessions.data.reduce((sum, s) => {
      return sum + (s.effectiveDuration || 0)
    }, 0)
    
    console.log('⏱️ 累计时长:', totalDuration, '分钟')
    
    if (totalDuration >= 100) {
      const achievement = await unlockAchievement(openid, 'achv_hundred')
      if (achievement) unlockedAchievements.push(achievement)
    }
    
    if (totalDuration >= 1000) {
      const achievement = await unlockAchievement(openid, 'achv_thousand')
      if (achievement) unlockedAchievements.push(achievement)
    }
    
    // 5. 检查完美专注成就
    const perfectSessions = sessions.data.filter(s => s.fqs === 100)
    if (perfectSessions.length > 0) {
      const achievement = await unlockAchievement(openid, 'achv_perfect')
      if (achievement) unlockedAchievements.push(achievement)
    }
    
    // 6. 检查马拉松成就
    const marathonSessions = sessions.data.filter(s => s.plannedDuration >= 60)
    if (marathonSessions.length > 0) {
      const achievement = await unlockAchievement(openid, 'achv_marathon')
      if (achievement) unlockedAchievements.push(achievement)
    }
    
    console.log('✅ 修复完成，解锁成就:', unlockedAchievements.length)
    
    return {
      success: true,
      data: {
        unlockedAchievements,
        totalSessions: sessions.data.length,
        totalDuration: totalDuration,
        message: `修复完成，解锁了${unlockedAchievements.length}个成就`
      }
    }
    
  } catch (err) {
    console.error('❌ 修复成就失败:', err)
    return {
      success: false,
      error: err.message
    }
  }
}

async function unlockAchievement(openid, achievementId) {
  try {
    // 检查成就是否存在
    const achievement = await db.collection('achievement')
      .doc(achievementId)
      .get()
    
    if (!achievement.data) {
      console.log(`⚠️ 成就 ${achievementId} 不存在`)
      return null
    }
    
    // 检查是否已解锁
    const existing = await db.collection('user_achievement')
      .where({
        _openid: openid,
        achievementId: achievementId
      })
      .get()
    
    if (existing.data.length > 0) {
      console.log(`✅ 成就 ${achievementId} 已存在`)
      return null
    }
    
    // 解锁成就
    const unlockTime = new Date()
    await db.collection('user_achievement').add({
      data: {
        _openid: openid,
        achievementId: achievementId,
        unlockTime: unlockTime
      }
    })
    
    console.log(`🎊 修复解锁成就: ${achievementId}`)
    
    return {
      id: achievementId,
      name: achievement.data.name,
      description: achievement.data.description
    }
    
  } catch (err) {
    console.error(`❌ 修复解锁成就 ${achievementId} 失败:`, err)
    return null
  }
}