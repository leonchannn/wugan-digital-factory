const summary = require('../../data/summary_data.js');

Page({
  data: {
    tab: 'tanks',
    keyword: '',
    filteredTanks: summary.tanks,
    filteredInterlocks: summary.interlocks,
    filteredAreas: summary.areas
  },

  setTab(e) {
    this.setData({ tab: e.currentTarget.dataset.tab });
  },

  onSearch(e) {
    const q = (e.detail.value || '').trim().toLowerCase();
    const match = (obj) => !q || Object.values(obj).some(v => String(v).toLowerCase().includes(q));
    this.setData({
      keyword: e.detail.value,
      filteredTanks: summary.tanks.filter(match),
      filteredInterlocks: summary.interlocks.filter(match),
      filteredAreas: summary.areas.filter(match)
    });
  },

  openTank3d() {
    wx.navigateTo({ url: `/pages/factory/factory?q=${encodeURIComponent('view=3d&mode=sim3d&preset=tankDetail')}` });
  },

  openArea3d(e) {
    const { id, explode, preset } = e.currentTarget.dataset;
    let q = 'view=3d&mode=sim3d';
    if (preset) q += `&preset=${preset}`;
    else if (explode) q += `&explode=${explode}`;
    else q += `&preset=${id}`;
    wx.navigateTo({ url: `/pages/factory/factory?q=${encodeURIComponent(q)}` });
  }
});
