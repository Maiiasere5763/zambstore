import { z } from 'zod';

/**
 * Validates strict HTTPS URLs to prevent insecure HTTP downloads or javascript: URIs.
 */
export const HttpsUrlSchema = z
  .string()
  .url('URL inválida')
  .refine((val) => {
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'A URL deve usar protocolo HTTPS');

/**
 * Validates media URLs (either strict HTTPS URLs or bundled local ./app-icons/ assets).
 */
export const MediaUrlSchema = HttpsUrlSchema.or(
  z.string().regex(/^\.\/(app-icons|screenshots)\/[a-z0-9._-]+\.(png|webp|jpg|jpeg|svg)$/i),
);

/**
 * Validates a 64-character hexadecimal SHA-256 hash.
 */
export const Sha256Schema = z
  .string()
  .regex(/^[a-fA-F0-9]{64}$/, 'SHA-256 deve ter exatamente 64 caracteres hexadecimais')
  .transform((val) => val.toLowerCase());

export const WindowsInstallTypeSchema = z.enum([
  'portable_zip',
  'portable_exe',
  'installer',
]);

export const WindowsPlatformSchema = z.object({
  version: z.string().min(1),
  releaseDate: z.string().min(1),
  changelog: z.string(),
  installType: WindowsInstallTypeSchema,
  fileName: z.string().min(1),
  executableRelativePath: z.string().min(1),
  silentArgs: z.array(z.string()).optional(),
  downloadUrl: HttpsUrlSchema,
  sizeBytes: z.number().int().positive(),
  sha256: Sha256Schema,
});

export const AndroidPlatformSchema = z.object({
  packageName: z
    .string()
    .regex(/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/, 'packageName Android inválido'),
  version: z.string().min(1),
  versionCode: z.number().int().positive(),
  minSdk: z.number().int().min(21),
  releaseDate: z.string().min(1),
  changelog: z.string(),
  fileName: z.string().min(1),
  downloadUrl: HttpsUrlSchema,
  sizeBytes: z.number().int().positive(),
  sha256: Sha256Schema,
});

export const AppPlatformsSchema = z
  .object({
    windows: WindowsPlatformSchema.optional(),
    android: AndroidPlatformSchema.optional(),
  })
  .refine((p) => Boolean(p.windows || p.android), {
    message: 'O aplicativo deve possuir pelo menos uma plataforma (windows ou android)',
  });

export const AppEntrySchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/, 'id deve conter apenas letras minúsculas, números e hífen'),
  slug: z.string().regex(/^[a-z0-9-]+$/, 'slug inválido'),
  name: z.string().min(1),
  tagline: z.string().min(1),
  description: z.string().min(1),
  category: z.string().min(1),
  tags: z.array(z.string().min(1)),
  developer: z.string().min(1),
  iconUrl: MediaUrlSchema,
  bannerUrl: MediaUrlSchema.optional(),
  screenshots: z.array(MediaUrlSchema),
  featured: z.boolean(),
  platforms: AppPlatformsSchema,
});

export const StoreCatalogSchema = z.object({
  storeName: z.string().min(1),
  updatedAt: z.string().datetime({ offset: true }),
  apps: z.array(AppEntrySchema),
});

export const InstalledAppRecordSchema = z.object({
  appId: z.string().min(1),
  version: z.string().min(1),
  installType: WindowsInstallTypeSchema,
  installDir: z.string().min(1),
  executablePath: z.string().min(1),
  installedAt: z.string().min(1),
});

export const DownloadProgressEventSchema = z.object({
  appId: z.string().min(1),
  platform: z.enum(['windows', 'android']),
  bytesDownloaded: z.number().nonnegative(),
  totalBytes: z.number().nonnegative(),
  speedBytesPerSec: z.number().nonnegative(),
  percentage: z.number().min(0).max(100),
  stage: z.enum(['downloading', 'verifying', 'installing', 'completed', 'cancelled', 'error']).optional(),
});

export const DataModeSchema = z.enum(['mock', 'github', 'cloud']);

export type WindowsInstallType = z.infer<typeof WindowsInstallTypeSchema>;
export type WindowsPlatform = z.infer<typeof WindowsPlatformSchema>;
export type AndroidPlatform = z.infer<typeof AndroidPlatformSchema>;
export type AppEntry = z.infer<typeof AppEntrySchema>;
export type StoreCatalog = z.infer<typeof StoreCatalogSchema>;
export type InstalledAppRecord = z.infer<typeof InstalledAppRecordSchema>;
export type DownloadProgressEvent = z.infer<typeof DownloadProgressEventSchema>;
export type DataMode = z.infer<typeof DataModeSchema>;
