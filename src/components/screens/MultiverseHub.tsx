import React, { useEffect, useRef, useState } from 'react';
import {
  AMY_BINDER_SECTIONS,
  MAP_MOOD_BY_STATE,
  PONTIAC_SPOTS,
  YOGURT_STAGES,
  getMapProgressionState,
} from '@shared/mapObjects';
import { isGameUnlocked } from '@shared/roomEngine';
import type { GameId, PublicRoomState } from '@shared/types';
import { soundEngine } from '@/lib/audio/soundEngine';
import { PixelAvatar } from '@/components/pixel/PixelAvatars';
import { UniverseEmblemIcon } from '@/components/pixel/PixelIcons';
import { PixelPortal } from '@/components/pixel/PixelPortal';
import {
  AmyBinderSprite,
  CheddarEvolvedSprite,
  CoffeeMugPuzzleSprite,
  DobbySockSprite,
  EvolvingBalloonArchSprite,
  FloatingCandleSprite,
  GinaDiscoBallSprite,
  HeistBeltCaseSprite,
  MaraudersParchmentSprite,
  MirrorErisedSprite,
  OwlPostSprite,
  PlatformArchSprite,
  PontiacCarSprite,
  WandSprite,
  YogurtStationSprite,
} from '@/components/pixel/MapSprites';
import { GoldenSnitchSprite } from '@/components/pixel/PixelProps';

interface MultiverseHubProps {
  publicState: PublicRoomState;
  justCollectedFragment: number | null;
  onDismissFragmentBanner: () => void;
  onEnterGame: (gameId: GameId, replay?: boolean) => void;
  onEnterDoodleBonus: () => void;
}

interface SpeechBubble {
  objectId: string;
  speaker: string;
  text: string;
  accent: string;
}

const STATIONS: Array<{
  id: GameId;
  stepNum: string;
  title: string;
  subtitle: string;
  shardName: string;
  color: string;
  lipColor: string;
  desktopPos: string;
}> = [
  {
    id: 'basketball',
    stepNum: '01',
    title: 'JIMMY JAB ROOFTOP',
    subtitle: 'Nine-Nine Hoops • Slingshot Bounce',
    shardName: 'Mug Piece 1/3',
    color: '#FFD166',
    lipColor: '#E0B34A',
    desktopPos: 'lg:top-[300px] lg:left-[20px]',
  },
  {
    id: 'doodle',
    stepNum: '02',
    title: 'ROOM OF SKETCHING',
    subtitle: 'Doodleverse • Pick Theme & Timer',
    shardName: 'Mug Piece 2/3',
    color: '#43D9C0',
    lipColor: '#2EB39D',
    desktopPos: 'lg:top-[28px] lg:left-[235px]',
  },
  {
    id: 'uno',
    stepNum: '03',
    title: 'AZKABAN UNO TABLE',
    subtitle: 'UNO No Mercy • Forbidden +10 Spells',
    shardName: 'Mug Piece 3/3',
    color: '#F47785',
    lipColor: '#DC5564',
    desktopPos: 'lg:top-[300px] lg:left-[575px]',
  },
  {
    id: 'finale',
    stepNum: '99',
    title: 'UNIVERSE 99',
    subtitle: 'Final Rooftop • Under The Stars',
    shardName: 'Final Mug Piece',
    color: '#F687B3',
    lipColor: '#DF6394',
    desktopPos: 'lg:top-[28px] lg:right-[20px]',
  },
];

