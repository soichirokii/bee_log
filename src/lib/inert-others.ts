// keep の祖先をたどり、keep を含まない兄弟をすべて inert にする（モーダル中の背景を操作・読み上げ対象から外す）
export function inertOthers(keep: Element[]): () => void {
  const touched: Element[] = [];
  const visit = (parent: Element) => {
    for (const child of Array.from(parent.children)) {
      if (keep.some((k) => k === child)) continue;
      if (keep.some((k) => child.contains(k))) {
        visit(child);
        continue;
      }
      if (child.hasAttribute("inert") || child.tagName === "SCRIPT" || child.tagName === "STYLE") continue;
      child.setAttribute("inert", "");
      touched.push(child);
    }
  };
  visit(document.body);
  return () => touched.forEach((el) => el.removeAttribute("inert"));
}

