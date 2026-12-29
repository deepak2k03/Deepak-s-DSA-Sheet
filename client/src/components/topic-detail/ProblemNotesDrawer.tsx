import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, FileText, Loader2, Trash2, X } from 'lucide-react';
import { PlatformIndicator, type ExternalReferenceItem } from './PlatformIndicator';

export interface DrawerProblemMeta {
    id: number;
    title: string;
    difficulty: 'Easy' | 'Medium' | 'Hard';
    link?: string;
    externalReferences?: ExternalReferenceItem[];
}

interface ProblemNotesDrawerProps {
    problem: DrawerProblemMeta | null;
    initialText: string;
    onClose: () => void;
    onSave: (problemId: number, noteText: string) => Promise<boolean>;
    returnFocusTo?: HTMLElement | null;
}

const DRAWER_EXIT_MS = 220;

const getDifficultyTextClass = (difficulty: 'Easy' | 'Medium' | 'Hard'): string => {
    if (difficulty === 'Easy') return 'text-[var(--detail-easy)]';
    if (difficulty === 'Medium') return 'text-[var(--detail-medium)]';
    return 'text-[var(--detail-hard)]';
};

/**
 * Accessible right-side slide-over problem notes drawer with smooth enter/exit
 * slide animations, unsaved-changes guard, and automatic focus restoration.
 */
