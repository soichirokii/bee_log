import Icon from "./Icon";

// 矢印カプセル（ボタン・リンクの右に添える共通部品）。
// hooks を使わないのでサーバー部品からも使える。矢印が入れ替わる動き（マウスが乗っている間は繰り返す）は
// ArrowCapsuleMotion（layout に1つだけ置く）が、親の a / button を見て付ける。見た目は globals.css の .arrow-capsule
type Props = {
  // diagonal: ↗（別の場所へ移る）／ right: →（同じ流れで続きへ進む）
  direction?: "diagonal" | "right";
  // md: 52×32px ／ lg: 60×36px
  size?: "md" | "lg";
  // navy: 紺地に蜜色の矢印 ／ honey: 蜜色地に紺の矢印（紺のボタンの上で使う）
  tone?: "navy" | "honey";
  className?: string;
};

export default function ArrowCapsule({ direction = "diagonal", size = "md", tone = "navy", className = "" }: Props) {
  const icon = <Icon name={direction === "diagonal" ? "arrowUpRight" : "arrowRight"} size={size === "lg" ? 18 : 16} />;
  return (
    <span className={`arrow-capsule ${className}`} data-direction={direction} data-size={size} data-tone={tone} aria-hidden="true">
      {/* 休んでいる矢印（current）と、反対側で待っている矢印（next）。入れ替わりのときだけ両方が動く */}
      <span className="arrow-capsule__arrow" data-role="current">{icon}</span>
      <span className="arrow-capsule__arrow" data-role="next">{icon}</span>
    </span>
  );
}
