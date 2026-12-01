/**
 * components/merch/MerchMockup.tsx — one merch design, drawn: the product in
 * its colour and type, with the Horyezon ring on it (lib/merch.ts holds the
 * products).
 *
 * Plain SVG with no hooks, so it renders on the server (/merch) and in the
 * browser (Admin → Merch's live preview, and its PNG / SVG downloads, which
 * serialize this very element). Products are flat shapes with light and
 * shadow laid over them in white and black, so any colour looks right.
 *
 * `uid` keeps the gradient and clip ids apart when several are on one page.
 */
import type { LogoStyle } from "@/lib/brand";
import { ringGeometry } from "@/lib/brand";
import { BRAND } from "@/lib/brand";
import { RING, ringDasharray } from "@/lib/ring";
import { MERCH, isMerchProduct, logoBox, type MerchDesignSettings, type MerchProduct } from "@/lib/merch";

type MerchMockupProps = {
  design: MerchDesignSettings;
  logo: LogoStyle;
  uid: string;
  /** Paint the design's background colour behind the product (downloads, cards). */
  withBackground?: boolean;
  title?: string;
  className?: string;
};

const OUTLINE = "rgba(0,0,0,0.28)";

/** The ring (and, for "tile", its black tile) in a box on the canvas. */
function Ring({ design, logo, x, y, size }: { design: MerchDesignSettings; logo: LogoStyle; x: number; y: number; size: number }) {
  const tile = design.logoStyle === "tile";
  const { outer, inner } = ringGeometry(tile ? "tile" : "mark", logo.outer.thickness, logo.inner.thickness);
  const one = design.logoColors === "one";
  return (
    <svg x={x} y={y} width={size} height={size} viewBox="0 0 100 100" overflow="visible">
      {tile ? <rect width="100" height="100" rx="22" fill={BRAND.black} /> : null}
      <g fill="none" transform={`rotate(${RING.startDeg} 50 50)`}>
        <circle cx="50" cy="50" r={inner.r} stroke={one ? design.logoColor : logo.inner.color} strokeWidth={inner.width} strokeDasharray={ringDasharray(inner.r)} />
        <circle cx="50" cy="50" r={outer.r} stroke={one ? design.logoColor : logo.outer.color} strokeWidth={outer.width} strokeDasharray={ringDasharray(outer.r)} />
      </g>
    </svg>
  );
}

/** A die-cut sticker: the logo on a white backing a little bigger than it, with a soft shadow. */
function Sticker({ design, logo, x, y, size, uid, clear }: { design: MerchDesignSettings; logo: LogoStyle; x: number; y: number; size: number; uid: string; clear: boolean }) {
  const pad = size * 0.09;
  const tile = design.logoStyle === "tile";
  const shape = (inset: number, fill: string, extra?: React.SVGProps<SVGRectElement & SVGCircleElement>) =>
    tile ? (
      <rect x={x - inset} y={y - inset} width={size + inset * 2} height={size + inset * 2} rx={size * 0.22 + inset} fill={fill} {...extra} />
    ) : (
      <circle cx={x + size / 2} cy={y + size / 2} r={size / 2 + inset} fill={fill} {...extra} />
    );
  return (
    <g>
      {clear ? null : shape(pad, "#FFFFFF", { filter: `url(#${uid}-shadow)` })}
      <Ring design={design} logo={logo} x={x} y={y} size={size} />
      {design.variant === "glossy" ? shape(pad, `url(#${uid}-gloss)`) : null}
    </g>
  );
}

/** Light from the left, shadow to the right: laid over a shape in its clip. */
function Shade({ uid, d }: { uid: string; d: string }) {
  return (
    <>
      <path d={d} fill={`url(#${uid}-shade)`} />
      <path d={d} fill="none" stroke={OUTLINE} strokeWidth="3" />
    </>
  );
}

function Tee({ color, variant, uid }: { color: string; variant: string; uid: string }) {
  const body = "M360 140 C405 182 595 182 640 140 L800 182 L915 330 L820 410 L765 352 L765 905 Q500 930 235 905 L235 352 L180 410 L85 330 L200 182 Z";
  const neck = variant === "vneck" ? "M360 140 L500 262 L640 140" : "M360 140 C405 205 595 205 640 140";
  return (
    <g>
      <path d={body} fill={color} />
      <Shade uid={uid} d={body} />
      <path d={neck} fill="none" stroke={color} strokeWidth="26" strokeLinejoin="round" />
      <path d={neck} fill="none" stroke="rgba(0,0,0,0.3)" strokeWidth="26" strokeLinejoin="round" />
      <path d="M235 352 L180 410 M765 352 L820 410" stroke="rgba(0,0,0,0.18)" strokeWidth="4" />
    </g>
  );
}

