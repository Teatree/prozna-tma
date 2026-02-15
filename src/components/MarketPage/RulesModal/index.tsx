"use client";

/**
 * RulesModal - Popup modal displaying market resolution rules
 * 
 * Shows the description/rules for how a market will be resolved.
 * Uses a portal to render outside the normal DOM hierarchy.
 */

import { useEffect, useCallback } from "react";
import Portal from "@/components/Portal";

interface RulesModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  rules?: string;
  resolutionSource?: string;
}

export default function RulesModal({
  isOpen,
  onClose,
  title,
  rules,
  resolutionSource,
}: RulesModalProps) {
  // Close on escape key
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    },
    [onClose]
  );

  useEffect(() => {
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [isOpen, handleKeyDown]);

  if (!isOpen) return null;

  return (
    <Portal>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
        <div
          className="bg-card border border-border rounded-xl shadow-2xl max-w-lg w-full max-h-[80vh] overflow-hidden pointer-events-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-border">
            <h2 className="text-lg font-semibold text-foreground">
              Market Rules
            </h2>
            <button
              onClick={onClose}
              className="p-1 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>

          {/* Content */}
          <div className="px-6 py-4 overflow-y-auto max-h-[60vh]">
            {/* Market Title */}
            <h3 className="text-base font-medium text-foreground mb-4">
              {title}
            </h3>

            {/* Rules/Description */}
            {rules ? (
              <div className="space-y-4">
                <div>
                  <h4 className="text-sm font-medium text-muted-foreground mb-2">
                    Resolution Rules
                  </h4>
                  <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">
                    {rules}
                  </p>
                </div>

                {/* Resolution Source */}
                {resolutionSource && (
                  <div>
                    <h4 className="text-sm font-medium text-muted-foreground mb-2">
                      Resolution Source
                    </h4>
                    <a
                      href={resolutionSource}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-primary hover:underline break-all"
                    >
                      {resolutionSource}
                    </a>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No resolution rules available for this market.
              </p>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-border">
            <button
              onClick={onClose}
              className="w-full py-2 px-4 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </Portal>
  );
}
