interface BrandMarkProps {
  size?: "sm" | "md";
  withName?: boolean;
}

export function BrandMark({ size = "md", withName = true }: BrandMarkProps) {
  return (
    <span className={`brand-mark${size === "sm" ? " brand-mark--sm" : ""}`}>
      <span className="brand-mark__symbol" aria-hidden="true">
        V
      </span>
      {withName ? <span className="brand-mark__name">Vistoria</span> : null}
    </span>
  );
}
