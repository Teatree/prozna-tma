import { z } from "zod";

import { PolymarketMarketSchema } from "@/types/polymarket-market";
import {
  CategorySchema,
  ImageOptimizedSchema,
  TagSchema,
} from "@/types/polymarket-shared";

const CollectionSchema = z
  .object({
    id: z.string().nullish(),
    ticker: z.string().nullish(),
    slug: z.string().nullish(),
    title: z.string().nullish(),
    subtitle: z.string().nullish(),
    collectionType: z.string().nullish(),
    description: z.string().nullish(),
    tags: z.string().nullish(),
    image: z.string().nullish(),
    icon: z.string().nullish(),
    headerImage: z.string().nullish(),
    layout: z.string().nullish(),
    active: z.boolean().nullish(),
    closed: z.boolean().nullish(),
    archived: z.boolean().nullish(),
    new: z.boolean().nullish(),
    featured: z.boolean().nullish(),
    restricted: z.boolean().nullish(),
    isTemplate: z.boolean().nullish(),
    templateVariables: z.string().nullish(),
    publishedAt: z.string().nullish(),
    createdBy: z.string().nullish(),
    updatedBy: z.string().nullish(),
    createdAt: z.string().nullish(),
    updatedAt: z.string().nullish(),
    commentsEnabled: z.boolean().nullish(),
    imageOptimized: ImageOptimizedSchema.nullish(),
    iconOptimized: ImageOptimizedSchema.nullish(),
    headerImageOptimized: ImageOptimizedSchema.nullish(),
  })
  .catchall(z.unknown());

const SeriesSchema = z
  .object({
    id: z.string().nullish(),
    ticker: z.string().nullish(),
    slug: z.string().nullish(),
    title: z.string().nullish(),
    subtitle: z.string().nullish(),
    seriesType: z.string().nullish(),
    recurrence: z.string().nullish(),
    description: z.string().nullish(),
    image: z.string().nullish(),
    icon: z.string().nullish(),
    layout: z.string().nullish(),
    active: z.boolean().nullish(),
    closed: z.boolean().nullish(),
    archived: z.boolean().nullish(),
    new: z.boolean().nullish(),
    featured: z.boolean().nullish(),
    restricted: z.boolean().nullish(),
    isTemplate: z.boolean().nullish(),
    templateVariables: z.boolean().nullish(),
    publishedAt: z.string().nullish(),
    createdBy: z.string().nullish(),
    updatedBy: z.string().nullish(),
    createdAt: z.string().nullish(),
    updatedAt: z.string().nullish(),
    commentsEnabled: z.boolean().nullish(),
    competitive: z.union([z.string(), z.number()]).nullish(),
    volume24hr: z.number().nullish(),
    volume: z.number().nullish(),
    liquidity: z.number().nullish(),
    startDate: z.string().nullish(),
    pythTokenID: z.string().nullish(),
    cgAssetName: z.string().nullish(),
    score: z.number().nullish(),
    events: z.array(z.unknown()).nullish(),
    collections: z.array(CollectionSchema).nullish(),
    categories: z.array(CategorySchema).nullish(),
    tags: z.array(TagSchema).nullish(),
    commentCount: z.number().nullish(),
    chats: z
      .array(
        z
          .object({
            id: z.string().nullish(),
            channelId: z.string().nullish(),
            channelName: z.string().nullish(),
            channelImage: z.string().nullish(),
            live: z.boolean().nullish(),
            startTime: z.string().nullish(),
            endTime: z.string().nullish(),
          })
          .passthrough(),
      )
      .nullish(),
  })
  .catchall(z.unknown());

