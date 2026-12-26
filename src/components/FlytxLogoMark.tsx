const FLYTX_LOGO_PATH =
  "M470 577 L389 475 L300 576 L388 530 Z M279 148 L50 148 L125 256 L41 577 L143 500 L169 400 L241 400 L306 325 L189 324 L206 254 L176 222 L337 222 Z M489 134 L430 162 L401 109 L372 162 L312 134 L396 242 Z M718 41 L576 87 L395 295 L358 251 L258 251 L341 358 L150 577 L252 577 L390 418 L516 577 L618 577 L443 357 Z";

export default function FlytxLogoMark({
  className,
  width,
  height,
  decorative = false,
  label = "FLYTX Logo",
}: {
  className?: string;
  width?: number;
  height?: number;
  decorative?: boolean;
  label?: string;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 760 620"
      width={width}
      height={height}
      fill="none"
      className={className}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative ? true : undefined}
    >
      <path fill="currentColor" fillRule="evenodd" d={FLYTX_LOGO_PATH} />
    </svg>
  );
}
