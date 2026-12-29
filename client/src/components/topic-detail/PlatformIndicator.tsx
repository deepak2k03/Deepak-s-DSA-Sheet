import React, { useEffect, useMemo, useState } from 'react';
import { Globe } from 'lucide-react';
import { resolveProblemPlatformInfo } from '../../utils/platformProfiles';

export interface ExternalReferenceItem {
    platform?: string;
    slug?: string;
    verifiedMapping?: boolean;
}

interface PlatformIndicatorProps {
    link?: string;
    externalReferences?: ExternalReferenceItem[];
    interactive?: boolean;
    compact?: boolean;
}

const PLATFORM_FAVICON_DOMAIN: Record<string, string> = {
    leetcode: 'leetcode.com',
    geeksforgeeks: 'geeksforgeeks.org',
    gfg: 'geeksforgeeks.org',
    takeuforward: 'takeuforward.org',
    code360: 'codingninjas.com',
    codestudio: 'codingninjas.com',
    'coding ninjas': 'codingninjas.com',
    codeforces: 'codeforces.com',
    codechef: 'codechef.com',
    interviewbit: 'interviewbit.com',
    hackerrank: 'hackerrank.com',
    hackerearth: 'hackerearth.com',
    atcoder: 'atcoder.jp',
    algomaster: 'algomaster.io',
    spoj: 'spoj.com',
    cses: 'cses.fi',
    neetcode: 'neetcode.io',
    lintcode: 'lintcode.com',
    kattis: 'kattis.com',
    topcoder: 'topcoder.com',
    'project euler': 'projecteuler.net',
    exercism: 'exercism.org',
    codewars: 'codewars.com',
    coderbyte: 'coderbyte.com',
    'work@tech': 'workat.tech',
    algoexpert: 'algoexpert.io',
    'design gurus': 'designgurus.io',
    codedrills: 'codedrills.io',
    binarysearch: 'binarysearch.com',
    'uva judge': 'onlinejudge.org',
    timus: 'timus.ru',
    dmoj: 'dmoj.ca',
    vjudge: 'vjudge.net',
    luogu: 'luogu.com.cn',
    prepbytes: 'prepbytes.com',
    scaler: 'scaler.com',
    unstop: 'unstop.com',
    edabit: 'edabit.com',
    github: 'github.com',
    youtube: 'youtube.com',
};

const extractHostname = (rawUrl?: string): string | null => {
    if (!rawUrl || typeof rawUrl !== 'string') return null;
    const trimmed = rawUrl.trim();
    if (!trimmed || trimmed === '#') return null;
    const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)
        ? trimmed
        : trimmed.includes('.') && !trimmed.startsWith('/')
          ? `https://${trimmed}`
          : '';
    if (!candidate) return null;
    try {
        return new URL(candidate).hostname.toLowerCase().replace(/^www\./, '');
    } catch {
        return null;
    }
};

