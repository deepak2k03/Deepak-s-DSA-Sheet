import React from 'react';
import { BarChart, Code2, Server, type LucideIcon } from 'lucide-react';
import { SUPPORT_IMPACT_ITEMS, type SupportImpactIconKey } from '../../utils/supportConfig';
import { SupportChibiBack, SupportChibiHands } from './SupportChibiAvatar';

const ICON_MAP: Record<SupportImpactIconKey, LucideIcon> = {
  server: Server,
  code: Code2,
  visualizer: BarChart,
};

export interface SupportImpactCardProps {
  className?: string;
}

export const SupportImpactCard: React.FC<SupportImpactCardProps> = ({ className = '' }) => {
  return (
    <div className={`relative group/impact ${className}`}>
      {/* Chibi illustration standing behind card & anchored over its top border */}
      <SupportChibiBack />

      {/* Opaque elevated impact card */}
      <div className="relative z-10 rounded-[16px] border border-[var(--support-card-border)] bg-[var(--support-card-bg)] p-4 sm:p-5 shadow-[var(--support-card-shadow)]">
        <h2 className="pr-24 sm:pr-28 text-[15.5px] sm:text-[16.5px] font-bold tracking-[-0.015em] text-[var(--support-text-primary)]">
          What your support helps me do
        </h2>

        <ul className="mt-3.5 space-y-3">
          {SUPPORT_IMPACT_ITEMS.map((item, idx) => {
            const Icon = ICON_MAP[item.icon];
            return (
              <li
                key={item.id}
                style={{ animationDelay: `${120 + idx * 75}ms` }}
                className="support-fade-up flex items-start gap-3"
              >
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--support-icon-border)] bg-[var(--support-icon-bg)] text-[var(--support-emerald)]">
                  <Icon size={16} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-[14px] font-semibold leading-snug text-[var(--support-text-primary)]">
                    {item.title}
                  </h3>
                  <p className="mt-0.5 text-[12.5px] leading-snug text-[var(--support-text-muted)]">
                    {item.description}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Front hands gripping top edge so they stay anchored across animations */}
      <SupportChibiHands />
    </div>
  );
};
