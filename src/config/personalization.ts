import { DEFAULT_PERSONALIZATION, type PersonalizationConfig } from '@shared/personalization';

/**
 * CENTRALIZED PERSONALIZATION CONFIGURATION
 * ------------------------------------------
 * Drop your personal media into `public/personal/` (e.g. `weird-edit.mp4`, `cute-edit.mp4`, `song.mp3`)
 * and set the URLs below, OR tweak any text / final birthday message directly here.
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
    // Set these paths once you drop your files in `public/personal/`:
    // songUrl: '/personal/our-song.mp3',
    // weirdEditVideoUrl: '/personal/weird-edit.mp4',
    // cuteEditVideoUrl: '/personal/cute-edit.mp4',
  },
};
