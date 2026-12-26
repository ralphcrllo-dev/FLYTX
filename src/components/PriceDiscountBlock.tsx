import { computeDiscountMetrics, peso } from "../data";

export default function PriceDiscountBlock({
  price,
  regularPrice,
  prefix,
  size = "md",
  align = "left",
}: {
  price: number;
  regularPrice: number;
  prefix?: string;
  size?: "sm" | "md" | "lg";
  align?: "left" | "center";
}) {
  const { discountPercent, savingsPhp } = computeDiscountMetrics(price, regularPrice);
  const alignClass = align === "center" ? " fx-price-discount--center" : "";

  return (
    <div className={`fx-price-discount fx-price-discount--${size}${alignClass}`}>
      <div className="fx-price-discount__row">
        {prefix ? <span className="fx-price-discount__prefix fx-mono">{prefix}</span> : null}
        <strong className="fx-price-discount__sale fx-mono">{peso(price)}</strong>
        <del className="fx-price-discount__regular fx-mono">
          <span className="visually-hidden">Regular price </span>
          {peso(regularPrice)}
        </del>
      </div>
      <span className="fx-price-discount__badge fx-mono">
        <span>SAVE {discountPercent}% </span>
        <span className="fx-price-discount__off">({peso(savingsPhp)} OFF)</span>
      </span>
    </div>
  );
}
