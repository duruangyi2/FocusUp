// pages/pomodoro/pomodoro.js
const app = getApp()

// 状态机基类
class TimerState {
  constructor(timer) {
    this.timer = timer
    this.timerId = null
  }

  onEnter() {}
  onExit() {
    this.clearTimer()
  }
  
  clearTimer() {
    if (this.timerId) {
      clearInterval(this.timerId)
      this.timerId = null
      console.log('计时器已清理')
    }
  }
  
  onStart() {}
  onPause() {}
  onContinue() {}
  onGiveUp() {}
  onSkipBreak() {}
  onComplete() {}
  onTick() {}
}

// 待机状态
class ReadyState extends TimerState {
  onEnter() {
    this.timer.updateStatus('准备开始')
    this.timer.updateDisplay(this.timer.plannedDuration * 60)
  }

  onStart() {
    if (this.timer.plannedDuration <= 0) {
      wx.showToast({ title: '请设置专注时长', icon: 'none' })
      return
    }
    this.timer.transitionTo(new FocusingState(this.timer))
  }
}

// 专注中状态
class FocusingState extends TimerState {
  constructor(timer, remainingSeconds = null) {
    super(timer)
    this.startTime = Date.now()
    
    if (remainingSeconds !== null) {
      // 从暂停状态恢复：使用传入的剩余时间
      console.log('从暂停状态恢复，剩余秒数:', remainingSeconds)
      this.remainingSeconds = remainingSeconds
      this.endTime = this.startTime + (remainingSeconds * 1000)
    } else {
      // 新开始：使用计划时长
      console.log('新开始专注，总秒数:', timer.plannedDuration * 60)
      this.remainingSeconds = timer.plannedDuration * 60
      this.endTime = this.startTime + (this.remainingSeconds * 1000)
    }
  }

  onEnter() {
    console.log('进入专注状态，剩余时间:', this.remainingSeconds, '秒')
    this.timer.updateStatus('专注中')
    this.timer.page.setData({ isPaused: false })
    
    // 记录开始时间（如果是新开始的）
    if (!this.timer.session.startTime) {
      this.timer.session.startTime = new Date()
      this.timer.session.plannedDuration = this.timer.plannedDuration
    }
    
    // 立即更新一次显示
    this.updateDisplay()
    // 启动定时器
    this.startTick()
  }

  updateDisplay() {
    const mins = Math.floor(this.remainingSeconds / 60)
    const secs = this.remainingSeconds % 60
    const displayTime = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    console.log('更新显示:', displayTime, '剩余秒数:', this.remainingSeconds)
    this.timer.page.setData({ displayTime })
  }

  onTick() {
    const now = Date.now()
    this.remainingSeconds = Math.max(0, Math.floor((this.endTime - now) / 1000))
    
    console.log('专注倒计时:', this.remainingSeconds, '秒')
    this.updateDisplay()

    if (this.remainingSeconds <= 0) {
      console.log('专注时间到，准备进入休息状态')
      this.clearTimer()
      this.timer.session.status = 'completed'
      this.timer.session.endTime = new Date()
      this.timer.session.effectiveDuration = this.timer.plannedDuration
      this.timer.saveSession()
      this.timer.transitionTo(new RestingState(this.timer))
    }
  }

  startTick() {
    this.clearTimer() // 先清理可能存在的旧定时器
    
    // 计算第一次执行的时间偏移，确保从准确的时间开始
    const now = Date.now()
    const timeUntilNextSecond = 1000 - (now % 1000)
    
    // 立即执行一次更新
    this.onTick()
    
    // 延迟第一次执行，确保1秒的精确间隔
    setTimeout(() => {
      this.onTick() // 1秒后的第一次执行
      
      // 然后设置定时器
      this.timerId = setInterval(() => {
        this.onTick()
      }, 1000)
      
      console.log('专注计时器启动，timerId:', this.timerId)
    }, timeUntilNextSecond)
  }

  onPause() {
    console.log('暂停专注，剩余秒数:', this.remainingSeconds)
    this.clearTimer()
    this.timer.transitionTo(new PausedState(this.timer, this.remainingSeconds))
  }