export const MultiverseHub: React.FC<MultiverseHubProps> = ({
  publicState,
  justCollectedFragment,
  onDismissFragmentBanner,
  onEnterGame,
  onEnterDoodleBonus,
}) => {
  const host = publicState.players.host;
  const guest = publicState.players.guest;
  const completed = new Set(publicState.completedGames);
  const mapState = getMapProgressionState(publicState);
  const moodInfo = MAP_MOOD_BY_STATE[mapState];
  const allCompleted = completed.has('basketball') && completed.has('doodle') && completed.has('uno');

  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  );
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Local lighthearted exploration states (zero DB noise)
  const [bubble, setBubble] = useState<SpeechBubble | null>(null);
  const bubbleTimerRef = useRef<number | null>(null);
  const [cheddarClicks, setCheddarClicks] = useState(0);
  const [cheddarImpostor, setCheddarImpostor] = useState(false);
  const [extraBalloons, setExtraBalloons] = useState(0);
  const [yogurtEaten, setYogurtEaten] = useState(0);
  const [pontiacClicks, setPontiacClicks] = useState(0);
  const [discoActive, setDiscoActive] = useState(false);
  const [beltCelebrated, setBeltCelebrated] = useState(false);
  const [snitchCaughtCount, setSnitchCaughtCount] = useState(0);
  const [snitchPosIdx, setSnitchPosIdx] = useState(0);
  const [lumosLit, setLumosLit] = useState(false);
  const [dobbyFound, setDobbyFound] = useState(false);
  const [candlesLit, setCandlesLit] = useState(false);
  const [platformTrainActive, setPlatformTrainActive] = useState(false);
  const [mirrorCleared, setMirrorCleared] = useState(false);
  const [owlSent, setOwlSent] = useState(false);
  const [reparoCast, setReparoCast] = useState(false);

  // Two genuine book/parchment inspection drawers as specified
  const [binderOpen, setBinderOpen] = useState(false);
  const [binderTab, setBinderTab] = useState<string>('nonsense');
  const [marauderOpen, setMarauderOpen] = useState(false);

  const showBubble = (objectId: string, speaker: string, text: string, accent = '#FFD166', ms = 3600) => {
    if (bubbleTimerRef.current) {
      window.clearTimeout(bubbleTimerRef.current);
    }
    setBubble({ objectId, speaker, text, accent });
    bubbleTimerRef.current = window.setTimeout(() => {
      setBubble((cur) => (cur?.objectId === objectId ? null : cur));
    }, ms);
  };

  useEffect(() => {
    return () => {
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
    };
  }, []);

  // Gentle Golden Snitch flight waypoints on State 1+
  useEffect(() => {
    if (mapState < 1) return;
    const t = window.setInterval(() => {
      setSnitchPosIdx((i) => (i + 1) % 4);
    }, 2900);
    return () => window.clearInterval(t);
  }, [mapState]);

  const baseBalloonsByState = mapState === 0 ? 1 : mapState === 1 ? 3 : mapState === 2 ? 5 : 7;
  const totalBalloons = Math.min(7, baseBalloonsByState + extraBalloons);
  const spoonsLeft = Math.max(0, 3 - yogurtEaten);
  const pontiacSpotIdx = mapState >= 3 ? 2 : pontiacClicks % PONTIAC_SPOTS.length;
  const pontiacSpot = PONTIAC_SPOTS[pontiacSpotIdx];

  const snitchDesktopPositions = [
    'lg:top-[135px] lg:left-[165px]',
    'lg:top-[42px] lg:left-[585px]',
    'lg:top-[225px] lg:left-[750px]',
    mapState >= 3 ? 'lg:top-[175px] lg:right-[145px]' : 'lg:top-[420px] lg:left-[470px]',
  ];

  // Interactive Handlers (keep Run Away unbroken; subtle lower-volume clicks)
  const onClickCheddar = () => {
    soundEngine.playClick();
    const next = cheddarClicks + 1;
    setCheddarClicks(next);
    if (next % 4 === 0) {
      setCheddarImpostor(true);
      showBubble('cheddar', 'Captain Holt', "You're not Cheddar. You're just some common bitch.", '#F47785');
    } else {
      setCheddarImpostor(false);
      const actions =
        mapState >= 3
          ? ['Cheddar adjusts his royal Birthday Crown.', 'Cheddar sits proudly beside the Coffee Mug!']
          : mapState === 2
            ? ['Cheddar trots over holding a tiny detective sketch!', 'Cheddar wags his tail enthusiastically.']
            : mapState === 1
              ? ['Cheddar rolls over with his mini basketball!', 'Cheddar guards the Jimmy Jab court!']
              : ['Cheddar sits politely by the precinct bench.', 'Borf! Cheddar wags his fluffy tail.'];
      showBubble('cheddar', 'Cheddar', actions[next % actions.length], '#FFD166');
    }
  };

  const onClickBalloonArch = () => {
    soundEngine.playCardPick();
    const next = extraBalloons + 1;
    setExtraBalloons(next);
    if (baseBalloonsByState + next >= 5) {
      soundEngine.playSpecialCard();
      showBubble('balloon', 'Captain Holt', 'VINDICATION! Look at that magnificent balloon arch.', '#9067F5', 4200);
    } else {
      showBubble('balloon', 'Balloon Post', `Added balloon #${baseBalloonsByState + next}. Keep inflating!`, '#43D9C0', 2600);
    }
  };

  const onClickYogurt = () => {
    soundEngine.playClick();
    const next = Math.min(3, yogurtEaten + 1);
    setYogurtEaten(next);
    if (next >= 3) {
      showBubble('yogurt', 'Terry Jeffords', 'Terry loves yogurt. You are now wanted for yogurt-related crimes!', '#F687B3', 4200);
    } else {
      const st = YOGURT_STAGES[next];
      showBubble('yogurt', st.headline, st.eatenMsg, '#FFD166', 2500);
    }
  };

  const onClickPontiac = () => {
    soundEngine.playSpecialCard();
    if (mapState >= 3) {
      showBubble('pontiac', 'Doug Judy', 'Left a tiny birthday gift by the trunk. Nine-Nine, baby!', '#6FA8FF', 3800);
      return;
    }
    const next = pontiacClicks + 1;
    setPontiacClicks(next);
    if (next >= 3) {
      showBubble('pontiac', "Badge: You've been Judy'd", 'The Pontiac Bandit strikes again!', '#FFD166', 4200);
    } else {
      showBubble('pontiac', 'Pontiac Bandit', 'Tires screech! The car peels off across the cosmos...', '#6FA8FF', 2600);
    }
  };

  const onClickDisco = () => {
    if (discoActive) return;
    soundEngine.playSpecialCard();
    setDiscoActive(true);
    showBubble('disco', 'Gina Linetti', 'Gina Energy Activated. Floorgasm initiated for 3 seconds!', '#F687B3', 3200);
    window.setTimeout(() => setDiscoActive(false), 3000);
  };

  const onClickHeistBelt = () => {
    soundEngine.playSpecialCard();
    if (mapState < 3) {
      showBubble('belt', 'Heist Display Case', 'Evidence secured. Probably. Beat UNO No Mercy to unlock.', '#CBD5E1', 3000);
    } else {
      setBeltCelebrated(true);
      showBubble(
        'belt',
        'AMAZING HUMAN/GENIUS',
        `${guest?.displayName ?? 'Birthday VIP'} wins the Heist! (Leo has filed an appeal. Nobody cares.)`,
        '#FFD166',
        4500
      );
    }
  };

  const onClickSnitch = () => {
    soundEngine.playPortalUnlock();
    setSnitchCaughtCount((c) => c + 1);
    setSnitchPosIdx((i) => (i + 1) % 4);
    showBubble('snitch', '+150 HOUSE POINTS', 'Caught the Golden Snitch! (Purely cosmetic bragging rights.)', '#FFD166', 3500);
  };

  const onClickWand = () => {
    soundEngine.playSpecialCard();
    const next = !lumosLit;
    setLumosLit(next);
    showBubble(
      'wand',
      next ? 'LUMOS!' : 'NOX!',
      next
        ? mapState >= 3
          ? 'A trail of hidden stars illuminates the path to Universe 99!'
          : 'Warm wandlight reveals hidden stars & footprints around the islands.'
        : 'Darkness returns gently to the cosmos.',
      next ? '#FFD166' : '#A78BFA',
      3000
    );
  };

  const onClickDobby = () => {
    soundEngine.playReady();
    setDobbyFound((v) => !v);
    showBubble('dobby', 'Dobby', 'Dobby is free! Happy adventures across the Nine-Nine cosmos!', '#43D9C0', 3600);
  };

  const onClickPlatform = () => {
    soundEngine.playSpecialCard();
    if (mapState < 2) {
      showBubble('platform', 'Platform 9¾', 'Magical bricks tremble faintly... Unlock after Doodleverse!', '#CBD5E1', 2800);
      return;
    }
    setPlatformTrainActive(true);
    showBubble('platform', 'Hogwarts Express', 'Choo-choo! Brick wall opens briefly for the 11:00 cosmic train.', '#F47785', 3500);
    window.setTimeout(() => setPlatformTrainActive(false), 3200);
  };

  const onClickCandles = () => {
    soundEngine.playClick();
    setCandlesLit(true);
    showBubble(
      'candles',
      'Great Hall Charm',
      mapState >= 3 ? 'Floating candles illuminate the final walk into Universe 99!' : 'Wingardium Leviosa! Candles drift skyward.',
      '#FFD166',
      3000
    );
  };

  const onClickMirror = () => {
    soundEngine.playPortalUnlock();
    if (mapState < 3) {
      showBubble('mirror', 'Mirror of Erised', 'An indistinct golden mist swirls inside the glass...', '#9067F5', 2800);
    } else {
      setMirrorCleared(true);
      showBubble('mirror', 'Mirror of Erised', 'Some things are worth finding in every universe.', '#F687B3', 4500);
    }
  };

  const onClickOwl = () => {
    soundEngine.playClick();
    if (mapState === 0) {
      showBubble('owl', 'Post Owl', 'Zzz... sleeping quietly on the cosmic branch.', '#CBD5E1', 2500);
    } else if (mapState < 3) {
      showBubble('owl', 'Post Owl', 'Hoot! Watching over your multiverse journey.', '#43D9C0', 2600);
    } else {
      setOwlSent(true);
      showBubble('owl', 'Owl Post', 'Carrying a wax-sealed birthday letter straight toward Universe 99!', '#F687B3', 4200);
    }
  };

  const onClickPedestal = () => {
    soundEngine.playSpecialCard();
    if (publicState.fragments >= 3) {
      setReparoCast(true);
      showBubble('pedestal', 'REPARO!', 'All 3 Reality Mug shards snapped together! Ready for Universe 99.', '#FFD166', 4500);
    } else {
      showBubble(
        'pedestal',
        `Coffee Mug Puzzle (${publicState.fragments}/3)`,
        `Recovered ${publicState.fragments}/3 matching coffee mug pieces. Finish remaining stops to cast Reparo!`,
        '#43D9C0',
        3600
      );
    }
  };

  const renderWorldObjectsRowOrPlaced = (isDesktop: boolean) => {
    const wrapper = (id: string, desktopPos: string, visible: boolean, child: React.ReactNode) => {
      if (!visible) return null;
      if (isDesktop) {
        return <div key={id} className={`absolute z-20 ${desktopPos}`}>{child}</div>;
      }
      return <div key={id} className="shrink-0">{child}</div>;
    };

    return (
      <>
        {wrapper(
          'cheddar',
          mapState === 0
            ? 'lg:top-[405px] lg:left-[262px]'
            : mapState === 1
              ? 'lg:top-[185px] lg:left-[135px]'
              : mapState === 2
                ? 'lg:top-[265px] lg:left-[380px]'
                : 'lg:top-[380px] lg:left-[455px]',
          true,
          <button
            type="button"
            data-testid="landmark-cheddar"
            onClick={onClickCheddar}
            title="Cheddar the Corgi"
            className="group p-2 min-w-[48px] min-h-[48px] rounded-xl hover:bg-[#FFD166]/15 transition-transform hover:-translate-y-1 cursor-pointer flex flex-col items-center"
          >
            <CheddarEvolvedSprite state={mapState} impostor={cheddarImpostor} dancing={discoActive} size={46} />
            <span className="text-[9px] font-pixel text-[#FFD166] bg-[#101022]/85 px-1.5 rounded border border-[#09091A]">
              {cheddarImpostor ? 'Impostor?' : 'Cheddar'}
            </span>
          </button>
        )}

        {wrapper(
          'yogurt',
          'lg:top-[535px] lg:left-[64px]',
          true,
          <button
            type="button"
            data-testid="landmark-yogurt"
            onClick={onClickYogurt}
            title="Terry's Yogurt Bench"
            className="p-2 min-w-[48px] min-h-[48px] rounded-xl hover:bg-[#F687B3]/15 transition-transform hover:-translate-y-1 cursor-pointer flex flex-col items-center"
          >
            <YogurtStationSprite state={mapState} spoonsLeft={spoonsLeft} size={42} />
            <span className="text-[9px] font-pixel text-[#F687B3] bg-[#101022]/85 px-1.5 rounded border border-[#09091A]">
              {mapState >= 3 ? "Terry's Supply" : 'Yogurt'}
            </span>
          </button>
        )}

        {wrapper(
          'balloon',
          mapState >= 3 ? 'lg:top-[265px] lg:right-[185px]' : 'lg:top-[530px] lg:left-[210px]',
          true,
          <button
            type="button"
            data-testid="landmark-balloon-arch"
            onClick={onClickBalloonArch}
            title="Captain Holt's Balloon Arch"
            className="p-2 min-w-[48px] min-h-[48px] rounded-xl hover:bg-[#9067F5]/20 transition-transform hover:-translate-y-1 cursor-pointer flex flex-col items-center"
          >
            <EvolvingBalloonArchSprite balloonsCount={totalBalloons} size={58} />
            <span className="text-[9px] font-pixel text-[#A78BFA] bg-[#101022]/85 px-1.5 rounded border border-[#09091A]">
              {totalBalloons >= 5 ? 'VINDICATION!' : 'Balloon'}
            </span>
          </button>
        )}

        {wrapper(
          'amy-binder',
          'lg:top-[145px] lg:left-[40px]',
          true,
          <button
            type="button"
            data-testid="landmark-amy-binder"
            onClick={() => {
              soundEngine.playClick();
              setBinderOpen(true);
            }}
            title="Amy's Case Binder"
            className="p-2 min-w-[48px] min-h-[48px] rounded-xl hover:bg-[#6FA8FF]/15 transition-transform hover:-translate-y-1 cursor-pointer flex flex-col items-center"
          >
            <AmyBinderSprite size={40} />
            <span className="text-[9px] font-pixel text-[#6FA8FF] bg-[#101022]/85 px-1.5 rounded border border-[#09091A]">
              Amy&apos;s Binder
            </span>
          </button>
        )}

        {wrapper(
          'marauders',
          'lg:top-[28px] lg:left-[32px]',
          true,
          <button
            type="button"
            data-testid="landmark-marauders-map"
            onClick={() => {
              soundEngine.playClick();
              setMarauderOpen(true);
            }}
            title="The Marauder's Map"
            className="p-2 min-w-[48px] min-h-[48px] rounded-xl hover:bg-[#E6D9BE]/15 transition-transform hover:-translate-y-1 cursor-pointer flex flex-col items-center"
          >
            <MaraudersParchmentSprite size={40} />
            <span className="text-[9px] font-pixel text-[#FAF3E3] bg-[#101022]/85 px-1.5 rounded border border-[#09091A]">
              Marauder&apos;s Map
            </span>
          </button>
        )}

        {wrapper(
          'wand',
          'lg:top-[395px] lg:left-[375px]',
          true,
          <button
            type="button"
            data-testid="landmark-wand"
            onClick={onClickWand}
            title="Cast Lumos / Nox"
            className="p-2 min-w-[48px] min-h-[48px] rounded-xl hover:bg-[#FFD166]/20 transition-transform hover:-translate-y-1 cursor-pointer flex flex-col items-center"
          >
            <WandSprite lit={lumosLit} size={40} />
            <span className="text-[9px] font-pixel text-[#FFD166] bg-[#101022]/85 px-1.5 rounded border border-[#09091A]">
              {lumosLit ? 'Nox' : 'Lumos'}
            </span>
          </button>
        )}

        {wrapper(
          'candles',
          'lg:top-[160px] lg:left-[645px]',
          true,
          <button
            type="button"
            data-testid="landmark-candles"
            onClick={onClickCandles}
            title="Floating Candles"
            className="p-2 min-w-[48px] min-h-[48px] rounded-xl hover:bg-[#FFD166]/15 cursor-pointer flex items-end gap-1"
          >
            <FloatingCandleSprite lit={candlesLit || mapState >= 1} floating={candlesLit || mapState >= 1} size={24} />
            {(mapState >= 2 || candlesLit) && (
              <FloatingCandleSprite lit floating size={20} />
            )}
          </button>
        )}

        {wrapper(
          'platform-934',
          'lg:top-[305px] lg:left-[268px]',
          true,
          <button
            type="button"
            data-testid="landmark-platform-934"
            onClick={onClickPlatform}
            title="Platform 9 3/4 Brick Wall"
            className="p-2 min-w-[48px] min-h-[48px] rounded-xl hover:bg-[#F47785]/15 transition-transform hover:-translate-y-1 cursor-pointer flex flex-col items-center"
          >
            <PlatformArchSprite state={mapState} trainPassing={platformTrainActive} size={54} />
            <span className="text-[9px] font-pixel text-[#FAF3E3] bg-[#101022]/85 px-1.5 rounded border border-[#09091A]">
              {mapState >= 1 ? 'Platform 9¾' : 'Brick Wall'}
            </span>
          </button>
        )}

        {wrapper(
          'heist-belt',
          'lg:top-[530px] lg:left-[655px]',
          true,
          <button
            type="button"
            data-testid="landmark-heist-belt"
            onClick={onClickHeistBelt}
            title="Halloween Heist Championship Belt"
            className="p-2 min-w-[48px] min-h-[48px] rounded-xl hover:bg-[#FFD166]/20 transition-transform hover:-translate-y-1 cursor-pointer flex flex-col items-center"
          >
            <div className={beltCelebrated ? 'animate-bounce' : ''}>
              <HeistBeltCaseSprite unlocked={mapState >= 3} size={44} />
            </div>
            <span className="text-[9px] font-pixel text-[#FFD166] bg-[#101022]/85 px-1.5 rounded border border-[#09091A]">
              Heist Belt
            </span>
          </button>
        )}

        {wrapper(
          'owl-post',
          'lg:top-[30px] lg:left-[735px]',
          true,
          <button
            type="button"
            data-testid="landmark-owl-post"
            onClick={onClickOwl}
            title="Owl Post"
            className={`p-2 min-w-[48px] min-h-[48px] rounded-xl hover:bg-[#F687B3]/20 transition-all cursor-pointer flex flex-col items-center ${
              owlSent && mapState >= 3 ? 'translate-x-8 -translate-y-2' : ''
            }`}
          >
            <OwlPostSprite state={mapState} size={40} />
            <span className="text-[9px] font-pixel text-[#E2E8F0] bg-[#101022]/85 px-1.5 rounded border border-[#09091A]">
              {mapState >= 3 ? 'Sealed Letter' : 'Owl Post'}
            </span>
          </button>
        )}

        {wrapper(
          'mirror-erised',
          'lg:top-[325px] lg:right-[48px]',
          true,
          <button
            type="button"
            data-testid="landmark-mirror-erised"
            onClick={onClickMirror}
            title="The Mirror of Erised"
            className="p-2 min-w-[48px] min-h-[48px] rounded-xl hover:bg-[#F687B3]/20 transition-transform hover:-translate-y-1 cursor-pointer flex flex-col items-center"
          >
            <MirrorErisedSprite revealed={mapState >= 3} cleared={mirrorCleared && mapState >= 3} size={48} />
            <span className="text-[9px] font-pixel text-[#F687B3] bg-[#101022]/85 px-1.5 rounded border border-[#09091A]">
              Mirror
            </span>
          </button>
        )}

        {wrapper(
          'snitch',
          snitchDesktopPositions[snitchPosIdx],
          mapState >= 1,
          <button
            type="button"
            data-testid="landmark-snitch"
            onClick={onClickSnitch}
            title="Catch the Golden Snitch"
            className="p-2 min-w-[48px] min-h-[48px] rounded-full hover:scale-110 cursor-pointer flex flex-col items-center"
          >
            <div className="animate-bounce">
              <GoldenSnitchSprite size={42} />
            </div>
            {snitchCaughtCount > 0 && (
              <span className="text-[8px] font-pixel text-[#09091A] bg-[#FFD166] px-1 rounded">
                +150
              </span>
            )}
          </button>
        )}

        {wrapper(
          'dobby-sock',
          'lg:top-[525px] lg:left-[415px]',
          mapState >= 1,
          <button
            type="button"
            data-testid="landmark-dobby-sock"
            onClick={onClickDobby}
            title="Dobby's Sock"
            className="p-2 min-w-[48px] min-h-[48px] rounded-xl hover:bg-[#43D9C0]/20 transition-transform hover:-translate-y-1 cursor-pointer flex flex-col items-center"
          >
            <DobbySockSprite elfVisible={dobbyFound} size={38} />
            <span className="text-[9px] font-pixel text-[#43D9C0] bg-[#101022]/85 px-1.5 rounded border border-[#09091A]">
              {dobbyFound ? 'Dobby!' : 'Mystery Sock'}
            </span>
          </button>
        )}

        {wrapper(
          'pontiac',
          '',
          mapState >= 1 && !isDesktop,
          <button
            type="button"
            data-testid="landmark-pontiac"
            onClick={onClickPontiac}
            title="Pontiac Bandit"
            className="p-2 min-w-[48px] min-h-[48px] rounded-xl hover:bg-[#6FA8FF]/20 transition-all duration-500 cursor-pointer flex flex-col items-center"
          >
            <PontiacCarSprite state={mapState} facingLeft={pontiacSpotIdx === 2} size={54} />
            <span className="text-[9px] font-pixel text-[#6FA8FF] bg-[#101022]/85 px-1.5 rounded border border-[#09091A]">
              Pontiac
            </span>
          </button>
        )}

        {wrapper(
          'gina-disco',
          'lg:top-[125px] lg:left-[505px]',
          mapState >= 2,
          <button
            type="button"
            data-testid="landmark-gina-disco"
            onClick={onClickDisco}
            title="Gina's Disco Ball"
            className="p-2 min-w-[48px] min-h-[48px] rounded-xl hover:bg-[#F687B3]/20 transition-transform hover:-translate-y-1 cursor-pointer flex flex-col items-center"
          >
            <GinaDiscoBallSprite active={discoActive} size={42} />
            <span className="text-[9px] font-pixel text-[#F687B3] bg-[#101022]/85 px-1.5 rounded border border-[#09091A]">
              Disco Ball
            </span>
          </button>
        )}
      </>
    );
  };

  return (
    <main className="relative z-10 max-w-[1160px] mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-5">
      {/* Top Celebration Banner when a new Coffee Mug Puzzle Shard joins (NO early fullscreen video!) */}
      {justCollectedFragment !== null && justCollectedFragment >= 1 && justCollectedFragment <= 3 && (
        <div
          data-testid="mug-puzzle-toast"
          className="arcade-panel p-3.5 sm:p-4 border-2 border-[#FFD166] flex flex-wrap items-center justify-between gap-3 bg-[#1D1B44]"
        >
          <div className="flex items-center gap-3">
            <CoffeeMugPuzzleSprite fragments={publicState.fragments} reparoActive size={48} />
            <div>
              <div className="text-[11px] font-pixel text-[#FFD166] tracking-wider">
                {publicState.fragments >= 3
                  ? 'REPARO! ALL 3 COFFEE MUG PIECES JOINED!'
                  : `COFFEE MUG PUZZLE PIECE ${publicState.fragments}/3 SNAPPED IN!`}
              </div>
              <p className="text-xs sm:text-sm text-slate-200">
                {publicState.fragments >= 3
                  ? 'Explore the transformed celebration world below, then step into Universe 99 together!'
                  : 'The cosmic map evolved! Look around for newly awakened secrets before jumping to the next stop.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismissFragmentBanner}
            className="arcade-btn btn-gold px-3.5 py-2 min-h-[40px] text-xs font-pixel"
          >
            Nice! ✓
          </button>
        </div>
      )}

      {/* Map Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-[#9067F5] text-white border border-[#09091A] text-[10px] font-pixel font-bold tracking-widest">
              {moodInfo.badge}
            </span>
            <span className="text-[11px] uppercase tracking-[0.18em] text-[#43D9C0] font-bold">
              {moodInfo.title}
            </span>
          </div>
          <h1 className="font-pixel text-2xl sm:text-4xl text-white drop-shadow-[0_3px_0_#09091A]">
            LIVING MULTIVERSE MAP
          </h1>
          <p className="text-xs sm:text-sm text-slate-200 max-w-2xl">{moodInfo.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={onClickPedestal}
          className="arcade-panel px-3.5 py-2 flex items-center gap-3 hover:-translate-y-0.5 transition-transform cursor-pointer border-2 border-[#FFD166]/65 min-h-[54px]"
        >
          <CoffeeMugPuzzleSprite fragments={publicState.fragments} reparoActive={reparoCast} size={40} />
          <div className="text-left">
            <div className="text-[10px] uppercase tracking-wider text-[#F687B3] font-bold">
              Reality Coffee Mug Puzzle
            </div>
            <div className="font-pixel text-sm text-[#FFD166]">
              {publicState.fragments}/3 Pieces Joined
            </div>
          </div>
        </button>
      </div>

      {/* LIVING INTERACTIVE MAP STAGE */}
      <section
        aria-label="Living Interactive Multiverse World"
        className={`arcade-panel relative p-3 sm:p-5 overflow-hidden transition-colors duration-700 ${
          discoActive ? 'ring-4 ring-[#F687B3]' : ''
        }`}
        style={{
          backgroundImage:
            mapState >= 3
              ? 'radial-gradient(circle at 50% 45%, rgba(255,209,102,0.18), transparent 45%), radial-gradient(circle at 85% 25%, rgba(246,135,179,0.22), transparent 55%), linear-gradient(180deg, #1E1B4B 0%, #101022 100%)'
              : mapState === 2
                ? 'radial-gradient(circle at 30% 35%, rgba(67,217,192,0.16), transparent 45%), radial-gradient(circle at 75% 65%, rgba(144,103,245,0.18), transparent 55%), linear-gradient(180deg, #19183B 0%, #101022 100%)'
                : 'radial-gradient(circle at 50% 50%, rgba(144,103,245,0.12), transparent 55%), linear-gradient(180deg, #14132C 0%, #101022 100%)',
        }}
      >
        {/* Gina's Disco Lights wash (3s) */}
        {discoActive && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 opacity-25 animate-pulse"
            style={{
              background:
                'radial-gradient(circle at 25% 30%, #F687B3, transparent 40%), radial-gradient(circle at 75% 40%, #43D9C0, transparent 40%), radial-gradient(circle at 50% 75%, #FFD166, transparent 40%)',
            }}
          />
        )}

        {/* Lumos Warm Aura & Hidden Stars */}
        {lumosLit && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-500"
            style={{
              background:
                mapState >= 3
                  ? 'radial-gradient(circle at 58% 42%, rgba(255,232,163,0.22), transparent 62%)'
                  : 'radial-gradient(circle at 42% 62%, rgba(255,232,163,0.18), transparent 44%)',
            }}
          >
            <div className="absolute top-[22%] left-[44%] text-[#FFD166] font-pixel text-xs animate-pulse">
              ✦ ✧ ✦
            </div>
            {mapState >= 3 && (
              <div className="absolute top-[28%] right-[22%] text-[#FFD166] font-pixel text-sm animate-pulse">
                ✦ → ✦ → UNIVERSE 99
              </div>
            )}
          </div>
        )}

        {/* Desktop Scenic World Canvas */}
        {isDesktop ? (
          <div className="relative w-full h-[615px]">
          <svg
            aria-hidden="true"
            viewBox="0 0 1100 615"
            className="pointer-events-none absolute inset-0 w-full h-full"
          >
            <path
              d="M 150 380 C 210 340, 230 140, 340 130"
              fill="none"
              stroke={completed.has('basketball') ? '#FFD166' : '#334155'}
              strokeWidth="6"
              strokeDasharray="10 8"
              strokeLinecap="round"
            />
            <path
              d="M 445 130 C 540 140, 560 365, 675 375"
              fill="none"
              stroke={completed.has('doodle') ? '#43D9C0' : '#334155'}
              strokeWidth="6"
              strokeDasharray="10 8"
              strokeLinecap="round"
            />
            <path
              d="M 785 375 C 845 360, 880 155, 955 135"
              fill="none"
              stroke={completed.has('uno') ? '#F687B3' : '#334155'}
              strokeWidth="6"
              strokeDasharray="10 8"
              strokeLinecap="round"
            />
          </svg>

          {/* Central Reparo Coffee Mug Pedestal */}
          <div className="absolute z-20 top-[248px] left-[490px] -translate-x-1/2">
            <button
              type="button"
              data-testid="landmark-pedestal"
              onClick={onClickPedestal}
              className="arcade-panel px-4 py-3 flex flex-col items-center gap-1 hover:-translate-y-1 transition-transform cursor-pointer border-2 border-[#FFD166]/65 bg-[#19183B]/95"
            >
              <CoffeeMugPuzzleSprite fragments={publicState.fragments} reparoActive={reparoCast} size={74} />
              <span className="font-pixel text-[11px] text-[#FFD166]">
                {publicState.fragments >= 3 ? 'REPARO! MUG READY' : `MUG PEDESTAL (${publicState.fragments}/3)`}
              </span>
            </button>
          </div>

          {/* 4 Universe Station Islands */}
          {STATIONS.map((u) => {
            const isDone = completed.has(u.id);
            const unlocked = isGameUnlocked(publicState, u.id);
            const status = isDone ? 'completed' : unlocked ? 'available' : 'locked';
            return (
              <div key={u.id} className={`absolute z-20 w-[224px] ${u.desktopPos}`}>
                <button
                  type="button"
                  data-testid={`portal-${u.id}`}
                  disabled={!unlocked}
                  onClick={() => {
                    soundEngine.playPortalUnlock();
                    onEnterGame(u.id, isDone && u.id !== 'finale');
                  }}
                  className={`arcade-panel w-full p-3 flex flex-col items-center text-center gap-1.5 transition-transform ${
                    unlocked
                      ? 'hover:-translate-y-1 active:translate-y-0.5 cursor-pointer'
                      : 'opacity-60 cursor-not-allowed'
                  }`}
                  style={{
                    boxShadow: unlocked
                      ? `0 5px 0 ${u.lipColor}, 0 10px 20px rgba(4,4,18,0.6), inset 0 0 0 1.5px ${u.color}88`
                      : undefined,
                  }}
                >
                  <div className="w-full flex items-center justify-between text-[10px] font-pixel">
                    <span className="px-1.5 py-0.5 rounded border border-[#09091A]" style={{ backgroundColor: u.color, color: '#09091A' }}>
                      STOP {u.stepNum}
                    </span>
                    <span className="text-slate-200">{u.shardName}</span>
                  </div>
                  <div className="relative">
                    <PixelPortal color={u.color} status={status} size={72} />
                    <div className="absolute -top-1 -right-1 p-1 rounded bg-[#101022] border border-[#09091A]">
                      <UniverseEmblemIcon kind={u.id} size={14} />
                    </div>
                  </div>
                  <h2 className="font-pixel text-sm text-white leading-tight">{u.title}</h2>
                  <p className="text-[10px] text-slate-300 leading-tight">{u.subtitle}</p>
                  <span
                    className="px-2.5 py-1 rounded text-[10px] font-pixel font-bold uppercase border border-[#09091A]"
                    style={{
                      backgroundColor: isDone ? '#FFD166' : unlocked ? u.color : '#1B1A38',
                      color: isDone || unlocked ? '#09091A' : '#CBD5E1',
                    }}
                  >
                    {isDone
                      ? u.id === 'finale'
                        ? 'VISIT FINALE →'
                        : 'REPLAY LEVEL ↻'
                      : unlocked
                        ? 'ENTER PORTAL →'
                        : 'LOCKED'}
                  </span>
                </button>
              </div>
            );
          })}

          {renderWorldObjectsRowOrPlaced(true)}

          {mapState >= 1 && (
            <div
              className="absolute z-20 transition-all duration-700"
              style={{ top: pontiacSpot.top, left: pontiacSpot.left }}
            >
              <button
                type="button"
                data-testid="landmark-pontiac-desktop"
                onClick={onClickPontiac}
                title="Pontiac Bandit"
                className="p-2 min-w-[48px] min-h-[48px] rounded-xl hover:bg-[#6FA8FF]/20 cursor-pointer flex flex-col items-center"
              >
                <PontiacCarSprite state={mapState} facingLeft={pontiacSpotIdx === 2} size={54} />
                <span className="text-[9px] font-pixel text-[#6FA8FF] bg-[#101022]/85 px-1.5 rounded border border-[#09091A]">
                  Pontiac
                </span>
              </button>
            </div>
          )}
        </div>
        ) : (
        <div className="space-y-4">
          <div className="flex justify-center">
            <button
              type="button"
              onClick={onClickPedestal}
              className="arcade-panel px-4 py-3 flex items-center gap-3 border-2 border-[#FFD166]/65 bg-[#19183B]/95"
            >
              <CoffeeMugPuzzleSprite fragments={publicState.fragments} reparoActive={reparoCast} size={56} />
              <div className="text-left">
                <div className="font-pixel text-xs text-[#FFD166]">
                  {publicState.fragments >= 3 ? 'REPARO! MUG ASSEMBLED' : `MUG PEDESTAL (${publicState.fragments}/3)`}
                </div>
                <div className="text-[11px] text-slate-300">Tap to inspect puzzle pieces</div>
              </div>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {STATIONS.map((u) => {
              const isDone = completed.has(u.id);
              const unlocked = isGameUnlocked(publicState, u.id);
              const status = isDone ? 'completed' : unlocked ? 'available' : 'locked';
              return (
                <button
                  key={u.id}
                  type="button"
                  data-testid={`portal-${u.id}`}
                  disabled={!unlocked}
                  onClick={() => {
                    soundEngine.playPortalUnlock();
                    onEnterGame(u.id, isDone && u.id !== 'finale');
                  }}
                  className={`arcade-panel w-full p-3.5 min-h-[100px] flex items-center gap-3 text-left ${
                    unlocked ? 'cursor-pointer active:translate-y-0.5' : 'opacity-60 cursor-not-allowed'
                  }`}
                >
                  <PixelPortal color={u.color} status={status} size={62} />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-[10px] font-pixel" style={{ color: u.color }}>
                      STOP {u.stepNum} • {u.shardName}
                    </div>
                    <h2 className="font-pixel text-base text-white leading-tight">{u.title}</h2>
                    <p className="text-[11px] text-slate-300">{u.subtitle}</p>
                    <span
                      className="inline-block px-2 py-0.5 rounded text-[10px] font-pixel font-bold border border-[#09091A]"
                      style={{
                        backgroundColor: isDone ? '#FFD166' : unlocked ? u.color : '#1B1A38',
                        color: isDone || unlocked ? '#09091A' : '#CBD5E1',
                      }}
                    >
                      {isDone ? (u.id === 'finale' ? 'VISIT →' : 'REPLAY ↻') : unlocked ? 'TRAVEL →' : 'LOCKED'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-[#FFD166]/25">
            <div className="text-[10px] font-pixel text-[#FFD166] mb-2">
              WORLD SECRETS AROUND YOU (TAP SPRITES):
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {renderWorldObjectsRowOrPlaced(false)}
            </div>
          </div>
        </div>
        )}

        {/* Transient In-World Speech Bubble */}
        {bubble && (
          <div
            data-testid="landmark-quote-box"
            className="mt-3 arcade-panel-paper p-3 flex items-center justify-between gap-3 text-xs sm:text-sm text-[#4A3525]"
            style={{ borderColor: bubble.accent }}
          >
            <div>
              <span className="font-pixel font-bold uppercase mr-2">[{bubble.speaker}]</span>
              <span>{bubble.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBubble(null)}
              className="px-2.5 py-1 min-h-[34px] rounded bg-[#4A3525] text-white text-[10px] font-pixel shrink-0"
            >
              ×
            </button>
          </div>
        )}
      </section>

      {/* Side Quest Trail: Marauder's Draw & Guess Bonus Mode */}
      <div className="arcade-panel p-4 flex flex-wrap items-center justify-between gap-4 border-2 border-[#09091A]">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-[#43D9C0] text-[#09091A] border border-[#09091A] text-[10px] font-pixel font-bold">
              SECRET SIDE TRAIL
            </span>
            <h2 className="font-pixel text-lg text-[#FFD166]">
              MARAUDER&apos;S LIVE DRAW &amp; GUESS
            </h2>
          </div>
          <p className="text-xs text-slate-300">
            {completed.has('doodle')
              ? 'Legilimency unlocked! Pick a category together — one draws live while the other guesses!'
              : 'Complete Stop 02 (Room of Sketching / Doodleverse) to unlock this bonus side-trail!'}
          </p>
        </div>

        <button
          type="button"
          data-testid="portal-doodle-bonus"
          disabled={!completed.has('doodle')}
          onClick={() => {
            soundEngine.playPortalUnlock();
            onEnterDoodleBonus();
          }}
          className={`arcade-btn px-5 py-2.5 min-h-[44px] font-pixel text-sm ${
            completed.has('doodle')
              ? 'btn-energy'
              : 'btn-slate opacity-85 text-slate-100 cursor-not-allowed'
          }`}
        >
          {completed.has('doodle') ? 'Enter Draw & Guess 🎨' : 'Locked (Beat Doodleverse)'}
        </button>
      </div>

      {/* Bottom Detective Log */}
      <div className="arcade-panel-dark p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {host && <PixelAvatar avatarId={host.avatarId} mood="happy" size={40} />}
          {guest && <PixelAvatar avatarId={guest.avatarId} mood="happy" size={40} />}
          <div className="text-xs sm:text-sm text-slate-200 min-w-0">
            <span className="font-bold text-[#FFD166]">Precinct Log: </span>
            <span>{publicState.lastNotification ?? 'Ready for portal jump.'}</span>
          </div>
        </div>
        <span className="text-xs font-pixel text-[#43D9C0]">
          {allCompleted ? 'ALL STOPS UNLOCKED & REPLAYABLE • NINE-NINE!' : 'MISCHIEF MANAGED • NINE-NINE!'}
        </span>
      </div>

      {/* Amy's Organized Pixel Case Binder */}
      {binderOpen && (
        <div className="fixed inset-0 z-50 bg-[#070714]/85 flex items-center justify-center p-4">
          <div className="arcade-panel max-w-xl w-full p-5 space-y-4 max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-700 pb-2.5">
              <div>
                <div className="text-[10px] font-pixel text-[#6FA8FF]">LAMINATED • TABBED BY DATE</div>
                <h3 className="font-pixel text-xl text-white">AMY SANTIAGO&apos;S CASE BINDER</h3>
              </div>
              <button
                type="button"
                onClick={() => setBinderOpen(false)}
                className="arcade-btn btn-slate px-3 py-1.5 min-h-[38px] text-xs font-pixel"
              >
                Close
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {AMY_BINDER_SECTIONS.filter((sec) => mapState >= sec.minState).map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setBinderTab(sec.id)}
                  className={`px-2.5 py-1.5 min-h-[36px] rounded text-[11px] font-pixel border border-[#09091A] cursor-pointer ${
                    binderTab === sec.id ? 'bg-[#FFD166] text-[#09091A]' : 'bg-[#1B1A38] text-slate-200'
                  }`}
                >
                  {sec.title}
                </button>
              ))}
            </div>

            <div className="arcade-panel-paper p-4 text-xs sm:text-sm text-[#4A3525] space-y-2">
              {binderTab === 'nonsense' && (
                <>
                  <div className="font-pixel font-bold">Case Number: {publicState.caseNumber}</div>
                  <p>
                    Authorized Idiots: {host?.displayName ?? 'Leo'} &amp; {guest?.displayName ?? 'Birthday VIP'}.
                  </p>
                  <p>Completed Universes: {publicState.completedGames.length} / 3.</p>
                </>
              )}
              {binderTab === 'basketball' && publicState.basketball && (
                <>
                  <div className="font-pixel font-bold">Jimmy Jab Hoops Audit</div>
                  <p>
                    Score: {host?.displayName}: {publicState.basketball.scores.host} — {guest?.displayName}:{' '}
                    {publicState.basketball.scores.guest}.
                  </p>
                  <p>Sudden Death Rounds: {publicState.basketball.suddenDeathRound}.</p>
                </>
              )}
              {binderTab === 'doodle' && publicState.doodle && (
                <>
                  <div className="font-pixel font-bold">Evidence Gallery ({publicState.doodle.reveals.length} Rounds)</div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {publicState.doodle.reveals.map((rev) => (
                      <div key={rev.round} className="bg-white/60 p-1.5 rounded border border-[#4A3525]/30">
                        <div className="text-[10px] font-bold truncate">{rev.prompt}</div>
                        {rev.drawings.guest && (
                          <img src={rev.drawings.guest} alt={rev.prompt} className="w-full h-16 object-contain mt-1" />
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}
              {binderTab === 'uno' && publicState.uno && (
                <>
                  <div className="font-pixel font-bold">Azka-Ban UNO Trauma Log</div>
                  <p>Winner: {publicState.uno.winner ? publicState.players[publicState.uno.winner]?.displayName : 'Pending'}.</p>
                  <p>{publicState.uno.winReason}</p>
                </>
              )}
              {binderTab === 'mug' && (
                <div className="flex flex-col items-center gap-2 text-center">
                  <CoffeeMugPuzzleSprite fragments={publicState.fragments} reparoActive={reparoCast} size={76} />
                  <div className="font-pixel font-bold">{publicState.fragments} / 3 Puzzle Shards Logged</div>
                  <p>Recover all 3 pieces to restore the cosmic mug and open Universe 99.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* The Marauder's Map Unfolded Parchment */}
      {marauderOpen && (
        <div className="fixed inset-0 z-50 bg-[#070714]/85 flex items-center justify-center p-4">
          <div className="arcade-panel-paper max-w-lg w-full p-5 text-[#4A3525] space-y-4">
            <div className="text-center border-b-2 border-dashed border-[#4A3525]/30 pb-2">
              <div className="text-[10px] uppercase tracking-[0.2em] font-bold">
                Messrs. Peralta, Santiago &amp; Cheddar Present
              </div>
              <h3 className="font-pixel text-2xl">THE MARAUDER&apos;S CASE MAP</h3>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {STATIONS.map((s) => {
                const done = completed.has(s.id);
                const open = isGameUnlocked(publicState, s.id);
                return (
                  <div key={s.id} className="p-2.5 rounded border-2 border-[#4A3525]/40 bg-[#FFFDF7]">
                    <div className="font-pixel font-bold">{s.title}</div>
                    <div className="text-[11px] mt-0.5">
                      {done
                        ? '🐾 Stamped: Completed ✓'
                        : open
                          ? '🐾 Tiny footsteps heading here...'
                          : '✦ Masked in ink (Locked)'}
                    </div>
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setMarauderOpen(false);
              }}
              className="arcade-btn btn-gold w-full py-2.5 min-h-[44px] font-pixel text-base"
            >
              Mischief Managed!
            </button>
          </div>
        </div>
      )}
    </main>
  );
};