function Hoodie({ color, variant, uid }: { color: string; variant: string; uid: string }) {
  const hood = "M330 175 C330 40 670 40 670 175 C610 215 390 215 330 175 Z";
  const body = "M330 160 L215 205 L95 640 L170 668 L255 420 L255 905 Q500 930 745 905 L745 420 L830 668 L905 640 L785 205 L670 160 C610 225 390 225 330 160 Z";
  const pocket = "M330 640 L670 640 L720 820 L280 820 Z";
  return (
    <g>
      <path d={hood} fill={color} />
      <path d={hood} fill="rgba(0,0,0,0.35)" />
      <path d={body} fill={color} />
      <Shade uid={uid} d={body} />
      <path d={pocket} fill="rgba(0,0,0,0.12)" stroke={OUTLINE} strokeWidth="3" />
      {variant === "zip" ? (
        <path d="M500 205 L500 905" stroke="rgba(0,0,0,0.45)" strokeWidth="8" strokeDasharray="6 6" />
      ) : (
        <>
          <path d="M455 210 L445 330 M545 210 L555 330" stroke="rgba(255,255,255,0.55)" strokeWidth="7" strokeLinecap="round" />
          <circle cx="445" cy="336" r="7" fill="rgba(255,255,255,0.55)" />
          <circle cx="555" cy="336" r="7" fill="rgba(255,255,255,0.55)" />
        </>
      )}
      <path d="M255 860 L745 860 M95 640 L170 668 M905 640 L830 668" stroke="rgba(0,0,0,0.25)" strokeWidth="6" />
    </g>
  );
}

function Mug({ color, variant, uid }: { color: string; variant: string; uid: string }) {
  const body = "M235 250 L685 250 L685 770 Q685 815 640 815 L280 815 Q235 815 235 770 Z";
  return (
    <g>
      <path d="M685 360 C820 360 840 420 840 520 C840 640 790 690 685 690 L685 630 C760 630 780 600 780 520 C780 445 760 420 685 420 Z" fill={color} stroke={OUTLINE} strokeWidth="3" />
      <path d="M685 360 C820 360 840 420 840 520 C840 640 790 690 685 690" fill="none" stroke="rgba(0,0,0,0.15)" strokeWidth="10" />
      <path d={body} fill={color} />
      <Shade uid={uid} d={body} />
      <ellipse cx="460" cy="250" rx="225" ry="34" fill={color} stroke={OUTLINE} strokeWidth="3" />
      <ellipse cx="460" cy="254" rx="200" ry="24" fill="rgba(0,0,0,0.35)" />
      {variant === "glossy" ? <rect x="270" y="290" width="38" height="470" rx="19" fill="rgba(255,255,255,0.35)" /> : null}
    </g>
  );
}

function Tumbler({ color, variant, uid }: { color: string; variant: string; uid: string }) {
  const body = "M318 245 L682 245 L640 905 Q640 925 620 925 L380 925 Q360 925 360 905 Z";
  return (
    <g>
      <path d="M545 40 L520 200" stroke="#D9D9DE" strokeWidth="22" strokeLinecap="round" />
      <path d={body} fill={color} />
      <Shade uid={uid} d={body} />
      {variant === "steel" ? <path d="M350 270 L385 900 L405 900 L372 270 Z" fill="rgba(255,255,255,0.4)" /> : null}
      <rect x="300" y="170" width="400" height="80" rx="22" fill="#2A2A30" stroke={OUTLINE} strokeWidth="3" />
      <rect x="300" y="170" width="400" height="26" rx="13" fill="rgba(255,255,255,0.12)" />
    </g>
  );
}

function Laptop({ color, uid }: { color: string; uid: string }) {
  const lid = "M170 190 Q170 160 200 160 L800 160 Q830 160 830 190 L830 690 L170 690 Z";
  return (
    <g>
      <path d="M95 690 L905 690 L930 735 Q930 750 915 750 L85 750 Q70 750 70 735 Z" fill={color} stroke={OUTLINE} strokeWidth="3" />
      <path d="M95 690 L905 690 L912 705 L88 705 Z" fill="rgba(0,0,0,0.18)" />
      <path d={lid} fill={color} />
      <Shade uid={uid} d={lid} />
      <rect x="440" y="720" width="120" height="12" rx="6" fill="rgba(0,0,0,0.18)" />
    </g>
  );
}

function Stickers({ color, uid }: { color: string; uid: string }) {
  const sheet = "M180 110 Q180 80 210 80 L790 80 Q820 80 820 110 L820 890 Q820 920 790 920 L210 920 Q180 920 180 890 Z";
  return (
    <g>
      <path d={sheet} fill={color} filter={`url(#${uid}-shadow)`} />
      <Shade uid={uid} d={sheet} />
    </g>
  );
}

