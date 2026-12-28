#!/usr/bin/env node
/**
 * verify.mjs — 校验 index.json 与站点脚本
 *
 * 用法：
 *   node tools/verify.mjs                 只做静态检查（索引完整性 + sha256 一致性）
 *   node tools/verify.mjs --live \
 *     --base=https://cdn.jsdelivr.net/gh/AguirreLiu1/hentaipark@main/ \
 *                                         再发真实请求，验证 CDN 上取到的文件与索引一致
 *
 * 任何一项失败都会以退出码 1 结束，方便挂到 CI 里。
 */
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';

const ROOT = process.cwd();
const args = process.argv.slice(2);
const LIVE = args.includes('--live');
const baseArg = args.find((a) => a.startsWith('--base='));
const BASE = baseArg ? baseArg.slice('--base='.length).replace(/\/?$/, '/') : null;
const SEMVER = /^\d+\.\d+\.\d+$/;
const REQUIRED = ['key', 'name', 'version', 'minAppVersion', 'type', 'category', 'file', 'sha256'];

const errors = [];
const fail = (msg) => errors.push(msg);

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

async function staticCheck(index) {
  if (index.apiVersion !== 2) fail(`index.apiVersion 应为 2，实际 ${index.apiVersion}`);
  if (!index.name) fail('index.name 为空');
  if (!Array.isArray(index.sources)) return fail('index.sources 不是数组');

  const keys = new Set();
  const files = new Set();
  for (const s of index.sources) {
    const label = s.key || '(无 key)';
    for (const f of REQUIRED) {
      if (s[f] === undefined || s[f] === null || s[f] === '') fail(`${label}: 缺少字段 ${f}`);
    }
    if (s.apiVersion !== 2) fail(`${label}: apiVersion 应为 2`);
    if (!SEMVER.test(String(s.version))) fail(`${label}: version "${s.version}" 不是三段数字`);
    if (keys.has(s.key)) fail(`${label}: key 重复`);
    if (files.has(s.file)) fail(`${label}: file 重复 (${s.file})`);
    keys.add(s.key);
    files.add(s.file);

    let buf;
    try {
      buf = await readFile(path.join(ROOT, s.file));
    } catch {
      fail(`${label}: 文件不存在 ${s.file}`);
      continue;
    }
    const actual = sha256(buf);
    if (actual !== s.sha256) {
      fail(`${label}: sha256 不一致\n    索引 ${s.sha256}\n    实际 ${actual}\n    修法：node tools/make-index.mjs`);
    }
  }
  console.log(`静态检查：${index.sources.length} 个条目`);
}

async function liveCheck(index) {
  const miss = [];
  const fetched = await (await fetch(BASE + 'index.json', { cache: 'no-store' })).text();
  let remote;
  try {
    remote = JSON.parse(fetched);
  } catch {
    fail(`CDN 上的 index.json 不是合法 JSON（可能是 404 页面）：${BASE}index.json`);
    return;
  }
  console.log(`CDN index.json：${remote.sources?.length ?? 0} 个条目`);

  const remoteByKey = new Map((remote.sources || []).map((s) => [s.key, s]));
  for (const s of index.sources) {
    const r = remoteByKey.get(s.key);
    if (!r) {
      miss.push(s.key);
      continue;
    }
    if (r.sha256 !== s.sha256) fail(`${s.key}: CDN 版本落后（远端 sha256 与本地不一致），需要 purge 缓存`);
    const res = await fetch(BASE + s.file, { cache: 'no-store' });
    if (!res.ok) {
      fail(`${s.key}: ${s.file} 返回 HTTP ${res.status}`);
      continue;
    }
    const actual = sha256(Buffer.from(await res.arrayBuffer()));
    if (actual !== s.sha256) fail(`${s.key}: CDN 上的脚本 sha256 与索引不一致`);
    console.log(`  ✓ ${s.key}`);
  }
  if (miss.length) fail(`CDN 索引缺少条目：${miss.join(', ')}`);
}

async function main() {
  const index = JSON.parse(await readFile(path.join(ROOT, 'index.json'), 'utf8'));
  await staticCheck(index);

  if (LIVE) {
    if (!BASE) {
      fail('--live 需要同时提供 --base=https://cdn.jsdelivr.net/gh/<账号>/<仓库>@main/');
    } else {
      await liveCheck(index);
    }
  }

  if (errors.length) {
    console.error(`\n✗ 校验失败，共 ${errors.length} 项：`);
    for (const e of errors) console.error(' - ' + e);
    process.exit(1);
  }
  console.log('\n✓ 全部通过');
}

main().catch((err) => {
  console.error('异常：' + err.message);
  process.exit(1);
});
