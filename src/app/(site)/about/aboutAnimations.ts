/**
 * About page GSAP animations (npm package — no CDN dependency)
 * NOTE: registerPlugin is called inside initAboutAnimations to avoid SSR issues.
 */
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { prefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

export function initAboutAnimations(): () => void {
  // Register here (inside function) so it only runs client-side via useEffect
  gsap.registerPlugin(ScrollTrigger);

  // 動きを減らす設定では何も動かさない（吹き出しは CSS 側で最初から表示される）
  if (prefersReducedMotion()) {
    return () => {};
  }

  // context でまとめておくと、離れるときに作ったトリガーとインラインスタイルを全部元に戻せる
  // （ScrollTrigger.getAll() で他ページのトリガーまで消さない）
  const ctx = gsap.context(() => {
    // スクロールで1回だけ現れる。上に戻ったときに消し直すと、読んでいた文章が消えて見えるのでしない
    gsap.utils.toArray<Element>("[data-reveal]").forEach((element, index) => {
      gsap.fromTo(
        element,
        { opacity: 0, y: 32 },
        {
          opacity: 1,
          y: 0,
          duration: 0.9,
          ease: "power2.out",
          delay: index === 0 ? 0.15 : 0,
          scrollTrigger: {
            trigger: element,
            start: "top 84%",
            once: true,
          },
        }
      );
    });

    // Map parallax
    gsap.to(".map-image", {
      scale: 1.08,
      ease: "none",
      scrollTrigger: {
        trigger: ".map-panel",
        start: "top bottom",
        end: "bottom top",
        scrub: true,
      },
    });

    // 余白に置いた絵文字だけ、スクロールに合わせて少し漂わせる。
    // 文中の絵文字（.info-body）は動かすと文字に重なるので動かさない
    gsap.utils.toArray<Element>(".intro-copy .deco, .story-panel .deco").forEach((element, index) => {
      gsap.to(element, {
        yPercent: index % 2 === 0 ? -10 : 8,
        xPercent: index % 3 === 0 ? 4 : -3,
        ease: "none",
        scrollTrigger: {
          trigger: element.closest("section"),
          start: "top bottom",
          end: "bottom top",
          scrub: true,
        },
      });
    });

    // Chat bubble sequence
    const chatPrimary = document.querySelector(".chat-sequence-primary");
    const chatSequence = gsap.utils.toArray<Element>(".chat-sequence");
    const chatPanel = document.querySelector(".chat-panel");

    if (chatPrimary && chatPanel) {
      gsap.set([chatPrimary, ...chatSequence], { opacity: 0, y: 56, scale: 0.62 });

      const chatTimeline = gsap.timeline({
        scrollTrigger: {
          trigger: chatPanel,
          start: "top 88%",
          once: true,
        },
      });

      chatTimeline
        .to(chatPrimary, { opacity: 1, y: 0, scale: 1.18, duration: 0.28, ease: "power3.out" })
        .to(chatPrimary, { scale: 1, duration: 0.22, ease: "back.out(4.8)" }, ">");

      chatSequence.forEach((bubble, index) => {
        chatTimeline
          .to(bubble, { opacity: 1, y: 0, scale: 1.16, duration: 0.16, ease: "power3.out" }, index === 0 ? "+=0.1" : "+=0.02")
          .to(bubble, { scale: 1, duration: 0.18, ease: "back.out(4.8)" }, "<");
      });
    }
  });

  // 画像や Web フォントが後から読み込まれて高さが変わると、トリガー位置がずれて
  // 「出てこない／早すぎる」が起きる。読み込み後に測り直す
  const refresh = () => ScrollTrigger.refresh();
  const pendingImages = Array.from(document.querySelectorAll<HTMLImageElement>(".about-page img")).filter(
    (img) => !img.complete
  );
  pendingImages.forEach((img) => img.addEventListener("load", refresh, { once: true }));
  let alive = true;
  document.fonts?.ready.then(() => {
    if (alive) refresh();
  });
  refresh();

  return () => {
    alive = false;
    pendingImages.forEach((img) => img.removeEventListener("load", refresh));
    ctx.revert();
  };
}