function Cap({ color, variant, uid }: { color: string; variant: string; uid: string }) {
  const crown = "M215 600 C215 300 360 225 500 225 C640 225 785 300 785 600 Z";
  const brim = variant === "flat" ? "M180 600 L820 600 L860 690 Q500 725 140 690 Z" : "M195 590 Q500 560 805 590 Q890 640 820 720 Q500 800 180 720 Q110 640 195 590 Z";
  return (
    <g>
      <path d={crown} fill={color} />
      <Shade uid={uid} d={crown} />
      <path d="M500 230 L500 600 M330 270 Q395 420 400 600 M670 270 Q605 420 600 600" fill="none" stroke="rgba(0,0,0,0.2)" strokeWidth="4" />
      <ellipse cx="500" cy="228" rx="26" ry="12" fill={color} stroke={OUTLINE} strokeWidth="3" />
      <path d={brim} fill={color} />
      <path d={brim} fill="rgba(0,0,0,0.25)" stroke={OUTLINE} strokeWidth="3" />
    </g>
  );
}

function Tote({ color, variant, uid }: { color: string; variant: string; uid: string }) {
  const bag = "M225 330 L775 330 L795 905 Q795 925 775 925 L225 925 Q205 925 205 905 Z";
  const top = variant === "long" ? 40 : 150;
  return (
    <g>
      <path d={`M330 340 C330 ${top} 470 ${top} 470 340`} fill="none" stroke={color} strokeWidth="30" />
      <path d={`M530 340 C530 ${top} 670 ${top} 670 340`} fill="none" stroke={color} strokeWidth="30" />
      <path d={`M330 340 C330 ${top} 470 ${top} 470 340 M530 340 C530 ${top} 670 ${top} 670 340`} fill="none" stroke="rgba(0,0,0,0.25)" strokeWidth="30" />
      <path d={bag} fill={color} />
      <Shade uid={uid} d={bag} />
      <path d="M225 365 L775 365" stroke="rgba(0,0,0,0.2)" strokeWidth="4" strokeDasharray="10 8" />
    </g>
  );
}

function Product({ product, color, variant, uid }: { product: MerchProduct; color: string; variant: string; uid: string }) {
  switch (product) {
    case "tee":
      return <Tee color={color} variant={variant} uid={uid} />;
    case "hoodie":
      return <Hoodie color={color} variant={variant} uid={uid} />;
    case "mug":
      return <Mug color={color} variant={variant} uid={uid} />;
    case "tumbler":
      return <Tumbler color={color} variant={variant} uid={uid} />;
    case "laptop":
      return <Laptop color={color} uid={uid} />;
    case "stickers":
      return <Stickers color={color} uid={uid} />;
    case "cap":
      return <Cap color={color} variant={variant} uid={uid} />;
    case "tote":
      return <Tote color={color} variant={variant} uid={uid} />;
  }
}

/** The sticker sheet's smaller stickers, around the main one. */
const SHEET_EXTRAS = [
  { x: 260, y: 650, size: 160 },
  { x: 440, y: 680, size: 120 },
  { x: 590, y: 640, size: 170 },
];

export function MerchMockup({ design, logo, uid, withBackground = false, title, className }: MerchMockupProps) {
  const product: MerchProduct = isMerchProduct(design.product) ? design.product : "tee";
  const meta = MERCH[product];
  const variant = meta.variants.some((option) => option.value === design.variant) ? design.variant : meta.variants[0].value;
  const box = logoBox(product, design);
  const id = uid.replace(/[^\w-]/g, "");
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" className={className} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        <linearGradient id={`${id}-shade`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity="0.22" />
          <stop offset="0.22" stopColor="#fff" stopOpacity="0.1" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.8" stopColor="#000" stopOpacity="0.08" />
          <stop offset="1" stopColor="#000" stopOpacity="0.28" />
        </linearGradient>
        <linearGradient id={`${id}-gloss`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.45" />
          <stop offset="0.35" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <filter id={`${id}-shadow`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="8" stdDeviation="10" floodColor="#000" floodOpacity="0.3" />
        </filter>
      </defs>
      {withBackground ? <rect data-merch-bg="" width="1000" height="1000" fill={design.background} /> : null}
      <Product product={product} color={design.color} variant={variant} uid={id} />
      {meta.sticker ? (
        <>
          <Sticker design={{ ...design, variant }} logo={logo} x={box.x} y={box.y} size={box.size} uid={id} clear={variant === "clear"} />
          {product === "stickers"
            ? SHEET_EXTRAS.map((extra, i) => <Sticker key={i} design={{ ...design, variant: "matte" }} logo={logo} x={extra.x} y={extra.y} size={extra.size} uid={id} clear={false} />)
            : null}
        </>
      ) : (
        <Ring design={design} logo={logo} x={box.x} y={box.y} size={box.size} />
      )}
    </svg>
  );
}
