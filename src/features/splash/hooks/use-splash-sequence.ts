import { useCallback, useEffect, useRef, useState } from "react";
import {
  Easing,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

import { SplashTiming } from "../constants";

const easeOut = Easing.out(Easing.cubic);
const easeInOut = Easing.inOut(Easing.cubic);

type SplashSequenceOptions = {
  isReady: boolean;
  reveal: SharedValue<number>;
  onFinish: () => void;
};

export function useSplashSequence({ isReady, reveal, onFinish }: SplashSequenceOptions) {
  const markPop = useSharedValue(1);
  const markRise = useSharedValue(0);
  const speedLines = useSharedValue(1);
  const title = useSharedValue(0);
  const tagline = useSharedValue(0);
  const scene = useSharedValue(0);
  const loader = useSharedValue(0);

  const [introDone, setIntroDone] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const schedule = useCallback((callback: () => void, delay: number) => {
    timers.current.push(setTimeout(callback, delay));
  }, []);

  const start = useCallback(() => {
    speedLines.set(
      withSequence(
        withTiming(0, { duration: SplashTiming.linesOut, easing: Easing.in(Easing.quad) }),
        withTiming(1, { duration: SplashTiming.linesIn, easing: Easing.out(Easing.back(1.6)) }),
      ),
    );
    markPop.set(
      withSequence(
        withTiming(1.08, { duration: SplashTiming.markPop, easing: easeOut }),
        withSpring(1, { damping: 12, stiffness: 140 }),
      ),
    );
    markRise.set(
      withDelay(SplashTiming.markRiseDelay, withTiming(1, { duration: SplashTiming.markRise, easing: easeInOut })),
    );
    title.set(withDelay(SplashTiming.titleDelay, withTiming(1, { duration: SplashTiming.text, easing: easeOut })));
    tagline.set(
      withDelay(SplashTiming.taglineDelay, withTiming(1, { duration: SplashTiming.text, easing: easeOut })),
    );
    scene.set(withDelay(SplashTiming.sceneDelay, withTiming(1, { duration: SplashTiming.scene, easing: easeOut })));
    loader.set(withDelay(SplashTiming.loaderDelay, withTiming(1, { duration: SplashTiming.loader })));

    schedule(() => setIntroDone(true), SplashTiming.minimumDisplay);
  }, [loader, markPop, markRise, schedule, scene, speedLines, tagline, title]);

  useEffect(() => {
    if (!introDone || !isReady) return;
    reveal.set(withTiming(1, { duration: SplashTiming.exit, easing: easeInOut }));
    schedule(onFinish, SplashTiming.exit);
  }, [introDone, isReady, onFinish, reveal, schedule]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  return {
    start,
    progress: { markPop, markRise, speedLines, title, tagline, scene, loader, reveal },
  };
}

export type SplashProgress = ReturnType<typeof useSplashSequence>["progress"];
