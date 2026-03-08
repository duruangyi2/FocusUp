// cloudfunctions/login/index.js
// 云函数入口文件
const cloud = require('wx-server-sdk')

// 初始化云环境，这里会自动使用当前云环境
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

// 获取数据库引用
const db = cloud.database()

// 云函数入口函数
exports.main = async (event, context) => {
  // event 对象包含调用云函数时前端传递的参数
  const wxContext = cloud.getWXContext()
  const { avatarUrl, nickName } = event.userInfo // 从前端传入的用户信息

  // 用户唯一标识，非常重要！
  const openid = wxContext.OPENID // 微信用户在当前小程序的唯一ID

  console.log('正在处理用户登录，openid:', openid)

  // 1. 构建要存入数据库的用户记录
  const userRecord = {
    _id: openid, // 我们直接用 openid 作为数据库记录的 _id，方便查询且唯一
    avatarUrl: avatarUrl,
    nickName: nickName,
    // 可以添加其他字段，如 createTime
    _createTime: new Date(), // 使用自定义字段记录创建时间，避免与系统字段冲突
    _updateTime: new Date()
  }

  // 2. 操作数据库：查询用户是否存在，不存在则创建，存在则更新（主要更新头像昵称）
  try {
    const userCollection = db.collection('user')
    
    // 先尝试查询用户是否存在
    try {
      const queryRes = await userCollection.doc(openid).get()
      
      if (queryRes.data) {
        // 用户已存在，更新其头像和昵称（用户可能换了头像或昵称）
        console.log('更新现有用户信息')
        await userCollection.doc(openid).update({
          data: {
            avatarUrl: avatarUrl,
            nickName: nickName,
            _updateTime: new Date()
          }
        })
        // 从已存在的记录中获取创建时间，避免覆盖
        userRecord._createTime = queryRes.data._createTime || new Date()
      }
    } catch (queryErr) {
      // 查询失败，通常是因为文档不存在，我们将创建新用户
      if (queryErr.errCode === -1) { // 文档不存在的错误码
        console.log('创建新用户记录')
        await userCollection.add({
          data: userRecord
        })
      } else {
        throw queryErr // 其他错误则抛出
      }
    }

    // 3. 返回用户信息给前端
    return {
      openid: openid,
      ...userRecord, // 展开用户记录
      message: '登录成功'
    }

  } catch (err) {
    console.error('数据库操作失败:', err)
    // 抛出错误，前端会捕获到
    throw new Error(`登录失败: ${err.errMsg || '数据库错误'}`)
  }
}