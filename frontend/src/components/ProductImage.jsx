import useMediaSrc from '../hooks/useMediaSrc';

const FALLBACK =
  'https://images.unsplash.com/photo-1472851294608-062f824d29cc?w=800&h=800&fit=crop';

export default function ProductImage({ src, alt = '', className = '', imgClassName = 'h-full w-full object-cover' }) {
  const url = useMediaSrc(src);
  return (
    <div className={`overflow-hidden bg-[#f3f4f6] ${className}`}>
      <img
        src={url || FALLBACK}
        alt={alt}
        className={imgClassName}
        onError={(e) => {
          if (e.currentTarget.src !== FALLBACK) e.currentTarget.src = FALLBACK;
        }}
      />
    </div>
  );
}
