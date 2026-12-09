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
    backupLetterCode: string;
    backupLetterText: string;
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
    backupLetterCode: 'HELP',
    backupLetterText: `AYOOOO ITS FINALLY YOUR BIRTHDAYYY LEZZZ GOOOOOOO
im SOOOO HAPPYYYYYY HEHEHEHHE
TODAY WAS THE DAY MY MOST PRECIOUS AND THE MOST PRETTIEST GIRL WAS BORN LEZZZ GOOO
U ARE FINALLY IN UR 20s!!!
U ARE NO MORE A TEENAGER BWAHAHAHAHA
BUT U STILL GONNA LOOK 16 EVEN WHEN U ARE 61 SO YEH...
WELL U ARE MY BABYYY!! HEHE
THANK YOU FOR EXISTING BACHA :))
WE HAVE HAD OUR UPS AND DOWNS...AND THROUGH ALL OF IT IVE JUST LOVED U MORE AND MORE...IN SO MANY DIFFERENT WAYS.
I HONESTLY NEVER KNEW I COULD LOVE SOMEONE THIS MUCH.
YOUVE TAUGHT ME SO MANY THINGS BACHA...MOST IMPORTANTLY, YOUVE MADE ME WANT TO BE A BETTER PERSON FOR YOU AND FOR MYSELF.
AND IM STILL LEARNING HEHE...UR BOY IS A LIL STUPID SOMETIMES BUT HE LOVES U A LOTTTT.
THIS IS UR NEW YEAR AND ITS GONNA BRING A LOT OF GOOD STUFFS INTO UR LIFE...JUST TRUST ME :))
U ARE ONE OF THE MOST HARDWORKING ND PASSIONATE PEOPLE I KNOW.
BUT U ARE ALSO SOMEONE WHO DOESNT ALWAYS GET THE APPRECIATION SHE DESERVES.
AND BACHA JUST CUZ PEOPLE DONT ALWAYS SEE HOW MUCH EFFORT U PUT INTO THINGS DOESNT MAKE UR EFFORTS ANY LESS VALUABLE.
I WILL ALWAYS BE PROUD OF U AND WHATEVER U CHOOSE TO DO GOING FORWARD IN UR CAREER AND LIFE CUZ TRUST ME...U ARE MADE FOR GREAT THINGS.
ONE DAY THE WHOLE WORLD WILL ACKNOWLEDGE U FOR UR SKILLS AND UR SEXYYYY BRAINNN.
(and then I'll go around telling everyone THATS MY GIRLFRIEND BTW HEHEHEHE)
BUT EVEN ON DAYS WHEN U DONT ACCOMPLISH ANYTHING, WHEN U FEEL LOST OR WHEN U JUST WANNA EXIST LIKE A LIL POTATO IN UR BED...IM STILL GONNA BE PROUD OF U BACHA.
U DONT ALWAYS HAVE TO BE DOING SOMETHING GREAT TO BE SOMEONE GREAT.
I HOPE UR 20s ARE FILLED WITH A LOTTT OF GOOD FOOD, GOOD COFFEE, GOOD MUSIC, STUPID ADVENTURES, ACHIEVEMENTS AND A LOT OF GENUINELY HAPPY MOMENTS.
AND OBVIOUSLY A LOT OF ME BWAHAHAHAHA...SORRY UR STUCK WITH THIS IDIOT.
I WANNA SEE U ACHIEVE ALL THE THINGS U KEEP TALKING ABOUT.
I WANNA HEAR U YAP ABOUT THE MOST RANDOM THINGS.
I WANNA PLAY UNO WITH U EVEN THOUGH U ARE AN ABSOLUTE MENACE.
I WANNA WATCH STUFFS LIKE B99 WITH U EVEN WHEN WE ARE OLD AND HAVE ALREADY WATCHED IT 99 TIMES.
AND I WANNA MAKE A LOT MORE STUPID LIL MEMORIES WITH U.
THANK YOU FOR BEING THE WEIRD LIL HUMAN THAT U ARE BACHA.
I HOPE U GET TO SEE YOURSELF THE WAY I SEE U SOMEDAY...CUZ DAMNNN WOMAN U HAVE NO IDEA HOW PRECIOUS U ARE TO ME.
HAPPYYYY BIRTHDAYYYY MY BABYYYYY!!!
I LOVEEEE YOUUUUU SOOOOO MUCHHHHHH.
IN THIS UNIVERSE AND EVERY OTHER STUPID UNIVERSE OUT THERE.`,
    letterPromptTitle: 'OPEN THE PHYSICAL LETTER',
    letterPromptBody:
      'Break the wax seal on your handwritten letter and enter the secret case code inside to unlock your birthday edit and final keepsakes.',
    songTitle: 'Song Written For You',
    songSubtitle: 'Written & dedicated across every universe — press play together whenever you are ready',
    songLyricsNote:
      'Add the lyrics or story behind the song you wrote inside src/config/personalization.ts (`songLyricsNote`)!',
    songUrl: '',
    weirdEditTitle: 'Her Birthday Edit',
    weirdEditVideoUrl: '',
    cuteEditTitle: 'Her Birthday Edit',
    cuteEditVideoUrl: '',
    videoUrl: '',
    memories: [],
    finalBirthdayMessage:
      'Happy Birthday to my favorite hooman and partner-in-chaos across every single universe! Thank you for being endlessly funny, weird, cute, adorable, sexy, and completely irreplaceable. Always yours, Leo.',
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
