export const ROOMS = [
  { id: "tech", label: "Tech", glyph: "</>", description: "Code, gadgets, and questionable architecture" },
  { id: "memes", label: "Memes", glyph: "LOL", description: "Images, GIFs, and internet debris" },
  { id: "shitchat", label: "Shitchat", glyph: "#!", description: "General low-stakes conversation" },
  { id: "gaming", label: "Gaming", glyph: "XP", description: "Games and gaming culture" },
  { id: "random", label: "Random", glyph: "???", description: "Everything else" }
] as const;

export type RoomId = (typeof ROOMS)[number]["id"];

export const REACTIONS = ["👍", "😂", "💩", "❤️"] as const;
export type ReactionEmoji = (typeof REACTIONS)[number];

export const MESSAGE_MAX_LENGTH = 500;
export const IMAGE_URL_MAX_LENGTH = 2048;
export const TEMPORARY_MESSAGE_DURATIONS = [
  { minutes: 15, label: "15 min" },
  { minutes: 60, label: "1 hour" },
  { minutes: 360, label: "6 hours" },
  { minutes: 720, label: "12 hours" },
  { minutes: 1440, label: "24 hours" }
] as const;

export function isTemporaryDurationMinutes(value: number): boolean {
  return TEMPORARY_MESSAGE_DURATIONS.some((option) => option.minutes === value);
}

export const ALIAS_COLORS = [
  "#b7f34a",
  "#ff7a45",
  "#59d9ff",
  "#ffd166",
  "#ff73b3",
  "#b99cff",
  "#6ee7a8",
  "#f6f0df"
] as const;

export const ALIAS_ADJECTIVES = [
  "Feral", "Rusty", "Cursed", "Sleepy", "Unpaid", "Glitchy", "Loud", "Tiny",
  "Wobbly", "Salty", "Haunted", "Greasy", "Cosmic", "Rabid", "Crusty", "Illegal"
] as const;

export const ALIAS_NOUNS = [
  "Pigeon", "Goblin", "Router", "Possum", "Toaster", "Raccoon", "Bug", "Ferret",
  "Potato", "Gremlin", "Modem", "Rat", "Cryptid", "Moth", "Noodle", "Dumpster"
] as const;

export type Message = {
  id: string;
  roomId: RoomId;
  body: string;
  imageUrl: string;
  authorAlias: string;
  authorColor: string;
  authorId: string;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
};

export type Reaction = {
  id: string;
  roomId: RoomId;
  messageId: string;
  emoji: ReactionEmoji;
  reactorId: string;
  createdAt: string;
  updatedAt: string;
};

export function isRoomId(value: string): value is RoomId {
  return ROOMS.some((room) => room.id === value);
}

export function getRoom(value: string) {
  return ROOMS.find((room) => room.id === value);
}

export function isReaction(value: string): value is ReactionEmoji {
  return REACTIONS.some((reaction) => reaction === value);
}

export function normalizeMessage(value: string): string {
  return value.trim();
}

export function normalizeImageUrl(value: string): string {
  return value.trim();
}

export function directImageUrl(value: string): string {
  const normalized = normalizeImageUrl(value);
  try {
    const url = new URL(normalized);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (host === "imgur.com") {
      const parts = url.pathname.split("/").filter(Boolean);
      const id = parts[0] === "gallery" ? parts[1] : parts[0];
      if (id && /^[A-Za-z0-9]+$/.test(id)) return `https://i.imgur.com/${id}.jpg`;
    }
    return normalized;
  } catch {
    return normalized;
  }
}

export function videoEmbedUrl(value: string): string | null {
  try {
    const url = new URL(normalizeImageUrl(value));
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    let id = "";

    if (host === "youtu.be") id = url.pathname.split("/").filter(Boolean)[0] ?? "";
    if (host === "youtube.com" || host === "m.youtube.com") {
      const parts = url.pathname.split("/").filter(Boolean);
      id = url.pathname === "/watch" ? url.searchParams.get("v") ?? "" : (["shorts", "embed", "live"].includes(parts[0]) ? parts[1] ?? "" : "");
    }
    if (id && /^[A-Za-z0-9_-]{6,20}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}`;

    if (host === "vimeo.com" || host === "player.vimeo.com") {
      id = url.pathname.split("/").filter(Boolean).find((part) => /^\d+$/.test(part)) ?? "";
      if (id) return `https://player.vimeo.com/video/${id}`;
    }

    if (host === "dai.ly") id = url.pathname.split("/").filter(Boolean)[0] ?? "";
    if (host === "dailymotion.com") {
      const parts = url.pathname.split("/").filter(Boolean);
      const videoIndex = parts.indexOf("video");
      id = videoIndex >= 0 ? parts[videoIndex + 1] ?? "" : "";
    }
    id = id.split("_")[0];
    if (id && /^[A-Za-z0-9]+$/.test(id)) return `https://www.dailymotion.com/embed/video/${id}`;
  } catch { /* invalid URLs are handled by the normal validator */ }
  return null;
}

export function isValidImageUrl(value: string): boolean {
  if (!value || value.length > IMAGE_URL_MAX_LENGTH || !value.startsWith("https://")) {
    return false;
  }

  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function isValidAlias(value: string): boolean {
  return /^[A-Za-z][A-Za-z0-9]{2,31}$/.test(value);
}

export function isAliasColor(value: string): value is (typeof ALIAS_COLORS)[number] {
  return ALIAS_COLORS.some((color) => color === value);
}
