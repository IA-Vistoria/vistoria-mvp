import Image from "next/image";

interface BrandMarkProps {
  size?: "sm" | "md";
  withName?: boolean;
}

export function BrandMark({ size = "md", withName = true }: BrandMarkProps) {
  return (
    <span className={`brand-mark${size === "sm" ? " brand-mark--sm" : ""}`}>
      <Image
        src={withName ? "/v1/vistoria-logo-horizontal.svg" : "/v1/vistoria-icone.svg"}
        alt="Vistoria"
        width={withName ? 163 : 44}
        height={44}
        unoptimized
        className={withName ? "brand-mark__logo" : "brand-mark__icon"}
      />
    </span>
  );
}
