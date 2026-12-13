import Link from "next/link";
import DeadlineBadge from "@/app/components/DeadlineBadge";
import { ADMIN_CONTACT_PATH } from "@/lib/admin-constants";
import type { AdminTodo } from "@/lib/admin-todos";
import { formatDeadline } from "@/lib/date";
import { categoryListingPath } from "@/lib/seo";
import { APPLY_RATE_LABEL, formatNumber, formatPercent, postHref } from "./metrics";

const TITLE_CLASS =
  "font-bold text-[#092040] underline decoration-[#092040]/30 underline-offset-4 transition-colors duration-fast ease-enter hover:decoration-[#092040]";

function Row({ title, detail, action, badge }: { title: React.ReactNode; detail: string; action: string; badge?: React.ReactNode }) {
  return (
    <li className="flex flex-col gap-x-6 gap-y-1.5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="leading-relaxed">{title}</p>
        <p className="mt-0.5 text-sm tabular-nums text-navy-sub">{detail}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2 text-sm text-[#092040]">
        {badge}
        <span>{action}</span>
      </div>
    </li>
  );
}

function TodoRow({ todo }: { todo: AdminTodo }) {
  switch (todo.kind) {
    case "contact":
      return (
        <Row
          // お問い合わせタブへは <a> で移る（AdminTabs と同じ理由）
          title={
            <a href={ADMIN_CONTACT_PATH} className={TITLE_CLASS}>
              未対応のお問い合わせが{formatNumber(todo.count)}件
            </a>
          }
          detail="まだ返信や対応済みの印がありません"
          action="内容を確かめる"
        />
      );
    case "empty_category":
      return (
        <Row
          title={
            <>
              募集中が0件のカテゴリ：
              {todo.categories.map((category, index) => (
                <span key={category}>
                  {index > 0 && "、"}
                  <Link href={categoryListingPath(category)} className={TITLE_CLASS}>
                    {category}
                  </Link>
                </span>
              ))}
            </>
          }
          detail="選んでも活動が1件も出ません"
          action="掲載を増やす"
        />
      );
    case "closing":
    case "low_rate": {
      const rate = todo.viewCount > 0 ? `（${APPLY_RATE_LABEL} ${formatPercent((todo.applyClickCount / todo.viewCount) * 100)}）` : "";
      const numbers = `閲覧 ${formatNumber(todo.viewCount)}・応募クリック ${formatNumber(todo.applyClickCount)}${rate}`;
      return (
        <Row
          title={
            <Link href={postHref(todo.post.slug)} className={TITLE_CLASS}>
              {todo.post.title}
            </Link>
          }
          detail={todo.kind === "closing" && todo.post.deadline ? `締切 ${formatDeadline(todo.post.deadline)}・${numbers}` : numbers}
          badge={<DeadlineBadge status={todo.status} />}
          action={todo.kind === "closing" ? "告知するなら今" : "概要を見直す"}
        />
      );
    }
  }
}

const keyOf = (todo: AdminTodo) => ("post" in todo ? todo.post.id : todo.kind);

// complete が false のときは閲覧・応募の数字を読めていないので、「急ぎはない」とは言わない
export default function TodoList({ todos, complete }: { todos: AdminTodo[]; complete: boolean }) {
  return (
    <section aria-labelledby="todo-heading">
      <h2 id="todo-heading" className="mb-3 text-xl font-bold text-[#092040]">
        今日見ておきたいこと
      </h2>
      <div className="rounded-lg border border-gray-200 bg-white px-4 sm:px-5">
        {todos.length > 0 && (
          <ul className="divide-y divide-gray-200">
            {todos.map((todo) => (
              <TodoRow key={keyOf(todo)} todo={todo} />
            ))}
          </ul>
        )}
        {!complete ? (
          <p className={`py-4 text-sm text-navy-sub ${todos.length > 0 ? "border-t border-gray-200" : ""}`}>
            閲覧と応募の数字を読めなかったため、記事の確認は出していません。
          </p>
        ) : (
          todos.length === 0 && <p className="py-6 text-sm text-navy-sub">今日は急ぎのことはありません。</p>
        )}
      </div>
    </section>
  );
}
