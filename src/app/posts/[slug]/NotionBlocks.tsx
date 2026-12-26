import FallbackImage from "@/components/FallbackImage";
import type { NotionBlock, RichText } from "@/types/notion";

function RichTextRenderer({ items }: { items: RichText[] }) {
  return (
    <>
      {items.map((rt, i) => {
        let node: React.ReactNode = rt.plain_text;
        if (rt.annotations.code) node = <code key={i} className="bg-line px-1 rounded text-sm font-mono">{node}</code>;
        if (rt.annotations.bold) node = <strong key={i} className="font-bold">{node}</strong>;
        if (rt.annotations.italic) node = <em key={i}>{node}</em>;
        if (rt.annotations.strikethrough) node = <s key={i}>{node}</s>;
        if (rt.annotations.underline) node = <u key={i}>{node}</u>;
        if (rt.href) node = <a key={i} href={rt.href} target="_blank" rel="noopener noreferrer" className="text-[#092040] underline text-link">{node}</a>;
        return <span key={i}>{node}</span>;
      })}
    </>
  );
}

// bookmark / embed のURLは http(s) のみリンクにする
function safeHttpUrl(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : null;
  } catch {
    return null;
  }
}

// 本文セクションの見出し「詳細」が h2 のため、Notion の見出しは1段下げて h3〜h5 で出す
function BlockRenderer({ block }: { block: NotionBlock }) {
  switch (block.type) {
    case "heading_1":
      return <><h3 className="border-t border-line pt-4 text-2xl font-black text-[#092040] mt-8 mb-4"><RichTextRenderer items={block.richText} /></h3>{block.children && <NotionBlocks blocks={block.children} />}</>;
    case "heading_2":
      return <><h4 className="border-t border-line pt-4 text-xl font-black text-[#092040] mt-6 mb-3"><RichTextRenderer items={block.richText} /></h4>{block.children && <NotionBlocks blocks={block.children} />}</>;
    case "heading_3":
      return <><h5 className="border-t border-line pt-4 text-lg font-bold text-[#092040] mt-4 mb-2"><RichTextRenderer items={block.richText} /></h5>{block.children && <NotionBlocks blocks={block.children} />}</>;
    case "paragraph":
      return (
        <>
          <p className="text-navy leading-relaxed mb-4">
            {block.richText.length > 0 ? <RichTextRenderer items={block.richText} /> : <br />}
          </p>
          {block.children && <div className="pl-4"><NotionBlocks blocks={block.children} /></div>}
        </>
      );
    case "bulleted_list_item":
    case "numbered_list_item":
      return (
        <li className="text-navy leading-relaxed ml-4">
          <RichTextRenderer items={block.richText} />
          {/* 入れ子の箇条書きなど。項目どうしの間隔に合わせて余白を詰める */}
          {block.children && <div className="mt-1 [&>*:last-child]:mb-0"><NotionBlocks blocks={block.children} /></div>}
        </li>
      );
    case "code":
      return (
        <pre className="bg-navy text-[#FFFFF0] p-4 overflow-x-auto mb-4 text-sm">
          <code><RichTextRenderer items={block.richText} /></code>
        </pre>
      );
    case "quote":
      return (
        <blockquote className="border-l-4 border-[#FCBC2A] pl-4 my-4 text-navy italic">
          <RichTextRenderer items={block.richText} />
          {block.children && <div className="mt-2 [&>*:last-child]:mb-0"><NotionBlocks blocks={block.children} /></div>}
        </blockquote>
      );
    case "divider":
      return <hr className="border-[#092040] my-8" />;
    case "image":
      return block.imageUrl ? (
        <figure className="my-6">
          <div className="relative w-full aspect-video overflow-hidden">
            <FallbackImage src={`/api/notion-image?blockId=${block.id}`} alt={block.caption?.[0]?.plain_text ?? ""} fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover" />
          </div>
          {block.caption && block.caption.length > 0 && (
            <figcaption className="text-center text-sm text-navy mt-2">
              <RichTextRenderer items={block.caption} />
            </figcaption>
          )}
        </figure>
      ) : null;
    case "callout":
      return (
        <div className="flex gap-3 bg-[#FCBC2A]/15 p-4 mb-4">
          <span aria-hidden="true" className="shrink-0 leading-relaxed">{block.icon ?? "💡"}</span>
          <div className="min-w-0 flex-1 text-navy leading-relaxed [&>*:last-child]:mb-0">
            {block.richText.length > 0 && (
              <p className="mb-4"><RichTextRenderer items={block.richText} /></p>
            )}
            {block.children && <NotionBlocks blocks={block.children} />}
          </div>
        </div>
      );
    case "toggle":
      return (
        <details className="group mb-4 border-b border-[#092040] pb-2">
          <summary className="flex items-start gap-2 cursor-pointer list-none [&::-webkit-details-marker]:hidden font-bold text-[#092040] leading-relaxed py-1">
            <span aria-hidden="true" className="shrink-0 text-xs leading-[1.625rem] transition-transform duration-base group-open:rotate-90 motion-reduce:transition-none">▶</span>
            <span className="min-w-0 flex-1"><RichTextRenderer items={block.richText} /></span>
          </summary>
          {block.children && (
            <div className="pl-4 pt-3 [&>*:last-child]:mb-0">
              <NotionBlocks blocks={block.children} />
            </div>
          )}
        </details>
      );
    case "table": {
      const rows = (block.children ?? []).filter((child) => child.type === "table_row");
      if (rows.length === 0) return null;
      return (
        <div className="overflow-x-auto mb-4">
          <table className="w-full border-collapse text-sm">
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={row.id}>
                  {(row.cells ?? []).map((cell, cellIndex) => {
                    const isColumnHeader = block.hasColumnHeader === true && rowIndex === 0;
                    const isRowHeader = block.hasRowHeader === true && cellIndex === 0;
                    const cellClass = "border border-[#092040] px-3 py-2 align-top text-left min-w-[8em]";
                    // 太字は見出し行だけ。行見出し（1列目）は th のまま、背景だけ付けて文字は普通の太さ
                    return isColumnHeader || isRowHeader ? (
                      <th key={cellIndex} scope={isColumnHeader ? "col" : "row"} className={`${cellClass} bg-[#092040]/5 text-[#092040] ${isColumnHeader ? "font-bold" : "font-normal"}`}>
                        <RichTextRenderer items={cell} />
                      </th>
                    ) : (
                      <td key={cellIndex} className={`${cellClass} text-navy`}>
                        <RichTextRenderer items={cell} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    case "bookmark":
    case "embed": {
      const href = safeHttpUrl(block.url);
      if (!href) return null;
      return (
        <div className="mb-4">
          <a href={href} target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-2 border border-[#092040] px-4 py-3 text-sm text-[#092040] hover:bg-[#FCBC2A]/10 transition-colors">
            <span className="min-w-0 flex-1 underline break-all">{href}</span>
            <span aria-hidden="true" className="shrink-0">↗</span>
          </a>
          {block.caption && block.caption.length > 0 && (
            <p className="text-sm text-navy mt-2"><RichTextRenderer items={block.caption} /></p>
          )}
        </div>
      );
    }
    default:
      return null;
  }
}

export default function NotionBlocks({ blocks }: { blocks: NotionBlock[] }) {
  const result: React.ReactNode[] = [];
  let i = 0;
  while (i < blocks.length) {
    const block = blocks[i];
    if (block.type === "bulleted_list_item") {
      const items: NotionBlock[] = [];
      while (i < blocks.length && blocks[i].type === "bulleted_list_item") { items.push(blocks[i]); i++; }
      result.push(<ul key={`ul-${block.id}`} className="list-disc mb-4 space-y-1">{items.map((b) => <BlockRenderer key={b.id} block={b} />)}</ul>);
      continue;
    }
    if (block.type === "numbered_list_item") {
      const items: NotionBlock[] = [];
      while (i < blocks.length && blocks[i].type === "numbered_list_item") { items.push(blocks[i]); i++; }
      result.push(<ol key={`ol-${block.id}`} className="list-decimal mb-4 space-y-1">{items.map((b) => <BlockRenderer key={b.id} block={b} />)}</ol>);
      continue;
    }
    result.push(<BlockRenderer key={block.id} block={block} />);
    i++;
  }
  return <>{result}</>;
}
