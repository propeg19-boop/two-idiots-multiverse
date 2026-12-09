import fs from 'node:fs';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { localMultiplayerPlugin } from './server/localAuthoritativeServer';

export default defineConfig(({ mode }) => {
  // Load .env files AND Vercel-injected integration environment variables
  const env = loadEnv(mode, process.cwd(), '');

  // Support both Vite-prefixed vars and official Vercel Supabase integration env vars
  // Strictly resolve ONLY the public URL and public anon/publishable key (never service_role or DB URIs).
  const supabaseUrl =
    env.VITE_SUPABASE_URL ||
    env.NEXT_PUBLIC_SUPABASE_URL ||
    env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    '';

  const supabaseAnonKey =
    env.VITE_SUPABASE_ANON_KEY ||
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    env.SUPABASE_ANON_KEY ||
    env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    '';

  const multiplayerMode =
    env.VITE_MULTIPLAYER_MODE || process.env.VITE_MULTIPLAYER_MODE || '';

  const personalDir = path.resolve(__dirname, 'public/personal');
  const videoExts = new Set(['.mp4', '.webm', '.mov', '.m4v']);
  let detectedPersonalVideo = '';
  let detectedPersonalVideos: string[] = [];
  if (fs.existsSync(personalDir)) {
    const files = fs
      .readdirSync(personalDir)
      .filter((f) => videoExts.has(path.extname(f).toLowerCase()))
      .sort();
    detectedPersonalVideos = files.map((f) => `/personal/${f}`);
    if (files.length > 0) {
      detectedPersonalVideo = detectedPersonalVideos[0];
    }
  }

  return {
    plugins: [react(), tailwindcss(), localMultiplayerPlugin()],
    define: {
      'import.meta.env.VITE_PERSONAL_VIDEO_URL': JSON.stringify(detectedPersonalVideo),
      'import.meta.env.VITE_PERSONAL_VIDEOS_JSON': JSON.stringify(
        JSON.stringify(detectedPersonalVideos)
      ),
      ...(supabaseUrl
        ? { 'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(supabaseUrl) }
        : {}),
      ...(supabaseAnonKey
        ? { 'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(supabaseAnonKey) }
        : {}),
      ...(multiplayerMode
        ? { 'import.meta.env.VITE_MULTIPLAYER_MODE': JSON.stringify(multiplayerMode) }
        : {}),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
        '@shared': path.resolve(__dirname, 'shared'),
      },
    },
    server: {
      port: 5173,
      host: true,
    },
  };
});