export const ProblemNotesDrawer: React.FC<ProblemNotesDrawerProps> = ({
    problem,
    initialText,
    onClose,
    onSave,
    returnFocusTo,
}) => {
    const [mountedProblem, setMountedProblem] = useState<DrawerProblemMeta | null>(problem);
    const [savedTextSnapshot, setSavedTextSnapshot] = useState(initialText);
    const [isClosing, setIsClosing] = useState(false);
    const [draft, setDraft] = useState(initialText);
    const [saving, setSaving] = useState(false);
    const [confirmDiscard, setConfirmDiscard] = useState(false);

    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const returnFocusTargetRef = useRef<HTMLElement | null>(null);
    const exitTimerRef = useRef<number | null>(null);

    const isDirty = draft !== savedTextSnapshot;

    useEffect(() => {
        if (returnFocusTo) {
            returnFocusTargetRef.current = returnFocusTo;
        }
    }, [returnFocusTo]);

    useEffect(() => {
        return () => {
            if (exitTimerRef.current !== null) {
                window.clearTimeout(exitTimerRef.current);
            }
        };
    }, []);

    // Manage smooth enter & slide-out exit lifecycle across problem open/close transitions.
    useEffect(() => {
        if (problem) {
            if (exitTimerRef.current !== null) {
                window.clearTimeout(exitTimerRef.current);
                exitTimerRef.current = null;
            }

            const shouldResetDraft =
                !mountedProblem || mountedProblem.id !== problem.id || isClosing;

            setMountedProblem(problem);
            setIsClosing(false);

            if (shouldResetDraft) {
                setSavedTextSnapshot(initialText);
                setDraft(initialText);
                setConfirmDiscard(false);
                setSaving(false);

                requestAnimationFrame(() => {
                    const el = textareaRef.current;
                    if (el) {
                        el.focus({ preventScroll: true });
                        const end = el.value.length;
                        el.setSelectionRange(end, end);
                    }
                });
            }
            return;
        }

        if (!problem && mountedProblem && !isClosing) {
            setIsClosing(true);
            setConfirmDiscard(false);

            const target = returnFocusTargetRef.current;
            if (target && typeof target.focus === 'function') {
                requestAnimationFrame(() => {
                    target.focus({ preventScroll: true });
                });
            }

            const prefersReduced =
                typeof window.matchMedia === 'function' &&
                window.matchMedia('(prefers-reduced-motion: reduce)').matches;

            exitTimerRef.current = window.setTimeout(
                () => {
                    setMountedProblem(null);
                    setIsClosing(false);
                    exitTimerRef.current = null;
                },
                prefersReduced ? 0 : DRAWER_EXIT_MS
            );
        }
    }, [problem, initialText, mountedProblem, isClosing]);

    const finalizeClose = useCallback(() => {
        if (isClosing) return;
        setConfirmDiscard(false);
        onClose();
    }, [isClosing, onClose]);

    const requestClose = useCallback(() => {
        if (saving || isClosing) return;
        if (isDirty) {
            setConfirmDiscard(true);
            return;
        }
        finalizeClose();
    }, [saving, isClosing, isDirty, finalizeClose]);

    const handleSave = useCallback(async () => {
        if (!mountedProblem || saving || isClosing) return;
        setSaving(true);
        const ok = await onSave(mountedProblem.id, draft);
        setSaving(false);
        if (ok) {
            setSavedTextSnapshot(draft);
            setConfirmDiscard(false);
            finalizeClose();
        }
    }, [mountedProblem, saving, isClosing, onSave, draft, finalizeClose]);

    useEffect(() => {
        if (!problem || isClosing) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                if (confirmDiscard) {
                    setConfirmDiscard(false);
                } else {
                    requestClose();
                }
            } else if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                event.preventDefault();
                if (isDirty && !saving) {
                    void handleSave();
                }
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [problem, isClosing, confirmDiscard, requestClose, isDirty, saving, handleSave]);

    if (!mountedProblem || typeof document === 'undefined') {
        return null;
    }

    return createPortal(
        <div
            className={`fixed inset-0 z-50 flex justify-end ${
                isClosing ? 'pointer-events-none' : ''
            }`}
            role="dialog"
            aria-modal={!isClosing}
            aria-labelledby="problem-notes-drawer-title"
        >
            {/* Fading backdrop without shifting table scroll position */}
            <div
                aria-hidden="true"
                onClick={requestClose}
                className={`fixed inset-0 bg-black/55 backdrop-blur-[1px] ${
                    isClosing ? 'detail-backdrop-exit' : 'detail-backdrop-enter'
                }`}
            />

            {/* Right-edge slide-over panel */}
            <aside
                className={`relative z-10 w-full sm:w-[460px] max-w-[100vw] h-full flex flex-col bg-[var(--detail-drawer-bg)] border-l border-[var(--detail-border)] shadow-2xl ${
                    isClosing ? 'detail-drawer-exit' : 'detail-drawer-enter'
                }`}
            >
                {/* Drawer Header */}
                <div className="flex items-start justify-between gap-4 px-5 sm:px-6 pt-5 pb-4 border-b border-[var(--detail-border)]">
                    <div className="min-w-0 space-y-1.5">
                        <div className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[var(--detail-mint)]">
                            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Problem Notes</span>
                        </div>
                        <h2
                            id="problem-notes-drawer-title"
                            className="text-[18px] font-bold text-[var(--detail-text-primary)] leading-snug break-words"
                        >
                            {mountedProblem.title}
                        </h2>
                        <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[13px]">
                            <PlatformIndicator
                                link={mountedProblem.link}
                                externalReferences={mountedProblem.externalReferences}
                                interactive={false}
                                compact
                            />
                            <span
                                aria-hidden="true"
                                className="w-1 h-1 rounded-full bg-[var(--detail-input-border)]"
                            />
                            <span
                                className={`font-semibold ${getDifficultyTextClass(
                                    mountedProblem.difficulty
                                )}`}
                            >
                                {mountedProblem.difficulty}
                            </span>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={requestClose}
                        aria-label="Close problem notes drawer"
                        className="shrink-0 w-8 h-8 rounded-[8px] flex items-center justify-center text-[var(--detail-text-muted)] hover:text-[var(--detail-text-primary)] hover:bg-[var(--detail-row-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--detail-mint)]"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Drawer Body */}
                <div className="flex-1 flex flex-col p-5 sm:p-6 overflow-y-auto">
                    <label
                        htmlFor="problem-notes-textarea"
                        className="text-[13px] font-medium text-[var(--detail-text-secondary)] mb-2"
                    >
                        Key approach, intuition, edge cases, and time/space complexity
                    </label>
                    <textarea
                        ref={textareaRef}
                        id="problem-notes-textarea"
                        value={draft}
                        onChange={(e) => {
                            setDraft(e.target.value);
                            if (confirmDiscard) setConfirmDiscard(false);
                        }}
                        placeholder="Write your notes for this problem... (Markdown or plain text supported)"
                        className="flex-1 min-h-[260px] w-full resize-none rounded-[12px] bg-[var(--detail-input-bg)] border border-[var(--detail-input-border)] p-4 text-[14.5px] leading-relaxed text-[var(--detail-text-primary)] placeholder:text-[var(--detail-text-muted)] focus:outline-none focus:border-[var(--detail-mint)] focus:ring-1 focus:ring-[var(--detail-mint)]/25 transition-colors font-sans"
                    />
                    <div className="mt-2.5 flex items-center justify-between text-[12px] text-[var(--detail-text-muted)]">
                        <span>Ctrl/Cmd + Enter to save</span>
                        <span className="tabular-nums font-mono">{draft.length} chars</span>
                    </div>
                </div>

                {/* Unsaved Confirmation Strip or Standard Action Footer */}
                {confirmDiscard ? (
                    <div className="px-5 sm:px-6 py-4 border-t border-[var(--detail-border)] bg-amber-500/10 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-[13.5px] font-medium text-[var(--detail-medium)]">
                            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Discard unsaved note changes?</span>
                        </div>
                        <div className="flex items-center gap-2 ml-auto">
                            <button
                                type="button"
                                onClick={() => setConfirmDiscard(false)}
                                className="h-[34px] px-3 rounded-[9px] border border-[var(--detail-border)] bg-[var(--detail-progress-bg)] text-[13px] font-medium text-[var(--detail-text-primary)] hover:border-[var(--detail-input-border)] transition-colors"
                            >
                                Keep editing
                            </button>
                            <button
                                type="button"
                                onClick={finalizeClose}
                                className="h-[34px] px-3 rounded-[9px] bg-rose-500/15 border border-rose-500/35 text-[13px] font-semibold text-rose-400 hover:bg-rose-500/25 transition-colors"
                            >
                                Discard
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="px-5 sm:px-6 py-4 border-t border-[var(--detail-border)] bg-[var(--detail-progress-bg)] flex items-center justify-between gap-3">
                        <div>
                            {draft.trim().length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setDraft('')}
                                    disabled={saving}
                                    className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--detail-text-muted)] hover:text-rose-400 transition-colors disabled:opacity-50"
                                >
                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Clear</span>
                                </button>
                            )}
                        </div>

                        <div className="flex items-center gap-2.5">
                            <button
                                type="button"
                                onClick={requestClose}
                                disabled={saving}
                                className="h-[38px] px-4 rounded-[10px] border border-[var(--detail-border)] bg-transparent text-[13.5px] font-medium text-[var(--detail-text-secondary)] hover:text-[var(--detail-text-primary)] hover:border-[var(--detail-input-border)] transition-colors disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={() => void handleSave()}
                                disabled={saving || !isDirty}
                                className="inline-flex items-center justify-center gap-2 h-[38px] px-4 rounded-[10px] bg-[var(--detail-btn-bg)] hover:bg-[var(--detail-btn-hover)] text-[var(--detail-btn-text)] text-[13.5px] font-semibold transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                            >
                                {saving ? (
                                    <>
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                        <span>Saving...</span>
                                    </>
                                ) : (
                                    <span>{isDirty ? 'Save note' : 'Saved'}</span>
                                )}
                            </button>
                        </div>
                    </div>
                )}
            </aside>
        </div>,
        document.body
    );
};
