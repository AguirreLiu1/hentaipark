(function () {
  /**
   * demo.js — 最小可用插件（HentaiPark SOURCE_API v2）
   *
   * 不访问任何外部站点，用静态样例数据证明「索引 → 安装 → 列表 → 详情 → 正文」全链路。
   * 接入真实站点时，只把下面各方法里取数据的那几行换成 HTTP 解析即可。
   *
   * 运行形态：IIFE + Park.register({...})
   *   Park.register  注册插件与 manifest
   *   Park.error     抛结构化错误，code 如 NOT_FOUND / PARSE
   *   Park.html      html.parse / html.text 等纯文本提取工具
   */
  const WORKS = [
    {
      id: 'demo-1',
      title: '示例作品 一',
      subtitle: 'Demo Works',
      description: '不联网的样例作品，用于验证插件安装与阅读链路。',
      authors: ['示例作者'],
      chapters: [
        { id: 'c1', title: '第一章 开始' },
        { id: 'c2', title: '第二章 继续' }
      ]
    },
    {
      id: 'demo-2',
      title: '示例作品 二',
      subtitle: 'Demo Works',
      description: '第二个样例，用于验证多条目与详情跳转。',
      authors: ['示例作者'],
      chapters: [{ id: 'c1', title: '唯一章节' }]
    }
  ];

  function toItem(w) {
    return {
      id: w.id,
      title: w.title,
      subtitle: w.subtitle,
      cover: '',
      mediaKind: 'novel',
      language: 'zh',
      category: 'novel',
      authors: w.authors
    };
  }

  // detail() 的入参可能是字符串 id，也可能是 {id} 对象，统一取 id
  function idOf(value) {
    if (value && typeof value === 'object') return String(value.id || value.workId || '');
    return String(value || '');
  }

  Park.register({
    key: 'demo',
    name: '演示插件',
    version: '0.2.1',
    minAppVersion: '0.15.6',
    type: 'novel',
    category: 'novel',
    language: 'zh',
    color: '#4A90D9',
    homepage: 'https://example.com/demo',
    description: '不联网的样例插件，用于验证索引、安装与阅读链路',
    domains: ['example.com'],
    network: { mode: 'native' },
    defaultFeed: 'latest',
    feeds: [{ key: 'latest', label: '示例列表' }],

    async feed(key, req) {
      const items = WORKS.map(toItem);
      return { items, page: 1, hasNext: false };
    },

    async search(req) {
      const q = String((req && req.keyword) || '').trim();
      const page = Math.max(1, Math.floor(Number((req && req.page) || 1)));
      const hit = WORKS.filter((w) => !q || w.title.includes(q) || w.authors.some((a) => a.includes(q)));
      return { items: hit.map(toItem), page, hasNext: false };
    },

    async detail(value) {
      const id = idOf(value);
      const w = WORKS.find((x) => x.id === id);
      if (!w) throw Park.error('NOT_FOUND', '作品不存在: ' + id);
      return Object.assign(toItem(w), {
        url: 'https://example.com/demo/' + w.id,
        authors: w.authors,
        description: w.description,
        tags: [],
        chapters: w.chapters,
        related: [],
        relatedSections: []
      });
    },

    async textChapter(value, chapterId) {
      const id = idOf(value);
      const w = WORKS.find((x) => x.id === id);
      const ch = w && w.chapters.find((c) => c.id === String(chapterId || ''));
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
})();
