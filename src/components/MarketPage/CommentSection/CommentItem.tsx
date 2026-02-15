"use client";

import { useState } from "react";
import { cn } from "@/utils/classNames";
import type { Comment } from "@/hooks/useComments";

interface CommentItemProps {
  comment: Comment;
  isReply?: boolean;
}

function formatTimeAgo(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffDays > 0) return `${diffDays}d ago`;
  if (diffHours > 0) return `${diffHours}h ago`;
  if (diffMins > 0) return `${diffMins}m ago`;
  return "Just now";
}

function formatPosition(size: number): string {
  if (size >= 1000000) return `${(size / 1000000).toFixed(1)}M`;
  if (size >= 1000) return `${(size / 1000).toFixed(1)}K`;
  return size.toFixed(0);
}

export default function CommentItem({ comment, isReply = false }: CommentItemProps) {
  const [showReplies, setShowReplies] = useState(false);
  const hasReplies = comment.replies && comment.replies.length > 0;

  // Determine outcome color based on position
  const getOutcomeColor = (outcome?: string) => {
    if (!outcome) return "text-muted-foreground";
    const lower = outcome.toLowerCase();
    if (lower === "yes" || lower.includes("yes")) return "text-green-400";
    if (lower === "no" || lower.includes("no")) return "text-red-400";
    return "text-blue-400";
  };

  return (
    <div className={cn("py-3", isReply && "ml-10 border-l border-border/50 pl-4")}>
      {/* Comment Header */}
      <div className="flex items-start gap-2">
        {/* Avatar */}
        <div className="flex-shrink-0">
          {comment.user.profileImage ? (
            <img
              src={comment.user.profileImage}
              alt=""
              className="w-8 h-8 rounded-full object-cover"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white text-xs font-bold">
              {comment.user.username.charAt(0).toUpperCase()}
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* User Info Row */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium text-sm text-foreground">
              {comment.user.username}
            </span>
            
            {/* Position Badge */}
            {comment.position && comment.position.size > 0 && (
              <span className={cn(
                "text-xs font-medium",
                getOutcomeColor(comment.position.outcome)
              )}>
                {formatPosition(comment.position.size)} {comment.position.outcome}
                {comment.position.avgPrice > 0 && (
                  <span className="text-muted-foreground ml-0.5">
                    ({(comment.position.avgPrice * 100).toFixed(0)}¢)
                  </span>
                )}
              </span>
            )}
            
            {/* Timestamp */}
            <span className="text-xs text-muted-foreground">
              {formatTimeAgo(comment.createdAt)}
            </span>
          </div>

          {/* Comment Text */}
          <p className="mt-1 text-sm text-foreground/90 whitespace-pre-wrap break-words">
            {comment.text}
          </p>

          {/* Actions Row */}
          <div className="flex items-center gap-4 mt-2">
            <button className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors">
              <HeartIcon className="w-3.5 h-3.5" />
              <span>{comment.likes || 0}</span>
            </button>
            <button className="text-xs text-muted-foreground hover:text-foreground transition-colors">
              Reply
            </button>
          </div>

          {/* Replies Toggle */}
          {hasReplies && !isReply && (
            <button
              onClick={() => setShowReplies(!showReplies)}
              className="flex items-center gap-1 mt-2 text-xs text-primary hover:text-primary/80 transition-colors"
            >
              <ChevronIcon className={cn("w-3 h-3 transition-transform", showReplies && "rotate-90")} />
              <span>
                {showReplies ? "Hide" : "Show"} {comment.replies!.length}{" "}
                {comment.replies!.length === 1 ? "Reply" : "Replies"}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Nested Replies */}
      {hasReplies && showReplies && (
        <div className="mt-2">
          {comment.replies!.map((reply) => (
            <CommentItem key={reply.id} comment={reply} isReply />
          ))}
        </div>
      )}
    </div>
  );
}

function HeartIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
      />
    </svg>
  );
}

function ChevronIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M9 5l7 7-7 7"
      />
    </svg>
  );
}
