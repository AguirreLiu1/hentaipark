/**
 * demo.js — 最小可用插件骨架（SOURCE_API v2）
 *
 * 用途：不访问任何外部站点，用静态样例数据证明「索引 → 安装 → 列表 → 详情 → 正文」全链路正常。
 * 换成真实站点时，只需把下面三个方法里的数据来源改成 HTTP 解析，其余结构不用动。
 *
 * 协议要点（docs/SOURCE_API.md）：
 *   feed(keyword?, page, context?)   → { items:[WorkItem], page, totalPages, total, hasNext, cursor? }
 *   search(keyword, page, context?)  → 同上
 *   detail(id, context?)             → WorkItem + { url, description, tags, chapters, ... }
 *   textChapter(id, chapterId)       → { title, paragraphs: [非空字符串] }（禁止 HTML）
 */
const BASE = 'https://example.com/demo';

const WORKS = [
  {
    id: 'demo-1',
    title: '示例作品 · 演示列表与阅读',
    subtitle: 'Demo Works',
    cover: '',
    mediaKind: 'novel',
    language: 'zh',
    category: 'novel',
    authors: ['示例作者'],
    description: '这是一个不联网的样例作品，用于验证插件安装与阅读链路。',
    chapters: [
      { id: 'c1', title: '第一章 开始' },
      { id: 'c2', title: '第二章 继续' }
    ]
  },
  {
    id: 'demo-2',
    title: '示例作品 · 第二章测试',
    subtitle: 'Demo Works',
    cover: '',
    mediaKind: 'novel',
    language: 'zh',
    category: 'novel',
    authors: ['示例作者'],
    description: '第二个样例，用于验证列表分页与多条目展示。',
    chapters: [{ id: 'c1', title: '唯一章节' }]
  }
];

function toItem(w) {
  return {
    id: w.id,
    title: w.title,
    subtitle: w.subtitle,
    cover: w.cover,
    mediaKind: 'novel',
    language: 'zh',
    category: 'novel',
    authors: w.authors
  };
}

const PAGE_SIZE = 20;

const source = {
  async feed(keyword, page = 1) {
    const items = WORKS.map(toItem);
    return { items, page: 1, totalPages: 1, total: items.length, hasNext: false };
  },

  async search(keyword, page = 1) {
    const q = String(keyword || '').trim();
    const hit = WORKS.filter((w) => !q || w.title.includes(q) || w.authors.some((a) => a.includes(q)));
    return {
      items: hit.map(toItem),
      page: 1,
      totalPages: 1,
      total: hit.length,
      hasNext: false
    };
  },

  async detail(id) {
    const w = WORKS.find((x) => x.id === id);
    if (!w) throw new Error('作品不存在: ' + id);
    return {
      ...toItem(w),
      url: `${BASE}/${id}`,
      authors: w.authors,
      description: w.description,
      tags: [{ namespace: 'artist', label: '作者', tags: w.authors.map((n) => ({ name: n })) }],
      chapters: w.chapters,
      related: [],
      relatedSections: []
    };
  },

  async textChapter(id, chapterId) {
    const w = WORKS.find((x) => x.id === id);
    const ch = w?.chapters.find((c) => c.id === chapterId);
    if (!w || !ch) throw new Error('章节不存在');
    return {
      title: ch.title,
      paragraphs: [
        `这是 ${w.title} 的「${ch.title}」。`,
        '本段来自插件内置的静态样例，没有发起任何网络请求。',
        '把这里替换成真实站点的正文解析，就能完成接入。'
      ]
    };
  }
};

export default source;
