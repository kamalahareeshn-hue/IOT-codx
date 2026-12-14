export const clientEnv = {
  appName: process.env.NEXT_PUBLIC_APP_NAME ?? 'IOT Codx',
  apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? '',
} as const;
