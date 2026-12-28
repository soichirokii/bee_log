import { postTitle, postMetaDescription } from "@/lib/seo";
import type { Post } from "@/types/notion";
// 応募ボタン・モバイル固定バー・締切ブロックの、締切まわりの動きを確かめるケース。
// 実行は scripts/check-apply-button.mjs（happy-dom の上で実際のコンポーネントを描画する）。
//
// 確かめること
//   - 古い初期状態（ISRで最大30分前に「本日締切」と判定されたHTML）からでも、表示した直後に締切済みへ切り替わる
//   - ページを開いたまま締切を迎えると、応募ボタンと固定バーが切り替わる
//   - 表示が切り替わる前に押されても、クリックの時点で締切を判定して主催者のサイトへ移らない（中クリックも）
//   - 締切前のクリックと、日付だけの締切の当日は止めない
//   - カレンダー追加の中身・出す条件・押された回数の記録
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import RegionalDeadlineNotice from "@/app/components/RegionalDeadlineNotice";
import { REGIONAL_DEADLINE_GROUPS, hasRegionalDeadline } from "@/lib/regional-deadline";
import ApplyActions from "@/app/components/ApplyActions";
import ApplyButton from "@/app/components/ApplyButton";
import DeadlineBlock from "@/app/components/DeadlineBlock";
import MobileApplyButton from "@/app/components/MobileApplyButton";
import { getDeadlineStatus, type DeadlineStatus } from "@/lib/deadline";
import { todayJst } from "@/lib/date";

export type CheckResult = { name: string; ok: boolean };

const APPLY_URL = "https://example.com/apply";
const ACTIVITY = { activityId: "check-activity", activityTitle: "確認用の活動", slug: "check-activity" };
const MINUTE_MS = 60 * 1000;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const isoAt = (ms: number) => new Date(ms).toISOString();

// target の key を一時的に差し替える。戻り値で元に戻す
function override(target: object, key: string, value: unknown): () => void {
  const own = Object.getOwnPropertyDescriptor(target, key);
  Object.defineProperty(target, key, { configurable: true, writable: true, value });
  return () => {
    if (own) Object.defineProperty(target, key, own);
    else Reflect.deleteProperty(target, key);
  };
}

