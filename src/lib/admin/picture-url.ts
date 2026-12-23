import { z } from "zod";

// HTTPS anywhere; plain HTTP only for the storage of a local Supabase.
export const pictureUrlSchema = z.string().url().refine((value) => value.startsWith("https://") || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(value));
