"use client";

/**
 * Notification - Stacking toast notification component
 * Displays multiple notifications at bottom-right of the screen
 */

import { useEffect, useState, useCallback } from "react";
import { X, Check, AlertCircle } from "lucide-react";

export interface NotificationData {
  id: string;
  message: string;
  type: "success" | "error";
}

interface NotificationProps {
  notifications: NotificationData[];
  onDismiss: (id: string) => void;
}

// Individual notification item
function NotificationItem({
  notification,
  onDismiss,
}: {
  notification: NotificationData;
  onDismiss: () => void;
}) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Trigger entrance animation
    const enterTimer = setTimeout(() => setIsVisible(true), 10);

    // Auto-dismiss after 3 seconds
    const dismissTimer = setTimeout(() => {
      setIsVisible(false);
      setTimeout(onDismiss, 300); // Wait for fade out animation
    }, 3000);

    return () => {
      clearTimeout(enterTimer);
      clearTimeout(dismissTimer);
    };
  }, [onDismiss]);

  const handleDismiss = useCallback(() => {
    setIsVisible(false);
    setTimeout(onDismiss, 300);
  }, [onDismiss]);

  return (
    <div
      className={`transition-all duration-300 ${
        isVisible ? "opacity-100 translate-x-0" : "opacity-0 translate-x-4"
      }`}
    >
      <div
        className={`flex items-start gap-3 px-4 py-3 rounded-lg shadow-lg border ${
          notification.type === "success"
            ? "bg-emerald-950/90 border-emerald-700/50 text-emerald-100"
            : "bg-red-950/90 border-red-700/50 text-red-100"
        }`}
      >
        <div
          className={`mt-0.5 p-1 rounded-full ${
            notification.type === "success" ? "bg-emerald-600" : "bg-red-600"
          }`}
        >
          {notification.type === "success" ? (
            <Check className="w-3 h-3 text-white" />
          ) : (
            <AlertCircle className="w-3 h-3 text-white" />
          )}
        </div>
        <div className="flex-1 min-w-0 max-w-[280px]">
          <p className="text-sm font-medium whitespace-pre-line">{notification.message}</p>
        </div>
        <button
          onClick={handleDismiss}
          className="text-current opacity-60 hover:opacity-100 transition-opacity"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export default function Notification({ notifications, onDismiss }: NotificationProps) {
  if (notifications.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col-reverse gap-2">
      {notifications.map((notification) => (
        <NotificationItem
          key={notification.id}
          notification={notification}
          onDismiss={() => onDismiss(notification.id)}
        />
      ))}
    </div>
  );
}
