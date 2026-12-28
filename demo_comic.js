/* demo_comic：不联网抓取的样例源，演示「漫画」类插件的完整链路。
 * 列表 → 详情 → 章节 → 图片页。图片是真的（放在本仓库 samples/ 下），
 * 但不抓任何第三方站点，数据全部写死在脚本里。 */
Park.register({
  key: 'demo_comic',
  name: '演示插件·漫画',
  version: '0.5.0',
  minAppVersion: '0.15.6',
  type: 'comic',
  category: 'other',
  color: '#E5355F',
  homepage: 'https://example.com/demo-comic',
  description: '不抓第三方站点的漫画样例，用于验证章节与图片链路',
  domains: ['example.com'],
  network: { mode: 'native', vpnHint: false },
  linkPatterns: ['example\\.com/demo-comic/([A-Za-z0-9_-]+)'],
  idPattern: '^demo-comic-[0-9]+$',
  defaultFeed: 'latest',
  feeds: [
    { key: 'latest', label: '示例列表' },
    { key: 'grouped', label: '分区示例' }
  ],

  // 图片放在本仓库 samples/ 下，用不可变的 tag 地址，避免 @main 的 12 小时缓存
  IMG: 'https://cdn.jsdelivr.net/gh/AguirreLiu1/hentaipark@v0.5.0/samples/',

  WORKS: [
    {
      id: 'demo-comic-1',
      title: '示例漫画 一',
      subtitle: '示例作者',
      description: '两话的样例漫画，每话 3 页，用于验证多章节切换。',
      chapters: [
        { id: 'c1', title: '第 1 话 开始' },
        { id: 'c2', title: '第 2 话 继续' }
      ],
      pageCount: { c1: 3, c2: 2 }
    },
    {
      id: 'demo-comic-2',
      title: '示例漫画 二（单话）',
      subtitle: '示例作者',
      description: '单话作品：detail 返回 chapters: null，用 singleChapterId 指定唯一章节。',
      chapters: null,
      singleChapterId: 'only',
      pageCount: { only: 3 }
    }
  ],

  idValue(value) {
    const id = value && typeof value === 'object' ? String(value.id || value.workId || '') : String(value || '');
    if (!/^demo-comic-[0-9]+$/.test(id)) throw Park.error('NOT_FOUND', '作品编号无效');
    return id;
  },

  workUrl(id) {
    return 'https://example.com/demo-comic/' + id;
  },

  pageUrl(n) {
    return this.IMG + 'page-0' + n + '.png';
  },

  // 列表条目必须带 url：App 用它与 domains 校验归属
  item(w) {
    return {
      id: w.id,
      title: w.title,
      subtitle: w.subtitle,
      cover: this.pageUrl(1),
      coverAspect: 800 / 1200,
      url: this.workUrl(w.id),
      authors: ['示例作者'],
      tags: [],
      uploaded: '',
      mediaKind: 'comic'
    };
  },

  async feed(key, req) {
    const page = Math.max(1, Math.floor(Number((req && req.page) || 1)));
    const list = this.WORKS.map((w) => this.item(w));

    if (key === 'latest') {
      if (page > 1) return { items: [], page, hasNext: false };
      return { items: list, page, hasNext: false };
    }
    // 分区返回：App 按 sections 布局显示，不再读 items
    if (key === 'grouped') {
      if (page > 1) return { sections: [], page, hasNext: false };
      return {
        sections: [
          { title: '多章节作品', items: list.slice(0, 1) },
          { title: '单话作品', items: list.slice(1) }
        ],
        page,
        hasNext: false
      };
    }
    throw Park.error('CONFIG', '未知列表：' + key);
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
    it.chapters = w.chapters; // 单话作品为 null
    if (w.singleChapterId) it.singleChapterId = w.singleChapterId;
    it.tags = [{ namespace: 'tag', label: '标签', tags: [{ name: '示例', keyword: '示例' }] }];
    it.related = [];
    it.relatedSections = [];
    return it;
  },

  async chapter(value, chapterId) {
    const id = this.idValue(value);
    const w = this.WORKS.find((x) => x.id === id);
    if (!w) throw Park.error('NOT_FOUND', '作品不存在');

    const cid = String(chapterId || '').trim() || (w.singleChapterId || (w.chapters && w.chapters[0] && w.chapters[0].id) || '');
    if (w.chapters && !w.chapters.some((c) => c.id === cid)) throw Park.error('NOT_FOUND', '章节不存在');
    if (!w.chapters && cid !== w.singleChapterId) throw Park.error('NOT_FOUND', '章节不存在');

    const n = (w.pageCount && w.pageCount[cid]) || 1;
    const pages = [];
    for (let i = 1; i <= n; i++) {
      pages.push({ url: this.pageUrl(i), width: 800, height: 1200 });
    }
    return { pages };
  }
});
