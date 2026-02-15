"use client";

import { useState } from "react";
import { cn } from "@/utils/classNames";
import useComments, { type Comment } from "@/hooks/useComments";
import CommentItem from "./CommentItem";
import TopHolders from "./TopHolders";

interface CommentSectionProps {
  eventSlug: string;
  marketId?: string;
}

type TabType = "comments" | "holders";

export default function CommentSection({ eventSlug, marketId }: CommentSectionProps) {
  const [activeTab, setActiveTab] = useState<TabType>("comments");
  
  const { data, isLoading, error } = useComments({
    eventSlug,
    enabled: activeTab === "comments",
  });
  
  const comments = data?.comments || [];
  const isUnavailable = data?.unavailable;

  const tabs: { id: TabType; label: string }[] = [
    { id: "comments", label: "Comments" },
    { id: "holders", label: "Top Holders" },
  ];

  return (
    <div className="border-t border-border">
      {/* Tab Headers */}
      <div className="flex items-center gap-1 px-4 pt-3 border-b border-border">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "px-4 py-2 text-sm font-medium transition-colors relative",
              activeTab === tab.id
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {tab.label}
            {activeTab === tab.id && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />
            )}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="p-4">
        {activeTab === "comments" && (
          <CommentsTab
            comments={comments}
            isLoading={isLoading}
            error={error}
            isUnavailable={isUnavailable}
          />
        )}
        {activeTab === "holders" && (
          <TopHolders eventSlug={eventSlug} marketId={marketId} />
        )}
      </div>
    </div>
  );
}

interface CommentsTabProps {
  comments: Comment[];
  isLoading: boolean;
  error: Error | null;
  isUnavailable?: boolean;
}

function CommentsTab({ comments, isLoading, error, isUnavailable }: CommentsTabProps) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="flex items-center gap-2 text-muted-foreground">
          <div className="w-4 h-4 border-2 border-muted-foreground/30 border-t-muted-foreground rounded-full animate-spin" />
          <span className="text-sm">Loading comments...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <p className="text-sm">Failed to load comments</p>
      </div>
    );
  }

  if (isUnavailable) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-muted flex items-center justify-center">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
        </div>
        <p className="text-sm font-medium">Comments not available</p>
        <p className="text-xs mt-1 opacity-60">
          View comments on <a href="https://polymarket.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Polymarket.com</a>
        </p>
      </div>
    );
  }

  if (!comments || comments.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <p className="text-sm">No comments yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Sort Options */}
      <div className="flex items-center gap-3">
        <select className="bg-muted border border-border rounded px-2 py-1 text-xs text-foreground">
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
          <option value="popular">Most Popular</option>
        </select>
        
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer">
          <input type="checkbox" className="rounded border-border" />
          <span>Holders</span>
        </label>
        
        <span className="text-xs text-muted-foreground ml-auto">
          ⚠️ Beware of external links.
        </span>
      </div>

      {/* Comments List */}
      <div className="space-y-1">
        {comments.map((comment) => (
          <CommentItem key={comment.id} comment={comment} />
        ))}
      </div>
    </div>
  );
}
