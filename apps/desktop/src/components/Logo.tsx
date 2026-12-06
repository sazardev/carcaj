type Props = {
  readonly size?: number
  readonly className?: string
}

/** Carcaj quiver mark. The stroke follows the active theme accent. */
export function Logo({ size = 20, className }: Props) {
  return (
    <svg
      className={className === undefined ? "mark" : `mark ${className}`}
      style={{ width: size, height: size }}
      viewBox="0 0 32 32"
      aria-hidden="true"
    >
      <path d="M7 28 20 5" />
      <path d="M12 28 23 9" />
      <path d="M17 28 26 13" />
      <path d="M6 23h8" />
      <path d="M10 18h8" />
      <path d="M14 13h8" />
    </svg>
  )
}
