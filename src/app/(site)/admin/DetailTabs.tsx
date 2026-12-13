"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ADMIN_VIEW_PARAM, type AdminView } from "./admin-params";

type Tab = { view: AdminView; label: string; panel: ReactNode };

const tabId = (view: AdminView) => `detail-tab-${view}`;
const panelId = (view: AdminView) => `detail-panel-${view}`;

// 細かい数字の切り替え。中身はすべて最初に届いているので、切り替えで通信しない。
// 選んだタブは URL に残し、読み込み直しても同じ場所に戻る
export default function DetailTabs({ tabs, initialView }: { tabs: Tab[]; initialView: AdminView }) {
  const [current, setCurrent] = useState(initialView);
  const buttons = useRef(new Map<AdminView, HTMLButtonElement>());

  const select = (view: AdminView) => {
    setCurrent(view);
    const params = new URLSearchParams(window.location.search);
    params.set(ADMIN_VIEW_PARAM, view);
    window.history.replaceState(null, "", `?${params}`);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const index = tabs.findIndex((tab) => tab.view === current);
    const next = {
      ArrowRight: (index + 1) % tabs.length,
      ArrowLeft: (index - 1 + tabs.length) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const view = tabs[next].view;
    buttons.current.get(view)?.focus();
    select(view);
  };

  return (
    <section aria-labelledby="detail-heading">
      <h2 id="detail-heading" className="mb-3 text-xl font-bold text-[#092040]">
        くわしい数字
      </h2>
      {/* JS が動かないときは切り替えられないので、タブを隠して中身をすべて並べる */}
      <noscript>
        <style>{`[data-detail-tabs]{display:none}[data-detail-panel][hidden]{display:block}`}</style>
      </noscript>
      <div
        data-detail-tabs
        role="tablist"
        aria-label="くわしい数字の種類"
        onKeyDown={onKeyDown}
        className="mb-4 grid grid-cols-5 rounded-lg border border-gray-200 bg-white p-1 sm:inline-grid"
      >
        {tabs.map(({ view, label }) => {
          const active = view === current;
          return (
            <button
              key={view}
              ref={(element) => {
                if (element) buttons.current.set(view, element);
                else buttons.current.delete(view);
              }}
              type="button"
              role="tab"
              id={tabId(view)}
              aria-selected={active}
              aria-controls={panelId(view)}
              tabIndex={active ? 0 : -1}
              onClick={() => select(view)}
              className={`min-h-11 whitespace-nowrap rounded-md px-1 text-sm font-bold transition-colors duration-fast ease-enter sm:px-5 ${
                active ? "bg-[#092040] text-white" : "text-navy-sub hover:bg-gray-100"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
      {tabs.map(({ view, panel }) => (
        <div
          key={view}
          data-detail-panel
          role="tabpanel"
          id={panelId(view)}
          aria-labelledby={tabId(view)}
          hidden={view !== current}
          className="space-y-4"
        >
          {panel}
        </div>
      ))}
    </section>
  );
}
