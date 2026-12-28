/* demo：不联网的样例源，用于验证索引、安装与阅读链路。 */
Park.register({
  key: 'demo_novel',
  name: '演示插件',
  version: '0.4.0',
  minAppVersion: '0.15.6',
  type: 'novel',
  category: 'novel',
  language: 'zh',
  color: '#4A90D9',
  homepage: 'https://example.com/demo',
  description: '不联网的样例插件，用于验证索引、安装与阅读链路',
  domains: ['example.com'],
  network: { mode: 'native', vpnHint: true },
  linkPatterns: ['example\\.com/demo/([A-Za-z0-9_-]+)'],
  idPattern: '^demo-[0-9]+$',
  defaultFeed: 'latest',
  feeds: [{ key: 'latest', label: '示例列表' }],
  BASE: 'https://example.com/demo',

  WORKS: [
    {
      id: 'demo-1',
      title: '示例作品 一',
      subtitle: '示例作者',
      description: '不联网的样例作品，用于验证插件安装与阅读链路。',
      chapters: [
        { id: 'c1', title: '第一章 开始' },
        { id: 'c2', title: '第二章 继续' }
      ]
    },
    {
      id: 'demo-2',
      title: '示例作品 二',
      subtitle: '示例作者',
      description: '第二个样例，用于验证多条目与详情跳转。',
      chapters: [{ id: 'c1', title: '唯一章节' }]
    }
  ],

  idValue(value) {
    const id = value && typeof value === 'object' ? String(value.id || value.workId || '') : String(value || '');
    if (!/^demo-[0-9]+$/.test(id)) throw Park.error('NOT_FOUND', '作品编号无效');
    return id;
  },

  workUrl(id) {
    return this.BASE + '/' + id;
  },

  // 列表条目必须带 url：App 用它与 domains 校验归属，缺失的条目会被丢弃
  item(w) {
    return {
      id: w.id,
      title: w.title,
      subtitle: w.subtitle,
      cover: '',
      url: this.workUrl(w.id),
      authors: [w.subtitle],
      tags: [],
      uploaded: '',
      mediaKind: 'novel',
      language: 'zh'
    };
  },

  async feed(key, req) {
    if (key !== 'latest') throw Park.error('CONFIG', '未知列表');
    const page = Math.max(1, Math.floor(Number((req && req.page) || 1)));
    if (page > 1) return { items: [], page, hasNext: false };
    return { items: this.WORKS.map((w) => this.item(w)), page, hasNext: false };
  },

  async search(req) {
    const q = String((req && req.keyword) || '').trim();
    const page = Math.max(1, Math.floor(Number((req && req.page) || 1)));
    const hit = this.WORKS.filter((w) => !q || w.title.indexOf(q) >= 0 || w.subtitle.indexOf(q) >= 0);
    return { items: page > 1 ? [] : hit.map((w) => this.item(w)), page, hasNext: false };
  },

  async detail(value) {
    const id = this.idValue(value);
    const w = this.WORKS.find((x) => x.id === id);
    if (!w) throw Park.error('NOT_FOUND', '作品不存在');
    const it = this.item(w);
    it.description = w.description;
    it.chapters = w.chapters;
    it.related = [];
    it.relatedSections = [];
    return it;
  },

  async textChapter(value, chapterId) {
    const id = this.idValue(value);
    const w = this.WORKS.find((x) => x.id === id);
    if (!w) throw Park.error('NOT_FOUND', '作品不存在');
    const cid = String(chapterId || '').trim() || (w.chapters[0] && w.chapters[0].id) || '';
    const ch = w.chapters.find((c) => c.id === cid);
    if (!ch) throw Park.error('NOT_FOUND', '章节不存在');
    return {
      title: ch.title,
      paragraphs: [
        '这是 ' + w.title + ' 的「' + ch.title + '」。',
        '本段来自插件内置的静态样例，没有发起任何网络请求。',
        '把这里换成真实站点的正文解析，即可完成接入。'
      ]
    };
  }
});