export const PolymarketEventSchema = z
  .object({
    id: z.string(),
    ticker: z.string().nullish(),
    slug: z.string().nullish(),
    title: z.string().nullish(),
    subtitle: z.string().nullish(),
    description: z.string().nullish(),
    resolutionSource: z.string().nullish(),
    startDate: z.string().nullish(),
    creationDate: z.string().nullish(),
    endDate: z.string().nullish(),
    image: z.string().nullish(),
    icon: z.string().nullish(),
    active: z.boolean().nullish(),
    closed: z.boolean().nullish(),
    archived: z.boolean().nullish(),
    new: z.boolean().nullish(),
    featured: z.boolean().nullish(),
    restricted: z.boolean().nullish(),
    liquidity: z.number().nullish(),
    volume: z.number().nullish(),
    openInterest: z.number().nullish(),
    sortBy: z.string().nullish(),
    category: z.string().nullish(),
    subcategory: z.string().nullish(),
    isTemplate: z.boolean().nullish(),
    templateVariables: z.string().nullish(),
    published_at: z.string().nullish(),
    createdBy: z.string().nullish(),
    updatedBy: z.string().nullish(),
    createdAt: z.string().nullish(),
    updatedAt: z.string().nullish(),
    commentsEnabled: z.boolean().nullish(),
    competitive: z.number().nullish(),
    volume24hr: z.number().nullish(),
    volume1wk: z.number().nullish(),
    volume1mo: z.number().nullish(),
    volume1yr: z.number().nullish(),
    featuredImage: z.string().nullish(),
    disqusThread: z.string().nullish(),
    parentEvent: z.string().nullish(),
    enableOrderBook: z.boolean().nullish(),
    liquidityAmm: z.number().nullish(),
    liquidityClob: z.number().nullish(),
    negRisk: z.boolean().nullish(),
    negRiskMarketID: z.string().nullish(),
    negRiskFeeBips: z.number().nullish(),
    commentCount: z.number().nullish(),
    comments: z.number().nullish(),
    rewardsMinSize: z.number().nullish(),
    rewardsMaxSpread: z.number().nullish(),
    reward: z.number().nullish(),
    spread: z.number().nullish(),
    imageOptimized: ImageOptimizedSchema.nullish(),
    iconOptimized: ImageOptimizedSchema.nullish(),
    featuredImageOptimized: ImageOptimizedSchema.nullish(),
    subEvents: z.array(z.string()).nullish(),
    markets: z.array(PolymarketMarketSchema).nullish(),
    series: z.array(SeriesSchema).nullish(),
    categories: z.array(CategorySchema).nullish(),
    collections: z.array(CollectionSchema).nullish(),
    tags: z.array(TagSchema).nullish(),
    cyom: z.boolean().nullish(),
    closedTime: z.string().nullish(),
    showAllOutcomes: z.boolean().nullish(),
    showMarketImages: z.boolean().nullish(),
    automaticallyResolved: z.boolean().nullish(),
    enableNegRisk: z.boolean().nullish(),
    automaticallyActive: z.boolean().nullish(),
    eventDate: z.string().nullish(),
    startTime: z.string().nullish(),
    eventWeek: z.number().nullish(),
    seriesSlug: z.string().nullish(),
    score: z.string().nullish(),
    elapsed: z.string().nullish(),
    period: z.string().nullish(),
    live: z.boolean().nullish(),
    ended: z.boolean().nullish(),
    finishedTimestamp: z.string().nullish(),
    gmpChartMode: z.string().nullish(),
    eventCreators: z
      .array(
        z
          .object({
            id: z.string().nullish(),
            creatorName: z.string().nullish(),
            creatorHandle: z.string().nullish(),
            creatorUrl: z.string().nullish(),
            creatorImage: z.string().nullish(),
            createdAt: z.string().nullish(),
            updatedAt: z.string().nullish(),
          })
          .passthrough(),
      )
      .nullish(),
    tweetCount: z.number().nullish(),
    chats: z
      .array(
        z
          .object({
            id: z.string().nullish(),
            channelId: z.string().nullish(),
            channelName: z.string().nullish(),
            channelImage: z.string().nullish(),
            live: z.boolean().nullish(),
            startTime: z.string().nullish(),
            endTime: z.string().nullish(),
          })
          .passthrough(),
      )
      .nullish(),
    featuredOrder: z.number().nullish(),
    estimateValue: z.boolean().nullish(),
    cantEstimate: z.boolean().nullish(),
    estimatedValue: z.string().nullish(),
    templates: z
      .array(
        z
          .object({
            id: z.string().nullish(),
            eventTitle: z.string().nullish(),
            eventSlug: z.string().nullish(),
            eventImage: z.string().nullish(),
            marketTitle: z.string().nullish(),
            description: z.string().nullish(),
            resolutionSource: z.string().nullish(),
            negRisk: z.boolean().nullish(),
            sortBy: z.string().nullish(),
            showMarketImages: z.boolean().nullish(),
            seriesSlug: z.string().nullish(),
            outcomes: z.string().nullish(),
          })
          .passthrough(),
      )
      .nullish(),
    spreadsMainLine: z.number().nullish(),
    totalsMainLine: z.number().nullish(),
    carouselMap: z.string().nullish(),
    pendingDeployment: z.boolean().nullish(),
    deploying: z.boolean().nullish(),
    deployingTimestamp: z.string().nullish(),
    scheduledDeploymentTimestamp: z.string().nullish(),
    gameStatus: z.string().nullish(),
  })
  .catchall(z.unknown());

export const EventsResponseSchema = z.object({
  data: z.array(PolymarketEventSchema),
  pagination: z.object({
    hasMore: z.boolean(),
    totalResults: z.number(),
  }),
});

export type PolymarketEvent = z.infer<typeof PolymarketEventSchema>;
export type EventsResponse = z.infer<typeof EventsResponseSchema>;
