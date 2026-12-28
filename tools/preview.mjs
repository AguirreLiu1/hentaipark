#!/usr/bin/env node
/**
 * preview.mjs — 不上 App 也能本地跑插件
 *
 * 原理：App 里的插件是 IIFE + Park.register({...})。这里用 node:vm 造一个最小 Park 桩，
 * 捕获注册对象，然后按 SOURCE_API v2 逐个调用接口并做结构断言。
 *
 * 用法：
 *   node tools/preview.mjs               默认跑 sources/demo.js
 *   node tools/preview.mjs sources/xxx.js
 *
 * 只验证「结构是否合法、是否崩」，不验证解析结果对不对（那要 --live 打真实站点）。
 */
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const file = process.argv[2] || 'demo.js';
const registered = [];

const Park = {
  register(obj) {
    registered.push(obj);
  },
  error(code, message) {
    const err = new Error(message || code);
    err.code = code;
    return err;
  },
  html: {
    parse: () => null,
    text: () => '',
    paragraphs: () => []
  },
  url: {
    site: (src, value) => value,
    parse: (href) => ({ href })
  }
};

const ctx = vm.createContext({ Park, console, URL, setTimeout, clearTimeout });

const code = await readFile(file, 'utf8');
try {
  new vm.Script(code, { filename: file }).runInContext(ctx);
} catch (err) {
  console.error(`✗ 脚本执行失败：${err.message}`);
  process.exit(1);
}

if (!registered.length) {
  console.error('✗ 没有调用 Park.register()，App 不会识别这个脚本');
  process.exit(1);
}

const src = registered[0];
const problems = [];
const check = (ok, msg) => { if (!ok) problems.push(msg); };

for (const f of ['key', 'name', 'version', 'minAppVersion', 'type', 'category']) {
  check(typeof src[f] === 'string' && src[f], `manifest 缺少字符串字段 ${f}`);
}
check(/^\d+\.\d+\.\d+$/.test(String(src.version)), `version "${src.version}" 不是三段数字`);

console.log(`插件：${src.name} (${src.key}) v${src.version} · ${src.type}/${src.category}`);

if (typeof src.feed === 'function') {
  const r = await src.feed('latest', { page: 1 });
  check(Array.isArray(r?.items), 'feed() 没有返回 items 数组');
  const items = r?.items || [];
  console.log(`  feed   → ${items.length} 条`);
  for (const it of items) {
    check(typeof it.id === 'string' && it.id, 'feed item 缺少 id');
    check(typeof it.title === 'string' && it.title, 'feed item 缺少 title');
  }
} else {
  console.log('  feed   → 未实现（跳过）');
}

if (typeof src.search === 'function') {
  const r = await src.search({ keyword: '示例', page: 1 });
  check(Array.isArray(r?.items), 'search() 没有返回 items 数组');
  console.log(`  search → ${(r?.items || []).length} 条`);
} else {
  console.log('  search → 未实现（跳过）');
}

if (typeof src.detail === 'function' && registered[0].feed) {
  const first = (await src.feed('latest', { page: 1 }))?.items?.[0];
  if (first) {
    const d = await src.detail(first.id);
    check(d && d.id === first.id, 'detail() 返回的 id 与入参不一致');
    console.log(`  detail → ${d?.title || '(无标题)'}，章节 ${Array.isArray(d?.chapters) ? d.chapters.length : 'null'}`);
    if (typeof src.textChapter === 'function' && Array.isArray(d?.chapters) && d.chapters.length) {
      const c = await src.textChapter(first.id, d.chapters[0].id);
      check(Array.isArray(c?.paragraphs) && c.paragraphs.length > 0, 'textChapter() 的 paragraphs 必须是非空数组');
      check((c?.paragraphs || []).every((p) => typeof p === 'string' && p.trim() && !/<[a-z]/i.test(p)),
        'textChapter() 的段落必须是非空纯文本、不能含 HTML 标签');
      console.log(`  textChapter → ${c?.title}，${(c?.paragraphs || []).length} 段`);
    }
    if (typeof src.chapter === 'function') {
      const cid = d?.singleChapterId || (Array.isArray(d?.chapters) && d.chapters[0] && d.chapters[0].id) || '';
      const c = await src.chapter(first.id, cid);
      check(Array.isArray(c?.pages) && c.pages.length > 0, 'chapter() 的 pages 必须是非空数组');
      for (const p of c?.pages || []) {
        check(typeof p.url === 'string' && /^https:\/\//i.test(p.url), 'chapter() 的 page.url 必须是 https 地址');
      }
      console.log(`  chapter → ${(c?.pages || []).length} 页，首图 ${(c?.pages || [])[0]?.url || '(无)'}`);
    }
  }
}

// 分区列表：feed 返回 sections 而不是 items
if (typeof src.feed === 'function' && Array.isArray(src.feeds)) {
  for (const f of src.feeds) {
    if (f.key === 'latest') continue;
    try {
      const r = await src.feed(f.key, { page: 1 });
      const ok = Array.isArray(r?.sections) || Array.isArray(r?.items);
      check(ok, `feed("${f.key}") 既没有 items 也没有 sections`);
      const n = Array.isArray(r?.sections) ? r.sections.length : (r?.items || []).length;
      console.log(`  feed[${f.key}] → ${Array.isArray(r?.sections) ? n + ' 个分区' : n + ' 条'}`);
    } catch (err) {
      problems.push(`feed("${f.key}") 抛错：${err.message}`);
    }
  }
}

try {
  await src.detail('__definitely_not_exists__');
  problems.push('detail() 对不存在的 id 没有抛错');
} catch {
  console.log('  detail 异常分支 → 正常抛错');
}

if (problems.length) {
  console.error('\n✗ 结构校验未通过：');
  for (const p of problems) console.error(' - ' + p);
  process.exit(1);
}
console.log('\n✓ 插件结构合法');
