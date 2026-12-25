const config = require('./config.js');

App({
  globalData: {
    webBaseUrl: config.DEFAULT_WEB_URL,
    version: config.APP_VERSION
  },
  onLaunch() {
    try {
      const saved = wx.getStorageSync('wugan_web_url');
      if (saved && /^https?:\/\//i.test(saved)) {
        this.globalData.webBaseUrl = saved;
      }
    } catch (_) {}
  },
  setWebBaseUrl(url) {
    const clean = (url || '').trim();
    this.globalData.webBaseUrl = clean;
    try { wx.setStorageSync('wugan_web_url', clean); } catch (_) {}
  }
});