  onGiveUp() {
    console.log('用户放弃专注，当前中断次数:', this.timer.session.interruptCount)
    this.clearTimer()
    
    // 记录本次放弃为一次中断
    this.timer.session.interruptCount += 1
    this.timer.session.status = 'abandoned'
    this.timer.session.endTime = new Date()
    
    // 计算有效时长
    const interruptMinutes = Math.floor(this.timer.session.interruptDuration / 60)
    this.timer.session.effectiveDuration = Math.max(0, 
      this.timer.plannedDuration - interruptMinutes
    )
    
    console.log('保存放弃的会话:', this.timer.session)
    
    // 更新页面中断次数显示
    this.timer.page.setData({
      interruptCount: this.timer.session.interruptCount
    })
    
    this.timer.saveSession()
    this.timer.transitionTo(new ReadyState(this.timer))
  }
}

// 暂停状态
class PausedState extends TimerState {
  constructor(timer, remainingSeconds) {
    super(timer)
    this.remainingSeconds = remainingSeconds
  }

  onEnter() {
    console.log('进入暂停状态，剩余时间:', this.remainingSeconds, '秒')
    this.timer.updateStatus('⏸️ 已暂停')
    this.timer.page.setData({ isPaused: true })
    this.timer.updateDisplay(this.remainingSeconds)
  }

  onContinue() {
    console.log('继续专注，剩余秒数:', this.remainingSeconds)
    this.timer.transitionTo(new FocusingState(this.timer, this.remainingSeconds))
  }

  onGiveUp() {
    console.log('从暂停状态放弃')
    this.timer.session.status = 'abandoned'
    this.timer.session.endTime = new Date()
    this.timer.session.interruptCount += 1
    
    // 更新页面中断次数显示
    this.timer.page.setData({
      interruptCount: this.timer.session.interruptCount
    })
    
    this.timer.saveSession()
    this.timer.transitionTo(new ReadyState(this.timer))
  }
}

// 休息中状态
class RestingState extends TimerState {
  constructor(timer) {
    super(timer)
    this.restDuration = timer.session.completedPomodoros % 4 === 0 ? 
      timer.longBreakDuration : timer.shortBreakDuration
    this.remainingSeconds = this.restDuration * 60
    this.startTime = Date.now()
    this.endTime = this.startTime + this.remainingSeconds * 1000
  }

  onEnter() {
    console.log('进入休息状态，时长:', this.restDuration, '分钟')
    this.timer.updateStatus('休息中')
    this.timer.page.setData({ isPaused: false })
    
    // 立即更新一次显示
    this.updateDisplay()
    this.startTick()
  }

  updateDisplay() {
    const mins = Math.floor(this.remainingSeconds / 60)
    const secs = this.remainingSeconds % 60
    const displayTime = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    this.timer.page.setData({ displayTime })
  }

  onTick() {
    const now = Date.now()
    this.remainingSeconds = Math.max(0, Math.floor((this.endTime - now) / 1000))
    
    console.log('休息倒计时:', this.remainingSeconds, '秒')
    this.updateDisplay()

    if (this.remainingSeconds <= 0) {
      console.log('休息时间到')
      this.clearTimer()
      this.timer.transitionTo(new ReadyState(this.timer))
    }
  }

  startTick() {
    this.clearTimer()
    
    // 计算第一次执行的时间偏移
    const now = Date.now()
    const timeUntilNextSecond = 1000 - (now % 1000)
    
    // 立即执行一次更新
    this.onTick()
    
    // 延迟第一次执行
    setTimeout(() => {
      this.onTick()
      
      this.timerId = setInterval(() => {
        this.onTick()
      }, 1000)
      
      console.log('休息计时器启动，timerId:', this.timerId)
    }, timeUntilNextSecond)
  }

  onSkipBreak() {
    console.log('跳过休息')
    this.clearTimer()
    this.timer.transitionTo(new ReadyState(this.timer))
  }

  onComplete() {
    console.log('完成休息')
    this.clearTimer()
    this.timer.transitionTo(new ReadyState(this.timer))
  }
}

