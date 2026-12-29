import React from 'react';
import {
  ArrowRightLeft,
  Binary,
  BookOpen,
  Code2,
  Cpu,
  Database,
  FileText,
  GitFork,
  Hash,
  Layers,
  ListOrdered,
  Network,
  RotateCw,
  Share2,
  TrendingUp,
} from 'lucide-react';
import { getCanonicalTopicSlug } from '../../utils/topics';

interface TopicIconProps {
  slug: string;
  iconKey?: string;
  size?: number;
  boxClassName?: string;
  variant?: 'subtle' | 'solid';
}

const renderTopicGlyph = (canonicalSlug: string, iconKey?: string, size = 26) => {
  const stroke = 1.85;
  const svgBaseProps = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: stroke,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: 'topic-icon-svg shrink-0',
    'aria-hidden': true as const,
  };

  switch (canonicalSlug) {
    case 'basics':
      return (
        <svg {...svgBaseProps}>
          <polyline points="8 7 3 12 8 17" className="topic-anim-bracket-left" />
          <line x1="13.5" y1="6" x2="10.5" y2="18" />
          <polyline points="16 7 21 12 16 17" className="topic-anim-bracket-right" />
        </svg>
      );

    case 'number-theory':
      return (
        <svg {...svgBaseProps}>
          <path d="M18 5H7l6 7-6 7h11" className="topic-anim-pulse" />
        </svg>
      );

    case 'arrays':
      return (
        <svg {...svgBaseProps}>
          <rect x="2.5" y="7.5" width="6" height="9" rx="1.2" className="topic-anim-seq-1" />
          <rect x="9" y="7.5" width="6" height="9" rx="1.2" className="topic-anim-seq-2" />
          <rect x="15.5" y="7.5" width="6" height="9" rx="1.2" className="topic-anim-seq-3" />
        </svg>
      );

    case 'two-pointers':
      return <ArrowRightLeft size={size} strokeWidth={stroke} className="topic-icon-svg topic-anim-pulse shrink-0" aria-hidden="true" />;

    case 'hashing':
      return <Hash size={size} strokeWidth={stroke} className="topic-icon-svg topic-anim-pulse shrink-0" aria-hidden="true" />;

    case 'strings':
      return (
        <svg {...svgBaseProps}>
          <path d="M3.5 17 7 7l3.5 10" className="topic-anim-seq-1" />
          <line x1="4.7" y1="13.5" x2="9.3" y2="13.5" className="topic-anim-seq-1" />
          <path
            d="M14 12.2c0-1.4 1.1-2.2 2.7-2.2 1.5 0 2.5.8 2.5 2.2V17"
            className="topic-anim-seq-2"
          />
          <circle cx="16.6" cy="14.7" r="2.3" className="topic-anim-seq-2" />
        </svg>
      );

    case 'binary-search':
      return (
        <svg {...svgBaseProps}>
          <circle cx="10.5" cy="10.5" r="7" />
          <line x1="15.8" y1="15.8" x2="20.5" y2="20.5" />
          <circle cx="7.4" cy="10.5" r="0.8" fill="currentColor" stroke="none" className="topic-anim-seq-1" />
          <circle cx="10.5" cy="10.5" r="0.95" fill="currentColor" stroke="none" className="topic-anim-seq-2" />
          <circle cx="13.6" cy="10.5" r="0.8" fill="currentColor" stroke="none" className="topic-anim-seq-3" />
        </svg>
      );

    case 'recursion':
      return <RotateCw size={size} strokeWidth={stroke} className="topic-icon-svg topic-anim-rotate shrink-0" aria-hidden="true" />;

    case 'linked-lists':
      return (
        <svg {...svgBaseProps}>
          <circle cx="4.5" cy="12" r="2.3" className="topic-anim-seq-1" />
          <line x1="6.8" y1="12" x2="9.7" y2="12" />
          <circle cx="12" cy="12" r="2.3" className="topic-anim-seq-2" />
          <line x1="14.3" y1="12" x2="17.2" y2="12" />
          <circle cx="19.5" cy="12" r="2.3" className="topic-anim-seq-3" />
        </svg>
      );

    case 'sorting':
      return (
        <svg {...svgBaseProps}>
          <rect x="4" y="13" width="3.5" height="7" rx="0.8" className="topic-anim-bar-1" />
          <rect x="10.25" y="8" width="3.5" height="12" rx="0.8" className="topic-anim-bar-2" />
          <rect x="16.5" y="4" width="3.5" height="16" rx="0.8" className="topic-anim-bar-3" />
        </svg>
      );

    case 'bit-manipulation':
      return <Binary size={size} strokeWidth={stroke} className="topic-icon-svg topic-anim-pulse shrink-0" aria-hidden="true" />;

    case 'stacks-queues':
      return <Layers size={size} strokeWidth={stroke} className="topic-icon-svg topic-anim-pulse shrink-0" aria-hidden="true" />;

    case 'stacks':
      return <Layers size={size} strokeWidth={stroke} className="topic-icon-svg topic-anim-pulse shrink-0" aria-hidden="true" />;

    case 'queues':
      return <ListOrdered size={size} strokeWidth={stroke} className="topic-icon-svg topic-anim-pulse shrink-0" aria-hidden="true" />;

    case 'trees':
    case 'binary-search-trees':
      return (
        <svg {...svgBaseProps}>
          <circle cx="12" cy="5.5" r="2.3" className="topic-anim-seq-1" />
          <line x1="10.4" y1="7.2" x2="7.2" y2="10.8" />
          <line x1="13.6" y1="7.2" x2="16.8" y2="10.8" />
          <circle cx="6" cy="13" r="2.2" className="topic-anim-seq-2" />
          <circle cx="18" cy="13" r="2.2" className="topic-anim-seq-3" />
          <line x1="5" y1="15" x2="3.8" y2="18" />
          <line x1="7" y1="15" x2="8.2" y2="18" />
        </svg>
      );

    case 'graphs':
      return (
        <svg {...svgBaseProps}>
          <circle cx="12" cy="5" r="2.1" className="topic-anim-seq-1" />
          <circle cx="5.5" cy="14" r="2.1" className="topic-anim-seq-2" />
          <circle cx="18.5" cy="14" r="2.1" className="topic-anim-seq-3" />
          <circle cx="12" cy="19.2" r="2" />
          <line x1="10.5" y1="6.7" x2="6.9" y2="12.3" />
          <line x1="13.5" y1="6.7" x2="17.1" y2="12.3" />
          <line x1="7.3" y1="15.4" x2="10.3" y2="17.9" />
          <line x1="16.7" y1="15.4" x2="13.7" y2="17.9" />
        </svg>
      );

    case 'heaps':
      return (
        <svg {...svgBaseProps}>
          <polygon points="12 4 4.5 19 19.5 19" />
          <line x1="8.2" y1="12" x2="15.8" y2="12" className="topic-anim-seq-2" />
          <circle cx="12" cy="8.5" r="1.1" fill="currentColor" stroke="none" className="topic-anim-seq-1" />
        </svg>
      );

    case 'greedy':
      return <TrendingUp size={size} strokeWidth={stroke} className="topic-icon-svg topic-anim-pulse shrink-0" aria-hidden="true" />;

    case 'dynamic-programming':
      return (
        <svg {...svgBaseProps}>
          <rect x="3.5" y="3.5" width="17" height="17" rx="2" />
          <line x1="9.2" y1="3.5" x2="9.2" y2="20.5" />
          <line x1="14.8" y1="3.5" x2="14.8" y2="20.5" />
          <line x1="3.5" y1="9.2" x2="20.5" y2="9.2" />
          <line x1="3.5" y1="14.8" x2="20.5" y2="14.8" />
          <rect x="4.7" y="4.7" width="3.3" height="3.3" fill="currentColor" stroke="none" rx="0.5" className="topic-anim-seq-1" />
          <rect x="10.4" y="10.4" width="3.3" height="3.3" fill="currentColor" stroke="none" rx="0.5" className="topic-anim-seq-2" />
          <rect x="16" y="16" width="3.3" height="3.3" fill="currentColor" stroke="none" rx="0.5" className="topic-anim-seq-3" />
        </svg>
      );

    case 'backtracking':
      return <GitFork size={size} strokeWidth={stroke} className="topic-icon-svg topic-anim-pulse shrink-0" aria-hidden="true" />;

    case 'sliding-window':
      return (
        <svg {...svgBaseProps}>
          <rect x="2.5" y="8" width="19" height="8" rx="1.4" />
          <rect x="6.5" y="6.2" width="9" height="11.6" rx="1.2" className="topic-anim-bracket-right" />
        </svg>
      );

    case 'tries':
      return <Share2 size={size} strokeWidth={stroke} className="topic-icon-svg topic-anim-pulse shrink-0" aria-hidden="true" />;

    case 'range-queries':
    case 'segment-trees':
      return (
        <svg {...svgBaseProps}>
          <line x1="4" y1="6.5" x2="20" y2="6.5" className="topic-anim-seq-1" />
          <line x1="4" y1="12" x2="11" y2="12" className="topic-anim-seq-2" />
          <line x1="13" y1="12" x2="20" y2="12" className="topic-anim-seq-2" />
          <line x1="4" y1="17.5" x2="7.5" y2="17.5" className="topic-anim-seq-3" />
          <line x1="9.5" y1="17.5" x2="14.5" y2="17.5" className="topic-anim-seq-3" />
          <line x1="16.5" y1="17.5" x2="20" y2="17.5" className="topic-anim-seq-3" />
        </svg>
      );

    default: {
      const normalizedKey = String(iconKey || '').toLowerCase();
      if (normalizedKey === 'cpu') return <Cpu size={size} strokeWidth={stroke} className="topic-icon-svg topic-anim-pulse shrink-0" aria-hidden="true" />;
      if (normalizedKey === 'database') return <Database size={size} strokeWidth={stroke} className="topic-icon-svg topic-anim-pulse shrink-0" aria-hidden="true" />;
      if (normalizedKey === 'network') return <Network size={size} strokeWidth={stroke} className="topic-icon-svg topic-anim-pulse shrink-0" aria-hidden="true" />;
      if (normalizedKey === 'code-2') return <Code2 size={size} strokeWidth={stroke} className="topic-icon-svg topic-anim-pulse shrink-0" aria-hidden="true" />;
      if (normalizedKey === 'file-text') return <FileText size={size} strokeWidth={stroke} className="topic-icon-svg topic-anim-pulse shrink-0" aria-hidden="true" />;
      return <BookOpen size={size} strokeWidth={stroke} className="topic-icon-svg topic-anim-pulse shrink-0" aria-hidden="true" />;
    }
  }
};

export const TopicIcon: React.FC<TopicIconProps> = ({
  slug,
  iconKey,
  size = 26,
  boxClassName = 'h-[52px] w-[52px] rounded-[11px]',
  variant = 'subtle',
}) => {
  const canonicalSlug = getCanonicalTopicSlug(slug || '');
  const styleClasses =
    variant === 'solid'
      ? 'border border-transparent bg-[var(--detail-btn-bg)] text-[var(--detail-btn-text)]'
      : 'border border-[var(--topic-icon-border)] bg-[var(--topic-icon-bg)] text-[var(--topic-mint)]';
  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 ${styleClasses} ${boxClassName}`}
    >
      {renderTopicGlyph(canonicalSlug, iconKey, size)}
    </span>
  );
};
