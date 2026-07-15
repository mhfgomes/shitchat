import { capsule, id, mutation, query, string, table } from "lakebed/server";
import {
  IMAGE_URL_MAX_LENGTH,
  MESSAGE_MAX_LENGTH,
  isTemporaryDurationMinutes,
  isAliasColor,
  isReaction,
  isRoomId,
  isValidAlias,
  isValidImageUrl,
  directImageUrl,
  videoEmbedUrl,
  normalizeImageUrl,
  normalizeMessage,
  type ReactionEmoji,
  type RoomId
} from "../shared/chat";

function assertRoom(roomId: string): asserts roomId is RoomId {
  if (!isRoomId(roomId)) throw new Error("That room does not exist.");
}

async function resolveImageUrl(value: string): Promise<string> {
  if (videoEmbedUrl(value)) return normalizeImageUrl(value);
  const direct = directImageUrl(value);
  try {
    const url = new URL(direct);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (host !== "ibb.co") return direct;
    const response = await fetch(direct, { headers: { accept: "text/html" } });
    if (!response.ok) return direct;
    const html = await response.text();
    const match = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
      ?? html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
    return match?.[1]?.replace(/&amp;/g, "&") ?? direct;
  } catch {
    return direct;
  }
}

export default capsule({
  name: "shit-chat",

  schema: {
    messages: table({
      roomId: string(),
      body: string(),
      imageUrl: string(),
      authorAlias: string(),
      authorColor: string(),
      authorId: string(),
      expiresAt: string().default("")
    }).index("by_room", ["roomId"]),

    reactions: table({
      roomId: string(),
      messageId: id("messages"),
      emoji: string(),
      reactorId: string()
    })
      .index("by_room", ["roomId"])
      .index("by_message", ["messageId"])
      .index("by_message_reactor_emoji", ["messageId", "reactorId", "emoji"])
  },

  queries: {
    messages: query(async (ctx, args: {
      roomId: string;
      pagination: { cursor: string | null; numItems: number };
    }) => {
      assertRoom(args.roomId);
      return ctx.db.messages
        .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
        .order("desc")
        .paginate(args.pagination);
    }),

    roomReactions: query(async (ctx, args: { roomId: string }) => {
      assertRoom(args.roomId);
      return ctx.db.reactions
        .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
        .order("desc")
        .take(1000);
    })
  },

  mutations: {
    sendMessage: mutation(async (ctx, input: {
      roomId: string;
      body: string;
      imageUrl: string;
      authorAlias: string;
      authorColor: string;
      temporaryMinutes: number;
    }) => {
      assertRoom(input.roomId);
      const body = normalizeMessage(input.body);
      const submittedImageUrl = normalizeImageUrl(input.imageUrl);
      const imageUrl = submittedImageUrl ? await resolveImageUrl(submittedImageUrl) : "";

      if (body.length > MESSAGE_MAX_LENGTH) throw new Error(`Messages max out at ${MESSAGE_MAX_LENGTH} characters.`);
      if (imageUrl.length > IMAGE_URL_MAX_LENGTH) throw new Error("That image URL is too long.");
      if (!body && !imageUrl) throw new Error("Write something or attach an image URL.");
      if (imageUrl && !isValidImageUrl(imageUrl)) throw new Error("Images need a valid HTTPS URL.");
      if (!isValidAlias(input.authorAlias)) throw new Error("That alias is invalid.");
      if (!isAliasColor(input.authorColor)) throw new Error("That alias color is invalid.");
      if (input.temporaryMinutes !== 0 && !isTemporaryDurationMinutes(input.temporaryMinutes)) throw new Error("That expiry time is invalid.");

      return ctx.db.messages.insert({
        roomId: input.roomId,
        body,
        imageUrl,
        authorAlias: input.authorAlias,
        authorColor: input.authorColor,
        authorId: ctx.auth.userId,
        expiresAt: input.temporaryMinutes ? new Date(Date.now() + input.temporaryMinutes * 60 * 1000).toISOString() : ""
      });
    }),

    purgeExpiredMessages: mutation(async (ctx, input: { roomId: string }) => {
      assertRoom(input.roomId);
      const now = Date.now();
      const messages = await ctx.db.messages
        .withIndex("by_room", (q) => q.eq("roomId", input.roomId))
        .order("asc")
        .take(1000);

      let deleted = 0;
      for (const message of messages) {
        if (!message.expiresAt || Date.parse(message.expiresAt) > now) continue;
        const reactions = await ctx.db.reactions
          .withIndex("by_message", (q) => q.eq("messageId", message.id))
          .collect();
        for (const reaction of reactions) await ctx.db.reactions.delete(reaction.id);
        await ctx.db.messages.delete(message.id);
        deleted += 1;
      }
      return deleted;
    }),

    toggleReaction: mutation(async (ctx, input: {
      roomId: string;
      messageId: string;
      emoji: ReactionEmoji;
    }) => {
      assertRoom(input.roomId);
      if (!isReaction(input.emoji)) throw new Error("Unsupported reaction.");

      const message = await ctx.db.messages.get(input.messageId);
      if (!message || message.roomId !== input.roomId) throw new Error("That message is no longer here.");

      const existing = await ctx.db.reactions
        .withIndex("by_message_reactor_emoji", (q) =>
          q.eq("messageId", input.messageId)
            .eq("reactorId", ctx.auth.userId)
            .eq("emoji", input.emoji)
        )
        .first();

      if (existing) {
        await ctx.db.reactions.delete(existing.id);
        return false;
      }

      await ctx.db.reactions.insert({
        roomId: input.roomId,
        messageId: input.messageId,
        emoji: input.emoji,
        reactorId: ctx.auth.userId
      });
      return true;
    })
  }
});
