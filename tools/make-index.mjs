#!/usr/bin/env node
/**
 * make-index.mjs — 重新计算 index.json
 *
 * 作用：
 *   1. 扫描仓库根目录与 sources/ 下的所有 .js 站点脚本
 *   2. 为 index.json 中缺失的脚本补一条默认条目（key = 文件名去后缀）
 *   3. 重算每个条目的 sha256，校验 version 必须是三段数字
 *   4. 按 key 排序后写回 index.json
 *
 * 用法：node tools/make-index.mjs
 * 约定：改了脚本必须同时升 version，否则 App 端会认为没有更新。
 */
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';

const ROOT = process.cwd();
const INDEX_FILE = path.join(ROOT, 'index.json');
const SCAN_DIRS = ['.', 'sources'];
const SKIP_DIRS = new Set(['tools', 'node_modules', '.git', '.github']);
const SEMVER = /^\d+\.\d+\.\d+$/;

async function collectScripts() {
  const found = [];
  for (const dir of SCAN_DIRS) {
    const abs = path.join(ROOT, dir);
    let entries;
    try {
      entries = await readdir(abs, { withFileTypes: true });
    } catch {
      continue; // 目录不存在就跳过
    }
    for (const e of entries) {
      if (e.isDirectory()) continue;
      if (!e.name.endsWith('.js')) continue;
      const rel = dir === '.' ? e.name : `${dir}/${e.name}`;
      found.push(rel.replace(/\\/g, '/'));
    }
  }
  return found.sort();
}

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

function defaultEntry(file) {
  const key = path.basename(file, '.js').toLowerCase();
  return {
    key,
    name: key,
    version: '0.1.0',
    minAppVersion: '0.15.6',
    type: 'comic',
    category: 'other',
    description: '',
    file,
    apiVersion: 2,
    sha256: ''
  };
}

async function main() {
  const raw = JSON.parse(await readFile(INDEX_FILE, 'utf8'));
  if (raw.apiVersion !== 2) throw new Error('index.json 的 apiVersion 必须为 2');
  if (!Array.isArray(raw.sources)) throw new Error('index.json 的 sources 必须是数组');

  const scripts = await collectScripts();
  const byFile = new Map(raw.sources.map((s) => [s.file, s]));
  let added = 0;

  for (const file of scripts) {
    if (!byFile.has(file)) {
      const entry = defaultEntry(file);
      byFile.set(file, entry);
      added++;
      console.log(`+ 新增条目 ${entry.key} -> ${file}`);
    }
  }

  // 清理指向已不存在文件的条目
  for (const file of [...byFile.keys()]) {
    if (!scripts.includes(file)) {
      console.warn(`- 移除失效条目 ${byFile.get(file).key}（文件不存在：${file}）`);
      byFile.delete(file);
    }
  }

  const out = [];
  const seenKey = new Set();
  for (const file of scripts) {
    const entry = byFile.get(file);
    if (!SEMVER.test(entry.version)) {
      throw new Error(`${entry.key} 的 version "${entry.version}" 不是三段数字，例如 0.1.0`);
    }
    if (seenKey.has(entry.key)) throw new Error(`key 重复：${entry.key}`);
    seenKey.add(entry.key);

    const buf = await readFile(path.join(ROOT, file));
    entry.sha256 = sha256(buf);
    entry.file = file;
    entry.apiVersion = 2;
    // 字段顺序固定，diff 才干净
    out.push({
      key: entry.key,
      name: entry.name,
      version: entry.version,
      minAppVersion: entry.minAppVersion,
      type: entry.type,
      category: entry.category,
      description: entry.description,
      file: entry.file,
      apiVersion: entry.apiVersion,
      sha256: entry.sha256
    });
  }

  out.sort((a, b) => a.key.localeCompare(b.key));
  const next = { name: raw.name, apiVersion: 2, sources: out };
  await writeFile(INDEX_FILE, JSON.stringify(next, null, 2) + '\n', 'utf8');

  console.log(`完成：${out.length} 个条目（新增 ${added}），已写入 index.json`);
  console.log('下一步：node tools/verify.mjs  然后 git add . && git commit && git push');
}

main().catch((err) => {
  console.error('失败：' + err.message);
  process.exit(1);
});
