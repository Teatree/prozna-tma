import { z } from "zod";

export const ImageOptimizedSchema = z
  .object({
    id: z.string().nullish(),
    imageUrlSource: z.string().nullish(),
    imageUrlOptimized: z.string().nullish(),
    imageSizeKbSource: z.number().nullish(),
    imageSizeKbOptimized: z.number().nullish(),
    imageOptimizedComplete: z.boolean().nullish(),
    imageOptimizedLastUpdated: z.string().nullish(),
    relID: z.number().nullish(),
    field: z.string().nullish(),
    relname: z.string().nullish(),
  })
  .catchall(z.unknown());

export const TagSchema = z
  .object({
    id: z.union([z.string(), z.number()]).nullish(),
    label: z.string().nullish(),
    slug: z.string().nullish(),
    forceShow: z.boolean().nullish(),
    forceHide: z.boolean().nullish(),
    isCarousel: z.boolean().nullish(),
    publishedAt: z.string().nullish(),
    createdBy: z.union([z.string(), z.number()]).nullish(),
    updatedBy: z.union([z.string(), z.number()]).nullish(),
    createdAt: z.string().nullish(),
    updatedAt: z.string().nullish(),
  })
  .catchall(z.unknown());

export const CategorySchema = z
  .object({
    id: z.string().nullish(),
    label: z.string().nullish(),
    parentCategory: z.string().nullish(),
    slug: z.string().nullish(),
    publishedAt: z.string().nullish(),
    createdBy: z.string().nullish(),
    updatedBy: z.string().nullish(),
    createdAt: z.string().nullish(),
    updatedAt: z.string().nullish(),
  })
  .catchall(z.unknown());