// 番茄钟计时器主类
class PomodoroTimer {
  constructor(page) {
    this.page = page
    this.state = null
    
    // 默认设置
    this.plannedDuration = 25
    this.shortBreakDuration = 5
    this.longBreakDuration = 15
    
    // 当前会话数据
    this.session = {
      plannedDuration: 25,
      effectiveDuration: 0,
      interruptCount: 0,
      interruptDuration: 0, // 中断总时长（秒）
      startTime: null,
      endTime: null,
      status: null, // 'completed', 'abandoned'
      taskTagId: null,
      completedPomodoros: 0
    }
    
    // 中断开始时间
    this.interruptStartTime = null
    
    this.transitionTo(new ReadyState(this))
  }

  transitionTo(newState) {
    console.log('状态转换:', this.state?.constructor.name, '->', newState.constructor.name)
    if (this.state) {
      this.state.onExit()
    }
    this.state = newState
    this.state.onEnter()
    this.updateButtonVisibility()
  }

  updateStatus(statusText) {
    console.log('状态更新:', statusText)
    this.page.setData({ statusText })
  }

  updateDisplay(seconds) {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    const displayTime = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    console.log('更新显示:', displayTime, '总秒数:', seconds)
    this.page.setData({ displayTime })
  }

  updateButtonVisibility() {
    const state = this.state
    const showStartButton = state instanceof ReadyState
    const showPauseButton = state instanceof FocusingState
    const showContinueButton = state instanceof PausedState
    const showGiveUpButton = (state instanceof FocusingState) || (state instanceof PausedState)
    const showSkipBreakButton = state instanceof RestingState
    const showCompleteButton = state instanceof RestingState
    const showTaskSelector = state instanceof ReadyState
    const canChangeSettings = state instanceof ReadyState
    
    console.log('按钮状态更新:', {
      showStartButton, showPauseButton, showContinueButton,
      showGiveUpButton, showSkipBreakButton, showCompleteButton
    })
    
    this.page.setData({
      showStartButton,
      showPauseButton,
      showContinueButton,
      showGiveUpButton,
      showSkipBreakButton,
      showCompleteButton,
      showTaskSelector,
      canChangeSettings
    })
  }

  async saveSession() {
    const db = wx.cloud.database()
    const session = this.session
    
    // 确保有用户信息
    const userInfo = wx.getStorageSync('userInfo')
    if (!userInfo || !userInfo.openid) {
      console.error('用户未登录，无法保存会话')
      wx.showToast({
        title: '请先登录',
        icon: 'none'
      })
      return
    }
    
    try {
      // 1. 先计算FQS评分
      let fqsData = null
      try {
        const fqsRes = await wx.cloud.callFunction({
          name: 'calculateFQS',
          data: { session }
        })
        
        if (fqsRes.result.success) {
          fqsData = fqsRes.result.data
          console.log('FQS计算成功:', fqsData)
        }
      } catch (fqsErr) {
        console.error('FQS计算失败，继续保存:', fqsErr)
      }
      
      // 2. 保存专注记录
      const sessionData = {
        _openid: userInfo.openid,
        taskTagId: session.taskTagId,
        startTime: session.startTime,
        endTime: session.endTime,
        plannedDuration: session.plannedDuration,
        effectiveDuration: session.effectiveDuration,
        interruptCount: session.interruptCount,
        interruptDuration: session.interruptDuration,
        status: session.status
      }
      
      // 如果有FQS数据，加入
      if (fqsData) {
        sessionData.fqs = fqsData.fqs
        sessionData.qualityLevel = fqsData.qualityLevel
      }
      
      console.log('开始保存专注记录:', sessionData)
      const res = await db.collection('focus_session').add({
        data: sessionData
      })
      
      console.log('专注记录保存成功', res)
      
      // 3. 如果是完成状态，增加完成计数并检查成就
      if (session.status === 'completed') {
        this.session.completedPomodoros += 1
        this.page.loadStats() // 重新加载统计
        
        // 检查成就解锁
        await this.checkAchievements(res._id, fqsData)
        
        // 显示FQS评分
        if (fqsData) {
          this.showFQSFeedback(fqsData)
        }
      }
      
      // 4. 重置会话数据
      const completedPomodoros = this.session.completedPomodoros
      this.session = {
        plannedDuration: this.plannedDuration,
        effectiveDuration: 0,
        interruptCount: 0,
        interruptDuration: 0,
        startTime: null,
        endTime: null,
        status: null,
        taskTagId: this.page.data.selectedTag ? this.page.data.selectedTag._id : null,
        completedPomodoros: completedPomodoros
      }
      
      // 5. 更新页面
      this.page.setData({
        currentSessionNumber: completedPomodoros + 1,
        interruptCount: 0
      })
      
      wx.showToast({
        title: '记录已保存',
        icon: 'success'
      })
      
    } catch (err) {
      console.error('专注记录保存失败', err)
      wx.showToast({
        title: '保存失败: ' + (err.errMsg || '未知错误'),
        icon: 'none'
      })
    }
  }

