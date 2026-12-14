/** Pieces shared by the poster creator, room preview and reviews. */
import { Star } from 'lucide-react';
import { cn } from '../../lib/utils';

export const FONTS = [
  ['grotesk', 'Bold sans', '"Bricolage Grotesque Variable", system-ui, sans-serif', 750],
  ['serif', 'Classic serif', 'Georgia, "Times New Roman", serif', 500],
  ['script', 'Hand written', '"Segoe Script", "Brush Script MT", cursive', 400],
  ['mono', 'Typewriter', '"Courier New", ui-monospace, monospace', 700],
];
export const fontOf = (id) => FONTS.find((f) => f[0] === id) || FONTS[0];
export const TEXT_COLOURS = ['#25211D', '#FFFCF7', '#A24B2D', '#4F5339', '#D9A441', '#2F4A73'];
export const BACKGROUNDS = ['#F3EDE2', '#25211D', '#E9DFD0', '#DCDDCB', '#EBD5C8', '#2F4A73'];
export const blankDesign = { image: '', text: 'Our first home', sub: 'Surat, 2026', font: 'serif', color: '#25211D', bg: '#F3EDE2', x: 50, y: 82, scale: 100, imageFit: 70 };

/** Renders a customer design on the 300×420 sheet. */
export function DesignArt({ design, title = 'Custom poster' }) {
  const [, , family, weight] = fontOf(design.font);
  const size = 26 * (design.scale / 100);
  const imgH = 420 * (design.imageFit / 100);
  return (
    <svg viewBox="0 0 300 420" role="img" aria-label={title} className="block h-full w-full">
      <rect width="300" height="420" fill={design.bg} />
      {design.image
        ? <image href={design.image} x="22" y="22" width="256" height={Math.max(60, imgH - 22)} preserveAspectRatio="xMidYMid slice" />
        : <rect x="22" y="22" width="256" height={Math.max(60, imgH - 22)} fill="none" stroke={design.color} strokeOpacity="0.25" strokeDasharray="4 5" />}
      <text x={design.x * 3} y={design.y * 4.2} fill={design.color} fontSize={size} fontWeight={weight} textAnchor="middle" style={{ fontFamily: family }}>{design.text}</text>
      {design.sub && <text x={design.x * 3} y={design.y * 4.2 + size * 0.85} fill={design.color} fontSize={Math.max(8, size * 0.42)} textAnchor="middle" letterSpacing="2" opacity="0.8" style={{ fontFamily: family }}>{design.sub}</text>}
    </svg>
  );
}

export function Stars({ value, size = 14, className, label = true }) {
  return (
    <span className={cn('inline-flex items-center gap-0.5 text-[#B7862F]', className)} aria-label={label ? `${value} out of 5 stars` : undefined} role={label ? 'img' : undefined}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={size} fill={value >= n - 0.25 ? 'currentColor' : 'none'} strokeWidth={1.6} className={value >= n - 0.25 ? '' : 'text-line-2'} />)}
    </span>
  );
}

export function StarInput({ value, onChange }) {
  return (
    <div className="flex gap-1" role="radiogroup" aria-label="Your rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button type="button" key={n} role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => onChange(n)} className="cursor-pointer p-1 text-[#B7862F]">
          <Star size={24} fill={value >= n ? 'currentColor' : 'none'} strokeWidth={1.6} />
        </button>
      ))}
    </div>
  );
}

/** Sample-content marker so made-up material is never mistaken for real. */
export const SampleTag = ({ className }) => <span className={cn('rounded-[4px] bg-elevated px-1.5 py-0.5 text-[0.68rem] font-semibold text-muted', className)}>Sample</span>;
