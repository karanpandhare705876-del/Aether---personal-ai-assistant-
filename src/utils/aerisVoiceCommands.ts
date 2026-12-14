export type AerisCommandType =
  | "come_here"
  | "move_left"
  | "move_right"
  | "follow_me"
  | "stay_here"
  | "come_closer"
  | "move_away"
  | "stop"
  | "reset";

export interface AerisSpatialState {
  offsetX: number;
  offsetY: number;
  zoom: number;
  followMode: boolean;
  lockedStay: boolean;
  rotYDeg: number;
  rotXDeg: number;
  lastCommand?: string;
}

export const DEFAULT_AERIS_SPATIAL_STATE: AerisSpatialState = {
  offsetX: 0,
  offsetY: 0,
  zoom: 1,
  followMode: false,
  lockedStay: false,
  rotYDeg: 0,
  rotXDeg: 0,
};

export function parseAerisVoiceCommand(rawText: string): AerisCommandType | null {
  const lower = rawText.trim().toLowerCase();
  if (!lower) return null;

  if (/\b(return to original position|original position|reset position)\b/.test(lower)) {
    return "reset";
  }
  if (/\b(come here|come center|move to center)\b/.test(lower)) {
    return "come_here";
  }
  if (/\b(move left|go left|step left)\b/.test(lower)) {
    return "move_left";
  }
  if (/\b(move right|go right|step right)\b/.test(lower)) {
    return "move_right";
  }
  if (/\b(follow me|track me)\b/.test(lower)) {
    return "follow_me";
  }
  if (/\b(stay here|stay there|hold position|lock position)\b/.test(lower)) {
    return "stay_here";
  }
  if (/\b(come closer|move closer|zoom in)\b/.test(lower)) {
    return "come_closer";
  }
  if (/\b(move away|step back|move back|zoom out)\b/.test(lower)) {
    return "move_away";
  }
  if (/^(?:aeris\s+)?stop[!.\s]*$/i.test(lower) || /\bstop following\b/.test(lower)) {
    return "stop";
  }
  return null;
}

export function applyAerisCommand(
  prev: AerisSpatialState,
  command: AerisCommandType
): AerisSpatialState {
  switch (command) {
    case "come_here":
      return {
        ...prev,
        offsetX: 0,
        offsetY: 0,
        zoom: Math.max(prev.zoom, 1.15),
        followMode: false,
        lockedStay: false,
        lastCommand: "Moved to center",
      };
    case "move_left":
      return {
        ...prev,
        offsetX: Math.max(-180, prev.offsetX - 85),
        followMode: false,
        lockedStay: false,
        lastCommand: "Moved left",
      };
    case "move_right":
      return {
        ...prev,
        offsetX: Math.min(180, prev.offsetX + 85),
        followMode: false,
        lockedStay: false,
        lastCommand: "Moved right",
      };
    case "follow_me":
      return {
        ...prev,
        followMode: true,
        lockedStay: false,
        lastCommand: "Following pointer",
      };
    case "stay_here":
      return {
        ...prev,
        followMode: false,
        lockedStay: true,
        lastCommand: "Position locked",
      };
    case "come_closer":
      return {
        ...prev,
        zoom: Math.min(2.15, Number((prev.zoom + 0.3).toFixed(2))),
        lastCommand: "Zoomed closer",
      };
    case "move_away":
      return {
        ...prev,
        zoom: Math.max(0.65, Number((prev.zoom - 0.3).toFixed(2))),
        lastCommand: "Stepped back",
      };
    case "stop":
      return {
        ...prev,
        followMode: false,
        lockedStay: true,
        lastCommand: "Stopped",
      };
    case "reset":
      return {
        ...DEFAULT_AERIS_SPATIAL_STATE,
        lastCommand: "Returned to original position",
      };
  }
}