export async function runApplyButtonChecks(): Promise<CheckResult[]> {
  const results: CheckResult[] = [];
  const check = (name: string, ok: boolean) => results.push({ name, ok });
  const roots: Root[] = [];

  async function mount(node: ReactNode): Promise<HTMLElement> {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    roots.push(root);
    await act(async () => {
      root.render(node);
    });
    return container;
  }
  const applyLink = (el: HTMLElement) => el.querySelector(`a[href="${APPLY_URL}"]`);
  async function dispatch(el: Element, type: "click" | "auxclick", button: number): Promise<MouseEvent> {
    const event = new window.MouseEvent(type, { bubbles: true, cancelable: true, button });
    await act(async () => {
      el.dispatchEvent(event);
    });
    return event;
  }

  // 1. 古い初期状態：サーバーでは「本日締切」、表示した時点では締切（時刻付き）を5分過ぎている
  {
    const deadline = isoAt(Date.now() - 5 * MINUTE_MS);
    const stale: DeadlineStatus = { kind: "today", daysLeft: 0 };
    const actions = await mount(
      <ApplyActions id="check-1" applyUrl={APPLY_URL} deadline={deadline} initialStatus={stale} placement="body" {...ACTIVITY} />,
    );
    check("古い初期状態でも、表示直後に「募集は終了しました」になり応募リンクが消える",
      actions.textContent?.includes("募集は終了しました") === true && applyLink(actions) === null);
    const block = await mount(<DeadlineBlock deadline={deadline} status={stale} />);
    check("古い初期状態でも、締切ブロックのバッジが「締切済み」になる", block.textContent?.includes("締切済み") === true);
    const mobile = await mount(<MobileApplyButton applyUrl={APPLY_URL} deadline={deadline} deadlineStatus={stale} {...ACTIVITY} />);
    check("古い初期状態でも、モバイル固定バーは出ない", applyLink(mobile) === null);
  }

  // 2. ページを開いたまま締切を迎える（締切の1分が終わるまで約0.6秒）
  {
    const deadline = isoAt(Date.now() - MINUTE_MS + 600);
    const initial = getDeadlineStatus(deadline);
    const actions = await mount(
      <ApplyActions id="check-2" applyUrl={APPLY_URL} deadline={deadline} initialStatus={initial} placement="sidebar" {...ACTIVITY} />,
    );
    const mobile = await mount(<MobileApplyButton applyUrl={APPLY_URL} deadline={deadline} deadlineStatus={initial} {...ACTIVITY} />);
    check("締切前は、応募ボタンとモバイル固定バーが出ている", applyLink(actions) !== null && applyLink(mobile) !== null);
    await act(async () => {
      await sleep(1200);
    });
    check("開いたまま締切を迎えると「募集は終了しました」に切り替わる",
      actions.textContent?.includes("募集は終了しました") === true && applyLink(actions) === null);
    check("開いたまま締切を迎えると、モバイル固定バーも消える", applyLink(mobile) === null);
  }

  // 3. 表示が切り替わる前に押された：クリックの時点で締切を判定する
  {
    const deadline = isoAt(Date.now() - 5 * MINUTE_MS);
    let passedCount = 0;
    const el = await mount(
      <ApplyButton applyUrl={APPLY_URL} placement="body" className="" deadline={deadline}
        onDeadlinePassed={() => { passedCount += 1; }} {...ACTIVITY} />,
    );
    const link = applyLink(el);
    if (link === null) {
      check("締切後のクリックを確かめるための応募リンクがある", false);
    } else {
      check("締切後のクリックは主催者のサイトへ移らない（preventDefault）", (await dispatch(link, "click", 0)).defaultPrevented);
      check("締切後の中クリック（新しいタブ）も止める", (await dispatch(link, "auxclick", 1)).defaultPrevented);
      check("止めたときに、表示を「募集は終了しました」へ切り替える処理を呼ぶ", passedCount === 2);
    }
  }

  // 4. 締切前のクリックは止めない（jsdom/happy-dom は移動しないので、止めていないことだけを見る）
  {
    const deadline = isoAt(Date.now() + 60 * MINUTE_MS);
    const el = await mount(<ApplyButton applyUrl={APPLY_URL} placement="body" className="" deadline={deadline} {...ACTIVITY} />);
    const link = applyLink(el);
    check("締切前のクリックは止めない", link !== null && !(await dispatch(link, "click", 0)).defaultPrevented);
  }

  // 5. 日付だけの締切は、当日いっぱい応募できる
  {
    const deadline = todayJst();
    const el = await mount(
      <ApplyActions id="check-5" applyUrl={APPLY_URL} deadline={deadline} initialStatus={getDeadlineStatus(deadline)} placement="body" {...ACTIVITY} />,
    );
    check("日付だけの締切は、当日なら応募ボタンが出る", applyLink(el) !== null);
  }

  // 地域別締切の対象年度だけに案内を出し、最終締切による既存の受付判定を維持する。
  {
    const activityId = "408cca36-53a8-81a0-95e4-e276090c8ac0";
    const deadline = isoAt(Date.now() + 60 * MINUTE_MS);
    const regional = { ...ACTIVITY, activityId };
    const seoPost: Post = { id: activityId, slug: "regional", title: "地域別活動", deadline, targetGrade: [], fee: "", format: "", summary: "", comment: "", recruitSeason: "", organizer: "", category: "", period: "", region: "", tags: [], applyUrl: APPLY_URL, isFeatured: false, isPublished: true, isAnnual: true, nextPostId: null, imageUrl: null, createdAt: "", publishedAt: "", hasPublishedDate: true, updatedAt: "" };
    check("検索向けタイトルと説明にも地域別締切を明示、最終締切後の終了案内を維持", postTitle(seoPost, false).includes("地域別締切12/1・12/10") && postMetaDescription(seoPost, false).includes("12/1で終了する地域") && postTitle(seoPost, true).includes("受付終了"));
    const actions = await mount(<ApplyActions id="regional" applyUrl={APPLY_URL} deadline={deadline} initialStatus={getDeadlineStatus(deadline)} placement="body" {...regional} />);
    const mobile = await mount(<MobileApplyButton applyUrl={APPLY_URL} deadline={deadline} deadlineStatus={getDeadlineStatus(deadline)} {...regional} />);
    check("地域別記事は本文・固定バーとも地域確認へ案内し、応募先は維持", [actions, mobile].every(el => applyLink(el)?.textContent?.includes("地域の締切を確認")));
    const notice = await mount(<RegionalDeadlineNotice />);
    const regions = REGIONAL_DEADLINE_GROUPS.flatMap(group => group.regions.split("・"));
    check("地域別案内は47都道府県を重複なく網羅し、早い地域の終了と公式リンクを明記", regions.length === 47 && new Set(regions).size === 47 && notice.textContent?.includes("同日締切の地域には応募できません") === true && notice.querySelector('a')?.href === "https://sdgs.ac/entryform");
    check("他の記事・別年度のIDには地域別案内を適用しない", !hasRegionalDeadline(ACTIVITY.activityId) && !hasRegionalDeadline("sdgs-quest-mirai-koshien-2027"));
  }

  // カレンダー追加：これから来る締切があるときだけ出す。締切済み・締切なし・地域で締切が違う活動には出さない
  {
    const calendarParams = async (deadline: string | null, activityId = ACTIVITY.activityId) => {
      const el = await mount(<ApplyActions id="calendar" applyUrl={APPLY_URL} deadline={deadline} initialStatus={getDeadlineStatus(deadline)} placement="body" {...ACTIVITY} activityId={activityId} />);
      const link = el.querySelector<HTMLAnchorElement>('a[href^="https://calendar.google.com/"]');
      return link ? new URL(link.href).searchParams : null;
    };
    const dateOnly = await calendarParams("2099-12-31");
    check("カレンダー：日付だけの締切は、その日の終日の予定（終わりは翌日）",
      dateOnly?.get("dates") === "20991231/21000101" && dateOnly.get("text") === "【締切】確認用の活動");
    check("カレンダー：説明に締切と記事のURLが入る",
      dateOnly?.get("details") === "応募締切：2099年12月31日（木）\nhttps://www.beelog-jp.com/posts/check-activity");
    const overseas = await calendarParams("2098-12-31T23:59:00.000-08:00");
    check("カレンダー：海外時間の締切は日本時間の日付と時刻にする",
      overseas?.get("dates") === "20990101/20990102" && overseas.get("text") === "【締切 16:59】確認用の活動");
    check("カレンダー：締切済み・締切なし・地域別締切には出さない",
      (await calendarParams("2020-01-01")) === null && (await calendarParams(null)) === null &&
      (await calendarParams("2099-12-31", "408cca36-53a8-81a0-95e4-e276090c8ac0")) === null);
  }

  // カレンダー追加の記録：クリックと中クリックは1回ずつ、右クリックは数えない
  {
    const el = await mount(<ApplyActions id="calendar-track" applyUrl="" deadline="2099-12-31" initialStatus={getDeadlineStatus("2099-12-31")} placement="sidebar" {...ACTIVITY} />);
    const link = el.querySelector('a[href^="https://calendar.google.com/"]');
    const sent: Blob[] = [];
    // このケースの間だけ、記録に使うブラウザの機能を置く。送信は手元にためるだけで、外へは出さない
    const restore = [
      override(navigator, "webdriver", false),
      override(navigator, "sendBeacon", (_url: string, body: Blob) => { sent.push(body); return true; }),
      override(globalThis, "location", window.location),
      override(globalThis, "localStorage", window.localStorage),
      override(globalThis, "sessionStorage", window.sessionStorage),
    ];
    if (link) {
      link.addEventListener("click", (event) => event.preventDefault());
      await dispatch(link, "click", 0);
      await dispatch(link, "auxclick", 1);
      await dispatch(link, "auxclick", 2);
    }
    restore.forEach((undo) => undo());
    const events = await Promise.all(sent.map(async (body): Promise<{ event_type?: string; metadata?: { placement?: string } }> => JSON.parse(await body.text())));
    check("カレンダー：クリックと中クリックを1回ずつ、置き場所つきで記録する",
      events.length === 2 && events.every((event) => event.event_type === "calendar_click" && event.metadata?.placement === "sidebar"));
  }

  await act(async () => {
    roots.forEach((root) => root.unmount());
  });
  return results;
}
