export function BrandLogo({
  dark = false,
  size = 'md',
}: {
  dark?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const iconSize = size === 'sm' ? 'w-6 h-6 rounded-[6px]' : size === 'lg' ? 'w-9 h-9 rounded-[10px]' : 'w-7 h-7 rounded-[8px]';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-xl' : 'text-lg';
  const textColor = dark ? 'text-white' : 'text-[#172033]';

  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 select-none">
      <img
        src="/pwa-192x192.png"
        alt="VerifyMe"
        width={size === 'sm' ? 24 : size === 'lg' ? 36 : 28}
        height={size === 'sm' ? 24 : size === 'lg' ? 36 : 28}
        referrerPolicy="no-referrer"
        className={`${iconSize} object-cover shadow-xs shrink-0`}
      />
      <span className={`font-display font-bold tracking-tight ${textSize} ${textColor}`}>
        VerifyMe
      </span>
    </span>
  );
}
