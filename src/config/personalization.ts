import { DEFAULT_PERSONALIZATION, type PersonalizationConfig } from '@shared/personalization';

/**
 * CENTRALIZED PERSONALIZATION CONFIGURATION
 * ------------------------------------------
 * Drop her birthday video edit into `public/personal/birthday-edit.mp4`
 * (pre-configured automatically as `/personal/birthday-edit.mp4`),
 * OR customize `videoUrl`, memories, and the birthday message below.
 *
 * NOTE: Do NOT place your production physical letter secret code in this frontend file if you
 * deploy publicly! In production with Supabase, set `FINALE_LETTER_CODE` as a Supabase Edge
 * Function secret (`supabase secrets set FINALE_LETTER_CODE=...`).
 */
export const PERSONALIZATION: PersonalizationConfig = {
  ...DEFAULT_PERSONALIZATION,
  gameTitle: import.meta.env.VITE_APP_TITLE || DEFAULT_PERSONALIZATION.gameTitle,
  finale: {
    ...DEFAULT_PERSONALIZATION.finale,
    videoUrl: import.meta.env.VITE_PERSONAL_VIDEO_URL || '',
  },
};
