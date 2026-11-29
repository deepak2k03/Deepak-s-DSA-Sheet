import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  RotateCcw,
  Maximize2,
  Minimize2,
  ExternalLink,
  Code2,
  Sparkles,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

interface VisualizerFrameProps {
  src: string;
  title: string;
  status?: 'available' | 'unavailable';
  aspectRatio?: 'video' | 'square' | 'tall';
  className?: string;
  showOpenNewTab?: boolean;
}

export const VisualizerFrame: React.FC<VisualizerFrameProps> = ({
  src,
  title,
  status = 'available',
  aspectRatio = 'video',
  className = '',
  showOpenNewTab = false,
}) => {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const frameBodyRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const fitIframeContent = useCallback(() => {
    const iframe = iframeRef.current;
    const container = frameBodyRef.current;
    if (!iframe || !container) return;

    try {
      const doc = iframe.contentDocument;
      if (!doc || !doc.documentElement || !doc.body) return;

      doc.documentElement.style.zoom = '1';
      doc.documentElement.style.overflow = 'hidden';
      doc.body.style.overflow = 'hidden';

      const availW = container.clientWidth;
      const availH = container.clientHeight;
      if (!availW || !availH) return;

      const naturalW = Math.max(doc.documentElement.scrollWidth, doc.body.scrollWidth);
      const naturalH = Math.max(doc.documentElement.scrollHeight, doc.body.scrollHeight);

      const scaleX = naturalW > availW ? availW / naturalW : 1;
      const scaleY = naturalH > availH ? availH / naturalH : 1;
      const scale = Math.max(0.5, Math.min(1, scaleX, scaleY));

      doc.documentElement.style.zoom = scale < 0.995 ? String(scale) : '1';
    } catch {
      // Cross-origin iframe cannot be inspected
    }
  }, []);

  // Re-fit iframe content when container resizes or fullscreen toggles
  useEffect(() => {
    const el = frameBodyRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => {
      fitIframeContent();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [fitIframeContent]);

  // Sync fullscreen state
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const handleReload = () => {
    if (iframeRef.current) {
      setIsLoading(true);
      setHasError(false);
      // Force iframe refresh
      const currentSrc = iframeRef.current.src;
      iframeRef.current.src = '';
      setTimeout(() => {
        if (iframeRef.current) {
          iframeRef.current.src = currentSrc;
        }
      }, 50);
    }
  };

  const handleToggleFullscreen = async () => {
    if (!containerRef.current) return;

    try {
      if (!document.fullscreenElement) {
        await containerRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (err) {
      console.error('Fullscreen request failed:', err);
    }
  };

  const aspectClass = {
    video: 'aspect-[16/9] min-h-[420px]',
    square: 'aspect-square min-h-[380px]',
    tall: 'h-[calc(100vh-11.5rem)] min-h-[380px]',
  }[aspectRatio];

  return (
    <div
      ref={containerRef}
      className={`group relative flex flex-col rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden transition-all ${
        isFullscreen ? 'h-screen w-screen rounded-none border-none p-0' : ''
      } ${className}`}
    >
      {/* Frame Header Bar */}
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-4 py-2 sm:px-5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`h-2 w-2 rounded-full shrink-0 ${
              status === 'available' ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
          />
          <span className="text-xs sm:text-sm font-semibold tracking-tight text-[var(--text-primary)] truncate">
            {title}
          </span>
          {status !== 'available' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20 shrink-0">
              <AlertCircle size={11} />
              Draft
            </span>
          )}
        </div>

        {/* Toolbar Controls */}
        <div className="flex items-center gap-1 sm:gap-2">
          {/* Reload / Restart */}
          <button
            onClick={handleReload}
            title="Reload Animation"
            aria-label="Reload Animation"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] active:scale-95"
          >
            <RotateCcw size={15} />
          </button>

          {/* Open in new tab (hidden by default to protect code) */}
          {showOpenNewTab && (
            <a
              href={src}
              target="_blank"
              rel="noopener noreferrer"
              title="Open HTML in new tab"
              aria-label="Open HTML in new tab"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] active:scale-95"
            >
              <ExternalLink size={15} />
            </a>
          )}

          {/* Fullscreen Toggle */}
          <button
            onClick={handleToggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] active:scale-95"
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
        </div>
      </div>

      {/* Frame Body / Iframe Area */}
      <div
        ref={frameBodyRef}
        className={`relative w-full bg-[var(--bg-base)] overflow-hidden ${isFullscreen ? 'flex-1 h-[calc(100vh-44px)]' : aspectClass}`}
      >
        {/* Loading Spinner */}
        {isLoading && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[var(--bg-base)]/90 backdrop-blur-sm transition-opacity">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500/20 border-t-emerald-400" />
            <span className="mt-3 text-xs font-medium text-[var(--text-muted)]">
              Loading visualizer runtime...
            </span>
          </div>
        )}

        {/* Sandboxed Iframe (origin isolated with same-origin per project rules) */}
        <iframe
          ref={iframeRef}
          src={src}
          title={title}
          scrolling="no"
          onLoad={() => {
            setIsLoading(false);
            fitIframeContent();
            setTimeout(fitIframeContent, 150);
          }}
          onError={() => {
            setIsLoading(false);
            setHasError(true);
          }}
          sandbox="allow-scripts allow-same-origin allow-forms allow-modals"
          loading="lazy"
          style={{ backgroundColor: '#0a0a0a', colorScheme: 'dark' }}
          className="absolute inset-0 h-full w-full border-0 bg-[#0a0a0a]"
        />

        {/* Load Failure Fallback Card */}
        {hasError && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#0a0a0a] p-6 text-center">
            <AlertCircle className="h-10 w-10 text-amber-400 mb-3" />
            <h4 className="text-sm font-bold text-white mb-1">Failed to load visualizer</h4>
            <p className="text-xs text-slate-400 max-w-sm mb-4">
              The animation could not be loaded. Please ensure the backend server is running and try reloading.
            </p>
            <button
              type="button"
              onClick={handleReload}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500/20 text-teal-300 border border-teal-500/30 px-3.5 py-1.5 text-xs font-semibold hover:bg-teal-500/30 transition"
            >
              <RotateCcw size={13} />
              Retry
            </button>
          </div>
        )}

        {/* Developer Guidance Banner when marked as unavailable */}
        {status === 'unavailable' && (
          <div className="absolute bottom-3 left-3 right-3 z-20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/95 p-3.5 backdrop-blur-md shadow-lg dark:border-amber-500/30 dark:bg-[#16120b]/90">
            <div className="flex items-start gap-2.5">
              <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-400">
                <Code2 size={13} />
              </div>
              <div className="text-xs">
                <p className="font-semibold text-amber-800 dark:text-amber-300">
                  Animation draft awaiting code
                </p>
                <p className="text-amber-700/80 dark:text-amber-200/70 mt-0.5">
                  Upload HTML animation file to Cloudflare R2 via Admin Panel or paste into code editor.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 text-[11px]">
              <span className="text-[var(--text-muted)]">
                Then set <code className="text-emerald-700 dark:text-emerald-400 font-mono font-semibold">status: 'Live'</code> to publish
              </span>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default VisualizerFrame;
