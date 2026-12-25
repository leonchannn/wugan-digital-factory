const app = getApp();

Page({
  data: {
    ready: false,
    fullUrl: '',
    query: '',
    inputUrl: ''
  },

  onLoad(options) {
    const q = options.q ? decodeURIComponent(options.q) : 'view=3d&mode=sim3d&preset=plant';
    this.setData({ query: q });
    this.buildUrl(q);
  },

  buildUrl(q) {
    const base = app.globalData.webBaseUrl || '';
    if (!base || base.includes('YOUR_GITHUB_USERNAME')) {
      this.setData({ ready: false });
      return;
    }
    const sep = base.includes('?') ? '&' : '?';
    this.setData({ ready: true, fullUrl: q ? `${base}${sep}${q}` : base });
  },

  onInput(e) {
    this.setData({ inputUrl: e.detail.value });
  },

  saveAndLaunch() {
    const u = (this.data.inputUrl || '').trim();
    if (!/^https?:\/\/.+/i.test(u)) {
      wx.showToast({ title: '请输入有效的 https:// 地址', icon: 'none' });
      return;
    }
    const normalized = u.endsWith('/') || u.endsWith('.html') ? u : (u + '/');
    app.setWebBaseUrl(normalized);
    this.buildUrl(this.data.query);
  },

  onWebError() {
    wx.showModal({
      title: '页面加载受限',
      content: '请确认已在微信开发者工具勾选「不校验合法域名」，或在微信公众平台将 GitHub Pages / 自定义域名加入业务域名。',
      showCancel: false
    });
  },

  goBack() {
    wx.navigateBack();
  }
});
