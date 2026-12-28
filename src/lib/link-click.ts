import type { MouseEvent } from "react";

type LinkClick = (event: MouseEvent<HTMLAnchorElement>) => void;

/** リンクが開かれたときに1回だけ呼ぶ。<a> に広げて渡す。
 *  中クリックで新しいタブに開いたときは click が来ないので auxclick で拾う（右クリックは除く） */
export function onLinkOpen(handle: LinkClick): { onClick: LinkClick; onAuxClick: LinkClick } {
  return {
    onClick: handle,
    onAuxClick: (event) => {
      if (event.button === 1) handle(event);
    },
  };
}
