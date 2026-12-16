"use client";

import Image, { type ImageProps } from "next/image";
import { useCallback, useState, type SyntheticEvent } from "react";
import { NOIMAGE_SRC } from "@/lib/noimage";

type ImageSrc = ImageProps["src"];

// 画像の読み込みに失敗したら noimage に差し替える next/image ラッパー。
// プロキシ(/api/notion-image)経由の画像がCDN側で404/壊れになった場合でも noimage を表示する。
//
// 画像はサーバーの HTML の時点で見える状態で出す。JS が動くまで透明にしておくと、
// 読み込み済みでも描画が遅れて LCP が遅くなり（Chrome は透明な描画を数えない）、JS なしでは出ないままになる。
// 読み込みに失敗したときの差し替えは JS が動いてから行う。hydration 前に起きた失敗も、
// next/image が onError を渡されると取り付け時に読み直してくれるので拾える。
// フェードは、表示中に src が変わったとき（スライダーの切り替え）だけ。初回の表示では動かさない。
export default function FallbackImage({
  src,
  alt,
  className,
  onError,
  onLoad,
  priority,
  ...props
}: ImageProps) {
  // 読み込みに失敗した src。src が変われば自然に外れる
  const [failedSrc, setFailedSrc] = useState<ImageSrc | null>(null);
  const displaySrc = failedSrc === src ? NOIMAGE_SRC : src;
  // 描き終えた画像。最初は今の画像にして、初回は隠さない。
  // 切り替えのあと新しい画像が読めるまでは食い違うので、その間だけ透明にしてフェードで出す。
  // 渡された src ではなく実際に出す画像で比べる（失敗して noimage を出したあと noimage に切り替わると、
  // 画像が変わらず load が来ないため）
  const [loadedSrc, setLoadedSrc] = useState<ImageSrc>(displaySrc);
  const isSwitching = loadedSrc !== displaySrc;

  const handleLoad = useCallback(
    (event: SyntheticEvent<HTMLImageElement, Event>) => {
      onLoad?.(event);
      setLoadedSrc(displaySrc);
    },
    [onLoad, displaySrc]
  );

  // next/image は onError が変わるたびに画像を読み直すので、src が変わるときだけ作り直す
  const handleError = useCallback(
    (event: SyntheticEvent<HTMLImageElement, Event>) => {
      onError?.(event);
      if (displaySrc === NOIMAGE_SRC) return;
      setFailedSrc(src);
      // 表示中の画像が失敗したときは隠さずにそのまま差し替える。切り替え中なら noimage が読めるまで待つ
      setLoadedSrc((loaded) => (loaded === displaySrc ? NOIMAGE_SRC : loaded));
    },
    [onError, src, displaySrc]
  );

  return (
    <div
      className="absolute inset-0"
      data-page-transition-image={priority ? "true" : undefined}
    >
      {/* 読み込み中・切り替え中に見える下地 */}
      <div aria-hidden="true" className="absolute inset-0 bg-[#FFFFF0]" />
      <Image
        {...props}
        src={displaySrc}
        alt={alt}
        priority={priority}
        className={`${className ?? ""} transition-opacity duration-slow ease-enter motion-reduce:transition-none ${isSwitching ? "opacity-0" : ""}`}
        onLoad={handleLoad}
        onError={handleError}
      />
    </div>
  );
}
