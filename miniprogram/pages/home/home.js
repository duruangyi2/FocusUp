// pages/home/home.js
const app = getApp()

Page({
  data: {
    // 用于判断是否可使用新版获取用户信息接口
    canIUseGetUserProfile: wx.canIUse('getUserProfile'),
    // 存储从云端登录后返回的用户信息
    userInfo: null,
    // 今日专注时长，可从云端获取，此处先写死
    todayFocusTime: 0
  },

  onLoad() {
    // 页面加载时，尝试从本地缓存或全局数据中恢复登录状态
    const userFromStorage = wx.getStorageSync('userInfo')
    if (userFromStorage) {
      this.setData({
        userInfo: userFromStorage
      })
      // 同步到全局App实例
      app.globalData.userInfo = userFromStorage
    }
  },

  // 1. 调用 wx.getUserProfile 获取用户信息（前端）
  getUserProfile() {
    const that = this
    // 使用新的API，获取用户头像、昵称
    wx.getUserProfile({
      desc: '用于完善会员资料', // 声明用途
      success: (res) => {
        console.log('前端获取用户信息成功:', res.userInfo)
        // 调用我们自己的登录云函数
        that.loginToCloud(res.userInfo)
      },
      fail: (err) => {
        console.error('用户拒绝授权或获取信息失败:', err)
        wx.showToast({
          title: '登录失败',
          icon: 'none'
        })
      }
    })
  },

  // 2. 调用云函数进行登录
  async loginToCloud(userInfo) {
    const that = this
    wx.showLoading({
      title: '登录中...',
    })

    try {
      // 调用名为 'login' 的云函数
      const res = await wx.cloud.callFunction({
        name: 'login', // 云函数名称
        config: {
          env: 'cloud1-7gtno1adb354d1a4' // 显式指定你的云环境ID
        },
        data: {
          userInfo: userInfo // 将前端获取的信息传到云端
        }
      })
      wx.hideLoading()

      console.log('云函数login调用成功:', res.result)

      if (res.result) {
        const userData = res.result
        // 更新前端页面数据
        that.setData({
          userInfo: userData
        })
        // 保存到本地存储，实现下次自动登录
        wx.setStorageSync('userInfo', userData)
        // 同步到全局App实例，方便其他页面使用
        app.globalData.userInfo = userData

        wx.showToast({
          title: '登录成功',
          icon: 'success'
        })
      }
    } catch (err) {
      wx.hideLoading()
      console.error('登录云函数调用失败:', err)
      wx.showToast({
        title: '网络开小差了',
        icon: 'none'
      })
    }
  },

  // 退出登录
  onLogout() {
    wx.showModal({
      title: '提示',
      content: '确定要退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          // 清除本地数据和状态
          wx.removeStorageSync('userInfo')
          this.setData({
            userInfo: null
          })
          app.globalData.userInfo = null
          wx.showToast({
            title: '已退出',
            icon: 'success'
          })
        }
      }
    })
  }
})