// app.js
App({
  onLaunch: function () {
    // 初始化全局数据对象，可用于在不同页面间共享数据
    this.globalData = {};

    // 云开发环境初始化
    if (!wx.cloud) {
      // 如果基础库版本低于2.2.3，会提示错误
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
    } else {
      // 初始化云开发，指定你的云环境ID
      wx.cloud.init({
        // 此处填入你从云开发控制台获取的环境ID
        env: 'cloud1-7gtno1adb354d1a4',
        // 记录用户访问，方便在控制台查看用户管理日志
        traceUser: true,
      });
      const db = wx.cloud.database();
      console.log('云开发初始化完成，数据库实例已获取:', db);
    }
  },
});