const PlatformFallbackMark: React.FC<{ platformName: string }> = ({ platformName }) => {
    const normalized = platformName.trim().toLowerCase();

    switch (normalized) {
        case 'leetcode':
            return (
                <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden="true">
                    <path
                        d="M16.102 17.93l-2.697 2.607c-.466.467-1.111.66-1.7 0l-5.44-5.44c-.589-.589-.589-1.544 0-2.133l5.44-5.44c.589-.589 1.544-.589 2.133 0l2.697 2.607c.489.489 1.256.444 1.689-.111l.889-1.156c.444-.578.378-1.4-.133-1.911l-3.956-3.822c-2.311-2.311-6.067-2.311-8.378 0l-6.133 6.133c-2.311 2.311-2.311 6.067 0 8.378l6.133 6.133c2.311 2.311 6.067 2.311 8.378 0l3.956-3.822c.511-.511.577-1.333.133-1.911l-.889-1.156c-.433-.556-1.2-.6-1.689-.111z"
                        fill="#FFA116"
                    />
                    <path
                        d="M11.773 14.139l6.133-6.133c.422-.422.422-1.111 0-1.533l-.889-.889c-.422-.422-1.111-.422-1.533 0l-6.133 6.133c-.422.422-.422 1.111 0 1.533l.889.889c.422.422 1.111.422 1.533 0z"
                        fill="#4B5563"
                    />
                </svg>
            );
        case 'geeksforgeeks':
        case 'gfg':
            return (
                <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden="true">
                    <path
                        d="M5.665 5.823c-.667 0-1.247.08-1.741.241-.495.161-.93.356-1.308.583l-.342-.566h-.666l-.075 4.132h.683a11.2 11.2 0 0 1 .433-1.341c.172-.445.394-.842.666-1.192a3.02 3.02 0 0 1 1-.833c.389-.21.855-.316 1.4-.316.594 0 1.124.122 1.59.366.467.24.873.597 1.217 1.075.339.461.6 1.036.783 1.724.184.69.275 1.458.275 2.308 0 .192-.006.38-.017.567H0v.608c.133.016.314.044.541.083.222.033.403.083.542.15a.748.748 0 0 1 .358.358c.067.15.1.328.1.534v.916c0 .666-.003 1.116-.008 1.35a22.14 22.14 0 0 1-.033.574 12.57 12.57 0 0 0 2.207.767 9.138 9.138 0 0 0 2.158.266c.755 0 1.483-.141 2.183-.425a5.46 5.46 0 0 0 1.832-1.208 5.815 5.815 0 0 0 1.258-1.924 6.09 6.09 0 0 0 .389-1.441h.946c.075.511.204.992.389 1.44.31.756.73 1.398 1.258 1.925a5.46 5.46 0 0 0 1.833 1.208c.7.284 1.427.425 2.182.425.705 0 1.425-.089 2.158-.266a12.57 12.57 0 0 0 2.208-.767c-.012-.15-.023-.341-.034-.575a66.751 66.751 0 0 1-.008-1.35v-.915c0-.206.033-.384.1-.534a.748.748 0 0 1 .358-.358c.14-.067.32-.117.542-.15.228-.039.408-.067.541-.083v-.608h-9.563a9.108 9.108 0 0 1-.017-.567c0-.85.091-1.618.275-2.308.183-.688.444-1.263.783-1.724.344-.478.75-.835 1.217-1.075.466-.244.996-.366 1.59-.366.545 0 1.011.106 1.4.316a3.02 3.02 0 0 1 1 .833c.272.35.494.747.666 1.192.172.445.311.915.433 1.341h.683l-.075-4.132h-.666l-.342.566c-.378-.227-.813-.422-1.308-.583-.494-.161-1.074-.241-1.741-.241-.711 0-1.361.111-1.95.333a4.897 4.897 0 0 0-1.558.975 5.09 5.09 0 0 0-1.083 1.533 5.485 5.485 0 0 0-.642 2.009h-.933c-.111-.567-.286-1.103-.525-1.608a5.42 5.42 0 0 0-1.083-1.533 4.908 4.908 0 0 0-1.558-.975c-.589-.222-1.239-.333-1.95-.333z"
                        fill="#2F8D46"
                    />
                </svg>
            );
        case 'code360':
        case 'codestudio':
        case 'coding ninjas':
            return (
                <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden="true">
                    <path
                        d="M12 2C7.2 2 3.5 5.4 3.5 10.2V14c0 4.2 3.8 7.5 8.5 7.5s8.5-3.3 8.5-7.5v-3.8C20.5 5.4 16.8 2 12 2z"
                        fill="#F97316"
                    />
                    <path d="M5.2 9.5h13.6l-1.1 3.3H6.3L5.2 9.5z" fill="#18181B" />
                    <polygon points="8,10.3 10.8,11.1 8.4,12" fill="#FFFFFF" />
                    <polygon points="16,10.3 13.2,11.1 15.6,12" fill="#FFFFFF" />
                </svg>
            );
        case 'takeuforward':
            return (
                <svg viewBox="0 0 20 20" className="w-full h-full" aria-hidden="true">
                    <rect x="1" y="2" width="18" height="16" rx="4" fill="#DC2626" />
                    <text
                        x="10"
                        y="13.2"
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="8.5"
                        fontWeight="800"
                        fontFamily="Inter, system-ui, sans-serif"
                        letterSpacing="-0.4"
                    >
                        TU
                    </text>
                </svg>
            );
        case 'codeforces':
            return (
                <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden="true">
                    <rect x="2.5" y="9" width="4.5" height="12" rx="1.2" fill="#FACC15" />
                    <rect x="9.75" y="4" width="4.5" height="17" rx="1.2" fill="#2563EB" />
                    <rect x="17" y="11" width="4.5" height="10" rx="1.2" fill="#EF4444" />
                </svg>
            );
        case 'interviewbit':
            return (
                <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden="true">
                    <polygon points="12,3 14.8,5.8 12,8.6 9.2,5.8" fill="#5BC0BE" />
                    <polygon points="8.5,6.5 11.3,9.3 8.5,12.1 5.7,9.3" fill="#5BC0BE" />
                    <polygon points="15.5,6.5 18.3,9.3 15.5,12.1 12.7,9.3" fill="#7AD7D5" />
                    <polygon points="5,10 7.8,12.8 5,15.6 2.2,12.8" fill="#F4A261" />
                    <polygon points="12,10 14.8,12.8 12,15.6 9.2,12.8" fill="#F59E0B" />
                    <polygon points="19,10 21.8,12.8 19,15.6 16.2,12.8" fill="#E76F51" />
                    <polygon points="8.5,13.5 11.3,16.3 8.5,19.1 5.7,16.3" fill="#F4A261" />
                    <polygon points="15.5,13.5 18.3,16.3 15.5,19.1 12.7,16.3" fill="#E76F51" />
                </svg>
            );
        case 'codechef':
            return (
                <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden="true">
                    <path
                        d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm0 3.13c4.912 0 8.87 3.958 8.87 8.87 0 4.912-3.958 8.87-8.87 8.87-4.912 0-8.87-3.958-8.87-8.87 0-4.912 3.958-8.87 8.87-8.87zm-2.03 3.652c-1.726 0-3.13 1.404-3.13 3.13v4.174c0 1.726 1.404 3.13 3.13 3.13h4.06c1.726 0 3.13-1.404 3.13-3.13v-1.043h-2.086v1.043c0 .575-.469 1.044-1.044 1.044h-4.06c-.575 0-1.044-.469-1.044-1.044V9.913c0-.575.469-1.043 1.044-1.043h4.06c.575 0 1.044.468 1.044 1.043v1.044h2.086V9.913c0-1.726-1.404-3.13-3.13-3.13z"
                        fill="#5B4638"
                    />
                </svg>
            );
        case 'hackerrank':
            return (
                <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden="true">
                    <path
                        d="M12 2.5 20.5 7.4v9.2L12 21.5 3.5 16.6V7.4L12 2.5Z"
                        fill="#00B75E"
                    />
                    <path
                        d="M9 8v8M15 8v8M9 12h6"
                        stroke="#FFFFFF"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                    />
                </svg>
            );
        case 'hackerearth':
            return (
                <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden="true">
                    <circle cx="12" cy="12" r="11" fill="#2C3454" />
                    <path d="M7.5 6.8h2.2v4.3h4.6V6.8h2.2v10.4h-2.2v-4.2H9.7v4.2H7.5V6.8z" fill="#FFFFFF" />
                </svg>
            );
        case 'atcoder':
            return (
                <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden="true">
                    <circle cx="12" cy="11.5" r="8" fill="none" stroke="#18181B" strokeWidth="2.2" />
                    <path
                        d="M9.5 14.5L12 7.5l2.5 7M10.2 12.6h3.6"
                        stroke="#18181B"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        fill="none"
                    />
                </svg>
            );
        case 'algomaster':
            return (
                <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden="true">
                    <path
                        d="M12 3.2L4.2 19.5h3.3l1.7-3.8h5.6l1.7 3.8h3.3L12 3.2zm-1.6 9.7L12 9.2l1.6 3.7h-3.2z"
                        fill="#0EA5E9"
                    />
                </svg>
            );
        default:
            return <Globe className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />;
    }
};

