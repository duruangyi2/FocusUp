// pages/tags/tags.js
const app = getApp()

Page({
  data: {
    tags: [],  // 标签列表
    tagName: '',  // 表单中的标签名称
    selectedColorIndex: 0,  // 选中的颜色索引
    editingTagId: null,  // 正在编辑的标签ID
    isEditing: false,  // 是否处于编辑模式
    
    // 颜色选项
    colorOptions: [
      '#3498db', '#2ecc71', '#e74c3c', '#f39c12',
      '#9b59b6', '#1abc9c', '#e67e22', '#34495e',
      '#d35400', '#c0392b', '#16a085', '#8e44ad'
    ]
  },

  onLoad: function () {
    this.loadTags()
  },

  // 加载标签列表
  loadTags: function () {
    const db = wx.cloud.database()
    const userInfo = wx.getStorageSync('userInfo')
    
    if (!userInfo || !userInfo.openid) {
      wx.showToast({
        title: '请先登录',
        icon: 'none'
      })
      return
    }
    
    wx.showLoading({ title: '加载中...' })
    
    db.collection('task_tag')
      .where({ _openid: userInfo.openid })
      .orderBy('_createTime', 'desc')
      .get()
      .then(res => {
        wx.hideLoading()
        console.log('标签加载成功:', res.data)
        this.setData({ tags: res.data })
      })
      .catch(err => {
        wx.hideLoading()
        console.error('标签加载失败:', err)
        wx.showToast({
          title: '加载失败',
          icon: 'none'
        })
      })
  },

  // 输入标签名称
  onTagNameChange: function (e) {
    this.setData({ tagName: e.detail.value })
  },

  // 选择颜色
  onColorSelect: function (e) {
    const index = e.currentTarget.dataset.index
    this.setData({ selectedColorIndex: index })
  },

  // 创建标签
  onCreateTag: function () {
    const { tagName, selectedColorIndex, colorOptions } = this.data
    
    if (!tagName.trim()) {
      wx.showToast({
        title: '请输入标签名称',
        icon: 'none'
      })
      return
    }
    
    const tagData = {
      name: tagName.trim(),
      color: colorOptions[selectedColorIndex]
    }
    
    wx.showLoading({ title: '创建中...' })
    
    // 调用云函数创建标签
    wx.cloud.callFunction({
      name: 'manageTag',
      data: {
        action: 'create',
        tagData: tagData
      }
    })
    .then(res => {
      wx.hideLoading()
      console.log('标签创建成功:', res.result)
      
      wx.showToast({
        title: '创建成功',
        icon: 'success'
      })
      
      // 清空表单
      this.setData({
        tagName: '',
        selectedColorIndex: 0
      })
      
      // 重新加载标签列表
      this.loadTags()
    })
    .catch(err => {
      wx.hideLoading()
      console.error('标签创建失败:', err)
      wx.showToast({
        title: '创建失败',
        icon: 'none'
      })
    })
  },

  // 编辑标签
  onEditTag: function (e) {
    const index = e.currentTarget.dataset.index
    const tag = this.data.tags[index]
    
    // 找到颜色索引
    const colorIndex = this.data.colorOptions.findIndex(
      color => color === tag.color
    ) || 0
    
    this.setData({
      tagName: tag.name,
      selectedColorIndex: colorIndex,
      editingTagId: tag._id,
      isEditing: true
    })
  },

  // 更新标签
  onUpdateTag: function () {
    const { tagName, selectedColorIndex, colorOptions, editingTagId } = this.data
    
    if (!tagName.trim()) {
      wx.showToast({
        title: '请输入标签名称',
        icon: 'none'
      })
      return
    }
    
    const tagData = {
      _id: editingTagId,
      name: tagName.trim(),
      color: colorOptions[selectedColorIndex]
    }
    
    wx.showLoading({ title: '更新中...' })
    
    wx.cloud.callFunction({
      name: 'manageTag',
      data: {
        action: 'update',
        tagData: tagData
      }
    })
    .then(res => {
      wx.hideLoading()
      console.log('标签更新成功:', res.result)
      
      wx.showToast({
        title: '更新成功',
        icon: 'success'
      })
      
      // 重置表单
      this.setData({
        tagName: '',
        selectedColorIndex: 0,
        editingTagId: null,
        isEditing: false
      })
      
      // 重新加载标签列表
      this.loadTags()
    })
    .catch(err => {
      wx.hideLoading()
      console.error('标签更新失败:', err)
      wx.showToast({
        title: '更新失败',
        icon: 'none'
      })
    })
  },

  // 删除标签
  onDeleteTag: function (e) {
    const tagId = e.currentTarget.dataset.id
    const tag = this.data.tags.find(t => t._id === tagId)
    
    if (!tag) return
    
    wx.showModal({
      title: '确认删除',
      content: `确定要删除标签 "${tag.name}" 吗？`,
      success: (res) => {
        if (res.confirm) {
          this.deleteTag(tagId)
        }
      }
    })
  },

  deleteTag: function (tagId) {
    wx.showLoading({ title: '删除中...' })
    
    wx.cloud.callFunction({
      name: 'manageTag',
      data: {
        action: 'delete',
        tagId: tagId
      }
    })
    .then(res => {
      wx.hideLoading()
      console.log('标签删除成功:', res.result)
      
      wx.showToast({
        title: '删除成功',
        icon: 'success'
      })
      
      // 重新加载标签列表
      this.loadTags()
    })
    .catch(err => {
      wx.hideLoading()
      console.error('标签删除失败:', err)
      wx.showToast({
        title: '删除失败',
        icon: 'none'
      })
    })
  },

  // 取消编辑
  onCancelEdit: function () {
    this.setData({
      tagName: '',
      selectedColorIndex: 0,
      editingTagId: null,
      isEditing: false
    })
  }
})