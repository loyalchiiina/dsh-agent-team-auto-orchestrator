#!/usr/bin/env node
// law-metrics.mjs —— 打印注入词模板（LAW_TEXT_TEMPLATE）的当前口径。
//
// 用途：README「注入的编排方法论」一节的数值表必须与模板实际内容一致。
// 改过模板后重跑本脚本，把输出抄回 README，避免散文算式随模板漂移。
//
// 用法：node scripts/law-metrics.mjs [--json]
//
// 只做文本解析，不 import lib/index.js（避免拉起 cordis 运行时依赖）。

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const file = path.join(root, "lib", "index.js");
const src = fs.readFileSync(file, "utf8");

const startTag = "var LAW_TEXT_TEMPLATE = [";
const start = src.indexOf(startTag);
if (start < 0) {
  console.error("[law-metrics] 找不到 " + startTag);
  process.exit(1);
}
const joinIdx = src.indexOf('].join("\\n")', start);
if (joinIdx < 0) {
  console.error('[law-metrics] 找不到 ].join("\\n")');
  process.exit(1);
}

const body = src.slice(start + startTag.length, joinIdx);
let arr;
try {
  arr = JSON.parse("[" + body.replace(/,\s*$/, "") + "]");
} catch (e) {
  console.error("[law-metrics] 模板数组解析失败：" + e.message);
  process.exit(1);
}

const tpl = arr.join("\n");
const count = (re) => (tpl.match(re) || []).length;
const routes = count(/@@ROUTES@@/g);
const maxpar = count(/@@MAXPAR@@/g);
const mindisp = count(/@@MINDISP@@/g);
const sections = arr.filter((s) => /^[〇一二三四五六七八九十]+ /.test(s));

const out = {
  file: path.relative(root, file).replace(/\\/g, "/"),
  elements: arr.length,
  chars: tpl.length,
  codePoints: [...tpl].length,
  lines: tpl.split("\n").length,
  utf8Bytes: Buffer.byteLength(tpl, "utf8"),
  placeholders: { ROUTES: routes, MAXPAR: maxpar, MINDISP: mindisp, otherAts: count(/@@[A-Za-z_]+@@/g) - routes - maxpar - mindisp },
  sections: { count: sections.length, names: sections },
  // 把 @@ROUTES@@ 换成空串后的长度，仅作基线；真实 textLength = 基线 + 本机路由行长度
  lengthWithoutRoutes: tpl.split("@@ROUTES@@").join("").split("@@MAXPAR@@").join("10").split("@@MINDISP@@").join("2").length,
};

if (process.argv.includes("--json")) {
  console.log(JSON.stringify(out, null, 2));
} else {
  console.log("[law-metrics] " + out.file);
  console.log("  元素数         : " + out.elements);
  console.log("  模板本体       : " + out.chars + " 字符 / " + out.codePoints + " 码点 / " + out.utf8Bytes + " UTF-8 字节 / " + out.lines + " 行");
  console.log("  占位符         : @@ROUTES@@ ×" + routes + "、@@MAXPAR@@ ×" + maxpar + "、@@MINDISP@@ ×" + mindisp + "（其它 @@ ×" + out.placeholders.otherAts + "）");
  console.log("  节数           : " + out.sections.count);
  for (const s of out.sections.names) console.log("    - " + s);
  console.log("  无路由行基线   : " + out.lengthWithoutRoutes + " 字符（真实 textLength = 基线 + 本机 presetRoutes 拼出的路由行长度）");
}
