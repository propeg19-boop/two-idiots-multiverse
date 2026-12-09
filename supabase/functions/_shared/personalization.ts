import type { AvatarId } from './types.ts';

export interface PersonalizationConfig {
  gameTitle: string;
  subtitle: string;
  players: {
    host: {
      defaultName: string;
      nickname: string;
      defaultAvatar: AvatarId;
    };
    birthday: {
      defaultName: string;
      nickname: string;
      defaultAvatar: AvatarId;
    };
  };
  introDialogue: string[];
  basketballCommentary: {
    make: string[];
    swish: string[];
    streak3: string[];
    miss: string[];
    winHost: string;
    winGuest: string;
    draw: string;
  };
  doodlePrompts: {
    round1Pool: string[];
    round2Pool: string[];
    hpPool?: string[];
    usPool?: string[];
    round3Prompt: string;
    funnyLabels: string[];
  };
  unoSurpriseMessages: {
    cheddar_intervention: { title: string; headline: string; subtext: string };
    captains_orders: { title: string; headline: string; subtext: string };
    accio_plus10: { title: string; headline: string; subtext: string };
    birthday_tax: { title: string; headline: string; subtext: string };
    amys_binder: { title: string; headline: string; subtext: string };
    vindication: { title: string; headline: string; subtext: string };
    executive_order_99: { title: string; headline: string; subtext: string };
  };
  finale: {
    dialogueBeats: string[];
    letterCodeEnabled: boolean;
    /** Default code used in local dev; in production, set FINALE_LETTER_CODE env var in Supabase Edge Function! */
    defaultLocalLetterCode: string;
    letterPromptTitle: string;
    letterPromptBody: string;
    songTitle: string;
    songSubtitle: string;
    songLyricsNote: string;
    songUrl: string;
    weirdEditTitle: string;
    weirdEditVideoUrl: string;
    cuteEditTitle: string;
    cuteEditVideoUrl: string;
    videoUrl: string;
    memories: Array<{
      id: string;
      title: string;
      caption: string;
      dateLabel: string;
      imageUrl: string;
    }>;
    finalBirthdayMessage: string;
    credits: Array<{ role: string; name: string }>;
  };
}

