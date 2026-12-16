import React from 'react';

interface AdSenseSlotProps {
  slotId: string;
  label?: string;
  /** Toggle to true (or set ADSENSE_ENABLED = true) once live Google AdSense <ins> tags are mounted. */
  active?: boolean;
}

const ADSENSE_ENABLED = false;

export const AdSenseSlot: React.FC<AdSenseSlotProps> = ({
  slotId,
  label = 'Advertisement',
  active = ADSENSE_ENABLED,
}) => {
  return (
    <aside
      aria-label={`${label} container`}
      aria-hidden={!active}
      data-ad-slot={slotId}
      className={`${
        active ? 'flex' : 'hidden'
      } w-full min-h-[90px] rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 flex-col items-center justify-center px-4 py-3 text-center select-none`}
    >
      <span className="text-[11px] font-medium tracking-wide text-slate-400 dark:text-slate-500">
        {label}
      </span>
      {/* Insert live <ins className="adsbygoogle" ... /> script tag here when AdSense is active */}
    </aside>
  );
};
