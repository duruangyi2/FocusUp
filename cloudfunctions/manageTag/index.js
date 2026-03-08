// cloudfunctions/manageTag/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

// 标签管理云函数
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { action, tagData, tagId } = event
  
  console.log('标签管理请求:', { action, tagData, tagId, openid })
  
  try {
    switch (action) {
      case 'create': {
        // 创建标签
        const { name, color } = tagData
        
        if (!name || !name.trim()) {
          throw new Error('标签名称不能为空')
        }
        
        const newTag = {
          _openid: openid,
          name: name.trim(),
          color: color || '#3498db',
          _createTime: new Date()
        }
        
        const result = await db.collection('task_tag').add({
          data: newTag
        })
        
        return {
          success: true,
          tagId: result._id,
          message: '标签创建成功'
        }
      }
      
      case 'update': {
        // 更新标签
        const { _id, name, color } = tagData
        
        if (!_id) {
          throw new Error('标签ID不能为空')
        }
        
        if (!name || !name.trim()) {
          throw new Error('标签名称不能为空')
        }
        
        // 验证标签属于当前用户
        const tagDoc = await db.collection('task_tag').doc(_id).get()
        if (!tagDoc.data || tagDoc.data._openid !== openid) {
          throw new Error('无权操作此标签')
        }
        
        const updateData = {
          name: name.trim(),
          _updateTime: new Date()
        }
        
        if (color) {
          updateData.color = color
        }
        
        await db.collection('task_tag').doc(_id).update({
          data: updateData
        })
        
        return {
          success: true,
          message: '标签更新成功'
        }
      }
      
      case 'delete': {
        // 删除标签
        if (!tagId) {
          throw new Error('标签ID不能为空')
        }
        
        // 验证标签属于当前用户
        const tagDoc = await db.collection('task_tag').doc(tagId).get()
        if (!tagDoc.data || tagDoc.data._openid !== openid) {
          throw new Error('无权操作此标签')
        }
        
        // 删除标签
        await db.collection('task_tag').doc(tagId).remove()
        
        return {
          success: true,
          message: '标签删除成功'
        }
      }
      
      default:
        throw new Error('未知的操作类型')
    }
  } catch (err) {
    console.error('标签操作失败:', err)
    return {
      success: false,
      error: err.message
    }
  }
}