type Props = {
  size?: number;
  strokeWidth?: number;
  className?: string;
  color?: string;
};

export default function SearchIcon({ size = 20, strokeWidth = 2.5, className, color = "#092040" }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <circle cx="11" cy="11" r="7" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}
