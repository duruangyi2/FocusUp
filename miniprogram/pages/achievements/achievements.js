// miniprogram/pages/achievements/achievements.js
Page({
  data: {
    achievements: [],
    unlockedCount: 0,
    totalCount: 0,
    progress: 0,
    loading: true
  },

  onLoad: function () {
    this.loadAchievements()
  },

  onShow: function () {
    this.loadAchievements()
  },

  // 加载成就数据
  loadAchievements: function () {
    this.setData({ loading: true })
    
    Promise.all([
      this.loadAllAchievements(),
      this.loadUserAchievements()
    ])
    .then(() => {
      this.calculateStats()
      this.setData({ loading: false })
    })
    .catch(err => {
      console.error('加载成就失败:', err)
      this.setData({ loading: false })
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
    })
  },

  // 加载所有成就定义
  loadAllAchievements: function () {
    return new Promise((resolve, reject) => {
      const db = wx.cloud.database()
      
      db.collection('achievement')
        .get()
        .then(res => {
          this.setData({
            achievements: res.data.map(achievement => ({
              ...achievement,
              unlocked: false,
              unlockTime: null
            }))
          })
          resolve()
        })
        .catch(reject)
    })
  },

  // 加载用户已解锁成就
  loadUserAchievements: function () {
    return new Promise((resolve, reject) => {
      const userInfo = wx.getStorageSync('userInfo')
      if (!userInfo || !userInfo.openid) {
        resolve()
        return
      }
      
      const db = wx.cloud.database()
      
      db.collection('user_achievement')
        .where({ _openid: userInfo.openid })
        .get()
        .then(res => {
          const userAchievements = res.data
          
          // 更新成就状态
          const achievements = this.data.achievements.map(achievement => {
            const userAchievement = userAchievements.find(
              ua => ua.achievementId === achievement._id
            )
            
            if (userAchievement) {
              return {
                ...achievement,
                unlocked: true,
                unlockTime: userAchievement.unlockTime
              }
            }
            return achievement
          })
          
          this.setData({ achievements })
          resolve()
        })
        .catch(reject)
    })
  },

  // 计算统计数据
  calculateStats: function () {
    const achievements = this.data.achievements
    const unlockedCount = achievements.filter(a => a.unlocked).length
    const totalCount = achievements.length
    const progress = totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0
    
    this.setData({
      unlockedCount,
      totalCount,
      progress
    })
  },

  // 格式化时间
  formatTime: function (time) {
    if (!time) return ''
    
    const date = new Date(time)
    return `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}`
  }
})