  // 显示FQS反馈
  showFQSFeedback(fqsData) {
    setTimeout(() => {
      wx.showModal({
        title: `专注质量评分: ${fqsData.fqs}分 (${fqsData.qualityLevel})`,
        content: `${fqsData.suggestion}\n\n效率: ${fqsData.breakdown.efficiency}%\n中断次数: ${fqsData.breakdown.interruptCount}次`,
        showCancel: false,
        confirmText: '知道了'
      })
    }, 500)
  }

  // 检查成就
  async checkAchievements(sessionId, fqsData) {
    const userInfo = wx.getStorageSync('userInfo')
    if (!userInfo || !userInfo.openid) {
      return
    }
    
    try {
      // 获取完整的session数据
      const db = wx.cloud.database()
      const sessionRes = await db.collection('focus_session')
        .doc(sessionId)
        .get()
      
      if (!sessionRes.data) {
        console.error('未找到session数据')
        return
      }
      
      // 调用成就检查云函数
      const res = await wx.cloud.callFunction({
        name: 'checkAchievements',
        data: {
          session: {
            ...sessionRes.data,
            fqs: fqsData ? fqsData.fqs : 0
          }
        }
      })
      
      if (res.result.success && res.result.data.unlockedAchievements.length > 0) {
        // 显示成就解锁提示
        res.result.data.unlockedAchievements.forEach(achievement => {
          this.showAchievementUnlocked(achievement)
        })
      }
      
    } catch (err) {
      console.error('检查成就失败:', err)
    }
  }

  // 显示成就解锁提示
  showAchievementUnlocked(achievement) {
    setTimeout(() => {
      wx.showModal({
        title: `🎉 成就解锁: ${achievement.name}`,
        content: achievement.description,
        showCancel: false,
        confirmText: '太棒了！',
        success: (res) => {
          if (res.confirm) {
            // 播放震动反馈
            wx.vibrateShort({
              type: 'heavy'
            })
          }
        }
      })
    }, 1000)
  }

  // 中断记录：当小程序切换到后台时调用
  recordInterrupt() {
    if (this.state instanceof FocusingState) {
      console.log('记录中断开始')
      this.session.interruptCount += 1
      this.interruptStartTime = Date.now()
      
      // 立即更新页面显示
      this.page.setData({
        interruptCount: this.session.interruptCount
      })
    }
  }

  // 恢复记录：当小程序回到前台时调用
  recordResume() {
    if (this.state instanceof FocusingState && this.interruptStartTime) {
      const interruptDuration = Math.floor((Date.now() - this.interruptStartTime) / 1000)
      console.log('中断恢复，中断时长:', interruptDuration, '秒')
      this.session.interruptDuration += interruptDuration
      this.interruptStartTime = null
    }
  }
}

