const app = getApp();
const summary = require('../../data/summary_data.js');

Page({
  data: {
    version: app.globalData.version,
    kpis: summary.kpis,
    quickEntries: summary.quickEntries,
    areas: summary.areas,
    webBaseUrl: '',
    inputUrl: '',
    isConfigured: false
  },

  onShow() {
    const u = app.globalData.webBaseUrl || '';
    this.setData({
      webBaseUrl: u,
      inputUrl: u.includes('YOUR_GITHUB_USERNAME') ? '' : u,
      isConfigured: Boolean(u && !u.includes('YOUR_GITHUB_USERNAME'))
    });
  },

  onUrlInput(e) {
    this.setData({ inputUrl: e.detail.value });
  },

  saveUrl() {
    const u = (this.data.inputUrl || '').trim();
    if (!/^https?:\/\/.+/i.test(u)) {
      wx.showToast({ title: '请输入有效的 https:// 地址', icon: 'none' });
      return;
    }
    const normalized = u.endsWith('/') || u.endsWith('.html') ? u : (u + '/');
    app.setWebBaseUrl(normalized);
    this.setData({ webBaseUrl: normalized, inputUrl: normalized, isConfigured: true });
    wx.showToast({ title: '在线地址已保存', icon: 'success' });
  },

  openFactory(e) {
    const query = e.currentTarget.dataset.query || 'view=3d&mode=sim3d&preset=plant';
    wx.navigateTo({ url: `/pages/factory/factory?q=${encodeURIComponent(query)}` });
  },

  openArea(e) {
    const { id, explode, preset } = e.currentTarget.dataset;
    let query = 'view=3d&mode=sim3d';
    if (preset) query += `&preset=${preset}`;
    else if (explode) query += `&explode=${explode}`;
    else query += `&preset=${id}`;
    wx.navigateTo({ url: `/pages/factory/factory?q=${encodeURIComponent(query)}` });
  }
});
