"use client";

import { useQuery } from "@tanstack/react-query";

export interface CommentUser {
  id: string;
  username: string;
  profileImage?: string;
  address?: string;
}

export interface CommentPosition {
  tokenId: string;
  outcome: string;
  size: number;
  avgPrice: number;
}

export interface Comment {
  id: string;
  text: string;
  createdAt: string;
  user: CommentUser;
  position?: CommentPosition;
  parentId?: string;
  replies?: Comment[];
  replyCount?: number;
  likes?: number;
}

interface UseCommentsOptions {
  eventSlug?: string;
  marketSlug?: string;
  enabled?: boolean;
}

export interface CommentsResult {
  comments: Comment[];
  unavailable?: boolean;
  message?: string;
}

async function fetchComments(eventSlug?: string, marketSlug?: string): Promise<CommentsResult> {
  const params = new URLSearchParams();
  if (eventSlug) params.set("eventSlug", eventSlug);
  if (marketSlug) params.set("marketSlug", marketSlug);

  const response = await fetch(`/api/polymarket/comments?${params.toString()}`);
  
  if (!response.ok) {
    throw new Error("Failed to fetch comments");
  }

  const data = await response.json();
  
  // Check if API returned unavailable flag
  if (data.unavailable) {
    return { 
      comments: [], 
      unavailable: true, 
      message: data.message || "Comments not available" 
    };
  }
  
  // Handle test data format (comments nested in object)
  if (data.comments && Array.isArray(data.comments)) {
    return { 
      comments: normalizeComments(data.comments),
      // Preserve isTestData flag if present
      ...(data.isTestData ? { isTestData: true } : {}),
    };
  }
  
  // Transform API response to our Comment format
  // The Polymarket API format may vary, so we normalize it here
  if (Array.isArray(data)) {
    return { comments: normalizeComments(data) };
  }
  
  return { comments: [] };
}

function normalizeComments(rawComments: unknown[]): Comment[] {
  // Build a map of comments by ID
  const commentMap = new Map<string, Comment>();
  const rootComments: Comment[] = [];

  for (const raw of rawComments) {
    const r = raw as Record<string, unknown>;
    
    // Handle nested replies that are already in the data (test data format)
    const nestedReplies = Array.isArray(r.replies) 
      ? normalizeComments(r.replies as unknown[]) 
      : [];
    
    const comment: Comment = {
      id: String(r.id || r._id || Math.random()),
      text: String(r.text || r.content || r.body || ""),
      createdAt: String(r.createdAt || r.created_at || r.timestamp || new Date().toISOString()),
      user: normalizeUser(r.user || r.author || r),
      position: normalizePosition(r.position || r.userPosition),
      parentId: r.parentId ? String(r.parentId) : r.parent ? String(r.parent) : undefined,
      replies: nestedReplies,
      replyCount: nestedReplies.length,
      likes: typeof r.likes === "number" ? r.likes : 0,
    };
    commentMap.set(comment.id, comment);
  }

  // Organize into tree structure (for flat API data with parentId references)
  for (const comment of commentMap.values()) {
    if (comment.parentId && commentMap.has(comment.parentId)) {
      const parent = commentMap.get(comment.parentId)!;
      parent.replies = parent.replies || [];
      // Only add if not already added (avoid duplicates from nested replies)
      if (!parent.replies.find(r => r.id === comment.id)) {
        parent.replies.push(comment);
        parent.replyCount = (parent.replyCount || 0) + 1;
      }
    } else if (!comment.parentId) {
      rootComments.push(comment);
    }
  }

  // Sort by date (newest first for root, oldest first for replies)
  rootComments.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  for (const comment of commentMap.values()) {
    if (comment.replies && comment.replies.length > 0) {
      comment.replies.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    }
  }

  return rootComments;
}

function normalizeUser(raw: unknown): CommentUser {
  if (!raw || typeof raw !== "object") {
    return { id: "unknown", username: "Anonymous" };
  }
  
  const r = raw as Record<string, unknown>;
  return {
    id: String(r.id || r._id || r.address || "unknown"),
    username: String(r.username || r.name || r.displayName || shortenAddress(r.address as string) || "Anonymous"),
    profileImage: r.profileImage as string || r.avatar as string || r.image as string || undefined,
    address: r.address as string || undefined,
  };
}

function normalizePosition(raw: unknown): CommentPosition | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  
  const r = raw as Record<string, unknown>;
  const size = Number(r.size || r.amount || r.shares || 0);
  
  if (size <= 0) return undefined;
  
  return {
    tokenId: String(r.tokenId || r.asset || ""),
    outcome: String(r.outcome || r.outcomeName || "Yes"),
    size,
    avgPrice: Number(r.avgPrice || r.averagePrice || r.price || 0),
  };
}

function shortenAddress(address?: string): string | undefined {
  if (!address) return undefined;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export default function useComments(options: UseCommentsOptions) {
  const { eventSlug, marketSlug, enabled = true } = options;

  return useQuery<CommentsResult>({
    queryKey: ["comments", eventSlug, marketSlug],
    queryFn: () => fetchComments(eventSlug, marketSlug),
    enabled: enabled && !!(eventSlug || marketSlug),
    staleTime: 60 * 1000, // 1 minute
    refetchInterval: 60 * 1000, // Refresh every minute
  });
}
