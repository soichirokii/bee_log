// テスト用の読み込みフック。src の .ts / .tsx をそのまま node で読めるようにする。
// - "@/〇〇" を src/〇〇 に読み替える（tsconfig の paths と同じ）
// - 拡張子なしの相対 import を .tsx / .ts に解決する
// - .ts / .tsx を TypeScript（devDependencies にあるもの）で JavaScript に変換する（型チェックはしない。型は tsc で見る）
// 使い方：register(new URL("./tsx-loader.mjs", import.meta.url)) してから、テストを動的 import する
import { readFile } from "node:fs/promises";
import { statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const SRC_URL = new URL("../src/", import.meta.url);
const CANDIDATE_SUFFIXES = ["", ".tsx", ".ts", "/index.tsx", "/index.ts"];

function findFile(baseHref) {
  for (const suffix of CANDIDATE_SUFFIXES) {
    const url = new URL(baseHref + suffix);
    try {
      if (statSync(fileURLToPath(url)).isFile()) return url.href;
    } catch {
      // 次の候補へ
    }
  }
  return null;
}

const isTypeScript = (url) => /\.tsx?$/.test(url) && url.startsWith("file:") && !url.includes("/node_modules/");

export async function resolve(specifier, context, next) {
  if (specifier.startsWith("@/")) {
    const hit = findFile(new URL(specifier.slice(2), SRC_URL).href);
    if (hit) return { url: hit, shortCircuit: true };
  }
  if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL && isTypeScript(context.parentURL)) {
    const hit = findFile(new URL(specifier, context.parentURL).href);
    if (hit) return { url: hit, shortCircuit: true };
  }
  return next(specifier, context);
}

export async function load(url, context, next) {
  if (!isTypeScript(url)) return next(url, context);
  const fileName = fileURLToPath(url);
  const { outputText } = ts.transpileModule(await readFile(fileName, "utf8"), {
    fileName,
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  });
  return { format: "module", source: outputText, shortCircuit: true };
}
