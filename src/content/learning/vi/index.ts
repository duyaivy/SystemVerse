import type { LessonViOverlay } from "./types";
import { TRACK_01_VI } from "./track01";
import { TRACK_02_VI } from "./track02";
import { TRACK_03_VI } from "./track03";
import { TRACK_04_VI } from "./track04";
import { TRACK_05_VI } from "./track05";
import { TRACK_06_VI } from "./track06";
import { TRACK_07_VI } from "./track07";
import { TRACK_08_VI } from "./track08";
import { TRACK_09_VI } from "./track09";
import { TRACK_10_VI } from "./track10";
import { TRACK_11_VI } from "./track11";
import { TRACK_12_VI } from "./track12";

export const ALL_LESSON_VI_OVERLAYS: Readonly<Record<string, LessonViOverlay>> = {
  ...TRACK_01_VI,
  ...TRACK_02_VI,
  ...TRACK_03_VI,
  ...TRACK_04_VI,
  ...TRACK_05_VI,
  ...TRACK_06_VI,
  ...TRACK_07_VI,
  ...TRACK_08_VI,
  ...TRACK_09_VI,
  ...TRACK_10_VI,
  ...TRACK_11_VI,
  ...TRACK_12_VI,
};

export { TRACKS_META_VI } from "./tracksMeta";
export { GLOSSARY_VI_OVERLAYS } from "./glossary";
export {
  applyGlossaryViOverlay,
  applyLessonViOverlay,
  applyTrackViOverlay,
  auditLessonViOverlayCoverage,
  type GlossaryViOverlay,
  type LessonViOverlay,
  type TrackViOverlay,
} from "./types";
