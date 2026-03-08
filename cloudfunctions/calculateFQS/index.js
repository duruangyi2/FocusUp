// cloudfunctions/calculateFQS/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

// 专注质量评分计算函数
function calculateFQS(session) {
  const { 
    plannedDuration,      // 计划时长（分钟）
    effectiveDuration,    // 有效专注时长（分钟）
    interruptCount,       // 中断次数
    interruptDuration     // 中断总时长（分钟）
  } = session
  
  // 确保数值有效
  const Dp = Math.max(1, plannedDuration)  // 防止除零
  const De = Math.min(effectiveDuration, Dp)  // 有效时长不超过计划时长
  const Ic = Math.max(0, interruptCount)
  const Id = Math.max(0, interruptDuration)
  
  // 计算三个部分
  // 1. 效率部分 (权重0.4)
  const efficiencyPart = 0.4 * (De / Dp)
  
  // 2. 中断次数部分 (权重0.3)
  const interruptCountPart = 0.3 * Math.max(0, 1 - (Ic / 5))
  
  // 3. 中断时长部分 (权重0.3)
  const interruptDurationPart = 0.3 * Math.max(0, 1 - (Id / Dp))
  
  // 计算总分
  const fqs = 100 * (efficiencyPart + interruptCountPart + interruptDurationPart)
  
  // 四舍五入保留两位小数
  return Math.round(fqs * 100) / 100
}

// 云函数入口
exports.main = async (event, context) => {
  const { session } = event
  
  try {
    if (!session) {
      throw new Error('缺少session参数')
    }
    
    const fqs = calculateFQS(session)
    
    // 根据FQS评分确定质量等级
    let qualityLevel = ''
    let suggestion = ''
    
    if (fqs >= 90) {
      qualityLevel = '优秀'
      suggestion = '你的专注质量非常高，继续保持！'
    } else if (fqs >= 80) {
      qualityLevel = '良好'
      suggestion = '专注质量不错，可以尝试减少中断'
    } else if (fqs >= 70) {
      qualityLevel = '一般'
      suggestion = '专注质量有提升空间，注意减少中断'
    } else if (fqs >= 60) {
      qualityLevel = '及格'
      suggestion = '需要改进专注习惯，尽量减少中断'
    } else {
      qualityLevel = '需努力'
      suggestion = '专注质量较低，建议重新规划专注时间'
    }
    
    return {
      success: true,
      data: {
        fqs,
        qualityLevel,
        suggestion,
        breakdown: {
          efficiency: Math.round((session.effectiveDuration / session.plannedDuration) * 100),
          interruptCount: session.interruptCount,
          interruptDuration: session.interruptDuration
        }
      }
    }
    
  } catch (err) {
    console.error('计算FQS失败:', err)
    return {
      success: false,
      error: err.message
    }
  }
}