import { useBranding } from '../context/BrandingContext';
import useMediaSrc from '../hooks/useMediaSrc';

export default function BrandMark({
  size = 56,
  showName = true,
  stacked = true,
  className = '',
}) {
  const { branding } = useBranding();
  const logoSrc = useMediaSrc(branding.logo_url);
  const letter = (branding.app_name || 'S').trim().charAt(0).toUpperCase() || 'S';

  return (
    <div className={`text-center ${className}`}>
      <div
        className="mx-auto flex items-center justify-center overflow-hidden rounded-2xl bg-[var(--color-brand)] font-black text-white shadow-lg"
        style={{
          width: size,
          height: size,
          fontSize: Math.round(size * 0.4),
          boxShadow: '0 10px 20px color-mix(in srgb, var(--color-brand) 30%, transparent)',
        }}
      >
        {logoSrc ? (
          <img src={logoSrc} alt="" className="h-full w-full object-cover" />
        ) : (
          letter
        )}
      </div>
      {showName && (
        <h1 className={`font-display font-extrabold ${stacked ? 'mt-3 text-[22px]' : 'mt-0 text-[17px]'}`}>
          <span className="text-[var(--color-brand)]">{branding.app_name}</span>
          {branding.tagline ? (
            <>
              {' '}
              <span className="text-[#111827]">{branding.tagline}</span>
            </>
          ) : null}
        </h1>
      )}
    </div>
  );
}