/**
 * Displays the real website icon of the coding platform paired with its clean name.
 */
export const PlatformIndicator: React.FC<PlatformIndicatorProps> = ({
    link,
    externalReferences,
    interactive = true,
    compact = false,
}) => {
    const info = resolveProblemPlatformInfo(link, externalReferences);
    const hasValidLink = Boolean(link && link.trim() && link.trim() !== '#');

    const faviconDomain = useMemo(() => {
        const mapped = PLATFORM_FAVICON_DOMAIN[info.name.trim().toLowerCase()];
        if (mapped) return mapped;
        return extractHostname(link);
    }, [info.name, link]);

    const [imgFailed, setImgFailed] = useState(false);

    useEffect(() => {
        setImgFailed(false);
    }, [faviconDomain]);

    const iconUrl = faviconDomain
        ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(faviconDomain)}&sz=64`
        : null;

    const inner = (
        <span
            className={`inline-flex items-center gap-2.5 min-w-0 ${
                compact ? 'text-[13px]' : 'text-[14px]'
            } font-medium text-[var(--detail-text-primary)]`}
        >
            <span className="w-5 h-5 rounded-[5px] bg-white border border-black/10 dark:border-white/15 p-[2px] inline-flex items-center justify-center shrink-0 overflow-hidden">
                {iconUrl && !imgFailed ? (
                    <img
                        src={iconUrl}
                        alt=""
                        aria-hidden="true"
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() => setImgFailed(true)}
                        className="w-full h-full object-contain rounded-[3px]"
                    />
                ) : (
                    <PlatformFallbackMark platformName={info.name} />
                )}
            </span>
            <span className="truncate">{info.name}</span>
        </span>
    );

    if (interactive && hasValidLink) {
        return (
            <a
                href={link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center max-w-full hover:text-[var(--detail-mint)] transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--detail-mint)]"
                title={`Open problem on ${info.name}`}
            >
                {inner}
            </a>
        );
    }

    return inner;
};