Page({
  data: {
    // 状态显示
    statusText: '准备开始',
    displayTime: '25:00',
    
    // 按钮可见性
    showStartButton: true,
    showPauseButton: false,
    showContinueButton: false,
    showGiveUpButton: false,
    showSkipBreakButton: false,
    showCompleteButton: false,
    showTaskSelector: true,
    canChangeSettings: true,
    isPaused: false,
    showAchievementTest: true,
    
    // 任务标签
    taskTags: [],
    selectedTag: null,
    selectedTagIndex: 0,
    
    // 设置选项
    focusDurations: [1, 5, 15, 20, 25, 30, 45, 60],
    shortBreakDurations: [1, 2, 5, 10, 15],
    selectedFocusDurationIndex: 4, // 默认25分钟（索引4）
    selectedShortBreakDurationIndex: 2, // 默认5分钟（索引2）
    
    // 统计信息
    currentSessionNumber: 1,
    todayCompletedSessions: 0,
    totalCompletedSessions: 0,
    interruptCount: 0,
    
    // 调试
    debugMode: false,
    showDebugControls: true
  },

  onLoad: function (options) {
    console.log('番茄钟页面加载')
    
    // 检查登录状态
    const userInfo = wx.getStorageSync('userInfo')
    if (!userInfo) {
      wx.showToast({
        title: '请先登录',
        icon: 'none',
        success: () => {
          setTimeout(() => {
            wx.switchTab({
              url: '/pages/home/home'
            })
          }, 1500)
        }
      })
      return
    }
    
    // 初始化番茄钟计时器
    this.timer = new PomodoroTimer(this)
    
    // 加载任务标签
    this.loadTaskTags()
    
    // 加载统计信息
    this.loadStats()
  },

  onShow: function () {
    console.log('番茄钟页面显示')
    // 记录恢复
    if (this.timer) {
      this.timer.recordResume()
    }
  },

  onHide: function () {
    console.log('番茄钟页面隐藏')
    // 记录中断
    if (this.timer) {
      this.timer.recordInterrupt()
    }
  },

  onUnload: function () {
    console.log('番茄钟页面卸载')
    // 页面卸载时清理
    if (this.timer && this.timer.state) {
      this.timer.state.onExit()
    }
  },

  // 测试成就修复
onTestAchievementFix: function() {
  wx.showLoading({ title: '修复成就中...' })
  
  wx.cloud.callFunction({
    name: 'fixAchievements'
  })
  .then(res => {
    wx.hideLoading()
    console.log('成就修复结果:', res)
    
    if (res.result.success) {
      wx.showModal({
        title: '修复成功',
        content: res.result.data.message,
        showCancel: false,
        confirmText: '太好了！'
      })
      
      // 显示解锁的成就
      if (res.result.data.unlockedAchievements && res.result.data.unlockedAchievements.length > 0) {
        setTimeout(() => {
          res.result.data.unlockedAchievements.forEach(achievement => {
            this.timer.showAchievementUnlocked(achievement)
          })
        }, 1000)
      }
    } else {
      wx.showToast({
        title: '修复失败: ' + (res.result.error || '未知错误'),
        icon: 'none'
      })
    }
  })
  .catch(err => {
    wx.hideLoading()
    console.error('调用修复函数失败:', err)
    wx.showToast({
      title: '调用失败',
      icon: 'none'
    })
  })
},

// 查看当前成就状态
onViewAchievementStatus: function() {
  wx.navigateTo({
    url: '/pages/achievements/achievements'
  })
},

  // 加载任务标签
  loadTaskTags: function () {
    const db = wx.cloud.database()
    const userInfo = wx.getStorageSync('userInfo')
    
    if (!userInfo || !userInfo.openid) {
      console.log('用户未登录，跳过加载标签')
      return
    }
    
    db.collection('task_tag')
      .where({ _openid: userInfo.openid })
      .orderBy('_createTime', 'desc')
      .get()
      .then(res => {
        console.log('任务标签加载成功', res.data)
        
        let selectedTag = null
        let selectedTagIndex = 0
        
        if (res.data.length > 0) {
          selectedTag = res.data[0]
          selectedTagIndex = 0
        }
        
        this.setData({
          taskTags: res.data,
          selectedTag: selectedTag,
          selectedTagIndex: selectedTagIndex
        })
        
        // 设置当前会话的任务标签
        if (this.timer && selectedTag) {
          this.timer.session.taskTagId = selectedTag._id
        }
      })
      .catch(err => {
        console.error('任务标签加载失败', err)
        // 可以在这里添加重试逻辑
      })
  },

  // 加载统计信息
  loadStats: function () {
    const db = wx.cloud.database()
    const _ = db.command
    const userInfo = wx.getStorageSync('userInfo')
    
    if (!userInfo || !userInfo.openid) {
      console.log('用户未登录，跳过加载统计')
      return
    }
    
    const openid = userInfo.openid
    
    // 获取今日完成的专注次数
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    
    db.collection('focus_session').where({
      _openid: openid,
      status: 'completed',
      startTime: _.gte(today)
    }).count().then(res => {
      console.log('今日完成次数:', res.total)
      this.setData({
        todayCompletedSessions: res.total
      })
    }).catch(err => {
      console.error('获取今日完成次数失败', err)
    })
    
    // 获取总完成的专注次数
    db.collection('focus_session').where({
      _openid: openid,
      status: 'completed'
    }).count().then(res => {
      console.log('总完成次数:', res.total)
      this.setData({
        totalCompletedSessions: res.total
      })
    }).catch(err => {
      console.error('获取总完成次数失败', err)
    })
  },

  // 事件处理函数
  onStart: function () {
    console.log('点击开始')
    this.timer.state.onStart()
  },

  onPause: function () {
    console.log('点击暂停')
    this.timer.state.onPause()
  },

  onContinue: function () {
    console.log('点击继续')
    this.timer.state.onContinue()
  },

  onGiveUp: function () {
    console.log('点击放弃')
    wx.showModal({
      title: '确认放弃',
      content: '确定要放弃本次专注吗？',
      success: (res) => {
        if (res.confirm) {
          this.timer.state.onGiveUp()
        }
      }
    })
  },

  onSkipBreak: function () {
    console.log('点击跳过休息')
    this.timer.state.onSkipBreak()
  },

  onComplete: function () {
    console.log('点击完成休息')
    this.timer.state.onComplete()
  },

  // 选择任务标签
  onTagChange: function (e) {
    const index = e.detail.value
    const selectedTag = this.data.taskTags[index]
    
    console.log('选择标签:', selectedTag)
    
    this.setData({
      selectedTag: selectedTag,
      selectedTagIndex: index
    })
    
    if (this.timer) {
      this.timer.session.taskTagId = selectedTag ? selectedTag._id : null
    }
  },

  // 更改专注时长
  onFocusDurationChange: function (e) {
    const index = e.detail.value
    const duration = this.data.focusDurations[index]
    
    console.log('更改专注时长:', duration, '分钟')
    
    this.setData({
      selectedFocusDurationIndex: index
    })
    
    if (this.timer) {
      this.timer.plannedDuration = duration
      this.timer.session.plannedDuration = duration
      
      // 如果当前是待机状态，更新显示
      if (this.timer.state instanceof ReadyState) {
        this.timer.updateDisplay(duration * 60)
      }
    }
  },

  // 更改短休息时长
  onShortBreakDurationChange: function (e) {
    const index = e.detail.value
    const duration = this.data.shortBreakDurations[index]
    
    console.log('更改短休息时长:', duration, '分钟')
    
    this.setData({
      selectedShortBreakDurationIndex: index
    })
    
    if (this.timer) {
      this.timer.shortBreakDuration = duration
    }
  },

  // 调试功能：快速测试
  onFastTest: function() {
    console.log('快速测试：设为1分钟专注，1分钟休息')
    
    // 设置1分钟专注，1分钟休息
    this.setData({
      selectedFocusDurationIndex: 0,  // 1分钟
      selectedShortBreakDurationIndex: 0  // 1分钟
    })
    
    if (this.timer) {
      this.timer.plannedDuration = 1
      this.timer.shortBreakDuration = 1
      this.timer.longBreakDuration = 1  // 调试时也设置长休息为1分钟
      this.timer.session.plannedDuration = 1
      
      // 如果当前是待机状态，更新显示
      if (this.timer.state instanceof ReadyState) {
        this.timer.updateDisplay(60)  // 显示1分钟
      }
    }
    
    wx.showToast({
      title: '已设为1分钟测试模式',
      icon: 'success'
    })
  },

  // 切换调试模式
  toggleDebugMode: function() {
    const debugMode = !this.data.debugMode
    this.setData({ debugMode })
    
    if (debugMode) {
      wx.showToast({
        title: '调试模式开启',
        icon: 'success'
      })
    } else {
      wx.showToast({
        title: '调试模式关闭',
        icon: 'success'
      })
    }
  }
})