import { NextResponse } from 'next/server';
import { isAiConfigured } from '@/lib/server/ai-copilot';
import { isAuthConfigured } from '@/lib/server/auth';
import { isDockerAvailable, SUPPORTED_COMPILE_BOARDS } from '@/lib/server/compiler';
import { SUPPORTED_VALIDATE_BOARDS } from '@/lib/server/diagram-validator';
import { isMongoConfigured, isMongoConnected } from '@/lib/server/mongodb';

export async function GET() {
  const [dockerAvailable, mongodbConnected] = await Promise.all([
    isDockerAvailable(),
    isMongoConnected(),
  ]);

  return NextResponse.json({
    status: 'ok',
    service: 'IOT Codx API',
    version: '1.0.0',
    environment: process.env.NODE_ENV ?? 'development',
    docker_available: dockerAvailable,
    ai_configured: isAiConfigured(),
    mongodb_configured: isMongoConfigured(),
    mongodb_connected: mongodbConnected,
    auth_configured: isAuthConfigured(),
    supported_compile_boards: [...SUPPORTED_COMPILE_BOARDS],
    supported_validate_boards: [...SUPPORTED_VALIDATE_BOARDS],
  });
}