export const DEFAULT_PERSONALIZATION: PersonalizationConfig = {
  gameTitle: 'TWO IDIOTS ACROSS THE MULTIVERSE',
  subtitle: 'Two players. One brain cell.',
  players: {
    host: {
      defaultName: 'Leo',
      nickname: 'Detective Peralta Jr.',
      defaultAvatar: 'jake',
    },
    birthday: {
      defaultName: 'Birthday VIP',
      nickname: 'Amazing Human / Genius',
      defaultAvatar: 'amy',
    },
  },
  introDialogue: [
    'CASE FILE 99-UNO: Reality has been compromised.',
    'The suspects: two idiots and one extremely illegal UNO No Mercy card.',
    'Captain Holt has authorized emergency travel across three unstable universes.',
    'Collect all 3 Reality Fragments together — win or lose — to unlock Universe 99.',
  ],
  basketballCommentary: {
    make: ['NOICE!', 'SMORT!', 'Case closed. Bucket logged.'],
    swish: ['TOIT!', 'Nothing but nylon. Cool cool cool.', 'Pure precision!'],
    streak3: ['VINDICATION!', 'THREE IN A ROW! Sound the alarm!'],
    miss: [
      'Hitchcock would be proud.',
      'Your shot is under investigation.',
      'Scully could have made that... probably not.',
    ],
    winHost: 'Leo claims the Jimmy Jab trophy (pending audit).',
    winGuest: 'Certified Amazing Human / Genius dominates the court!',
    draw: 'An official Nine-Nine tie! Both detectives share one brain cell.',
  },
  doodlePrompts: {
    round1Pool: [
      'Rubber duck',
      'Banana',
      'Potato',
      'Toothbrush',
      'Coffee mug',
      'Basketball',
    ],
    round2Pool: [
      'Cheddar the corgi',
      'Captain Holt',
      'Terry holding yogurt',
      "Holt's balloon arch",
      'Jake Peralta as a detective',
      'The Pontiac Bandit',
    ],
    hpPool: [
      'The Golden Snitch',
      'The Sorting Hat',
      'Dobby holding a sock',
      'Platform 9¾ wall',
      'The Mirror of Erised',
      'Hedwig carrying birthday mail',
    ],
    usPool: [
      'Draw what the two of us would look like if we were animals.',
      'Us trying to beat UNO No Mercy without yelling',
      'Our dream chaotic coffee shop date',
      'Two brain cells sharing a single cup of coffee',
    ],
    round3Prompt: 'Draw what the two of us would look like if we were animals.',
    funnyLabels: [
      'Crime against art.',
      'Picasso on probation.',
      'Evidence rejected.',
      'Questionable masterpiece.',
      'Museum worthy, apparently.',
      'The suspect has no talent.',
      'One shared brain cell detected.',
      'Frame it and hide it in the evidence locker.',
    ],
  },
  unoSurpriseMessages: {
    cheddar_intervention: {
      title: 'CORRUPTION DETECTED',
      headline: 'Cheddar has intervened!',
      subtext: 'That incoming penalty now belongs to Leo. His appeal was rejected by Captain Holt.',
    },
    captains_orders: {
      title: 'PRECINCT DIRECTIVE 99',
      headline: "Captain's Orders!",
      subtext: 'Holt noticed Leo getting cocky at 2 cards. Mandatory +4 paperwork issued.',
    },
    accio_plus10: {
      title: 'RESTRICTED SECTION SPELL',
      headline: 'Accio +10!',
      subtext: 'A suspiciously convenient Wild Draw Ten flew straight to the top of the draw pile.',
    },
    birthday_tax: {
      title: 'TREASURY AUDIT',
      headline: 'Birthday Tax Assessed!',
      subtext: 'Having an awesome girlfriend has administrative consequences. Leo draws 5.',
    },
    amys_binder: {
      title: 'TABBED & LAMINATED',
      headline: "Amy's Emergency Binder!",
      subtext: 'Sub-section 14-B cleanly shreds 5 cards before the 25-card Mercy limit triggers.',
    },
    vindication: {
      title: 'MULTIVERSE ANOMALY',
      headline: 'VINDICATION!',
      subtext: 'A celebratory shockwave knocks an extra card out of her hand and rattles Leo!',
    },
    executive_order_99: {
      title: 'BIRTHDAY EXECUTIVE ORDER 99',
      headline: 'THE UNIVERSE HAS SPOKEN!',
      subtext: 'Nice try, Leo. On her birthday, reality itself refuses to let you win this hand.',
    },
  },
  finale: {
    dialogueBeats: [
      'We travelled across three chaotic universes.',
      'We committed several questionable crimes against art and card law.',
      "Somehow, after all of that, you're still stuck with me.",
      'And honestly? Every ridiculous round was my favorite place to be.',
      'If I could choose any universe in the entire multiverse to live in...',
      "I'd choose whichever one has you in it. Happy Birthday.",
    ],
    letterCodeEnabled: true,
    defaultLocalLetterCode: 'NINE-NINE',
    letterPromptTitle: 'OPEN THE PHYSICAL LETTER',
    letterPromptBody:
      'Break the wax seal on your handwritten letter and enter the secret case code inside to unlock both birthday edits, the song I wrote for you, and keepsakes.',
    songTitle: 'Song Written For You',
    songSubtitle: 'Written & dedicated across every universe — press play together whenever you are ready',
    songLyricsNote:
      'Add the lyrics or story behind the song you wrote inside src/config/personalization.ts (`songLyricsNote`)!',
    songUrl: '',
    weirdEditTitle: 'Exhibit A: Her Weird Edit',
    weirdEditVideoUrl: '',
    cuteEditTitle: 'Exhibit B: The Cute Edit',
    cuteEditVideoUrl: '',
    videoUrl: '',
    memories: [
      {
        id: 'mem-1',
        title: 'Placeholder Memory 01',
        caption: 'Replace with one of your favorite real photos & inside jokes in src/config/personalization.ts.',
        dateLabel: 'Memory #1',
        imageUrl: '',
      },
      {
        id: 'mem-2',
        title: 'Placeholder Memory 02',
        caption: 'Add another snapshot, short story, or funny moment here.',
        dateLabel: 'Memory #2',
        imageUrl: '',
      },
    ],
    finalBirthdayMessage:
      'Happy Birthday to my favorite human and partner-in-chaos across every single universe. Between questionable doodles, illegal UNO stacks, and sharing our one brain cell every day — thank you for being endlessly funny, weird, and completely irreplaceable. Nine-Nine, and always yours. — Leo',
    credits: [
      { role: 'Main Character & Birthday Legend', name: 'You' },
      { role: 'Professional Nuisance & Co-Pilot', name: 'Leo' },
      { role: 'Executive Producer', name: 'One Shared Brain Cell' },
      { role: 'Legal Counsel (UNO Division)', name: 'Cheddar the Corgi' },
      { role: 'Balloon Arch Consultant', name: 'Captain Raymond Holt' },
      { role: 'Special Effects Budget', name: 'Questionable' },
      { role: 'Reason This Exists', name: 'Because I Love You' },
    ],
  },
};
