import {
  Link,
  Route,
  Router,
  Routes,
  useAuth,
  useMutation,
  useNavigate,
  usePaginatedQuery,
  useParams,
  useQuery
} from "lakebed/client";
import type { ComponentChildren } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import {
  ALIAS_ADJECTIVES,
  ALIAS_COLORS,
  ALIAS_NOUNS,
  IMAGE_URL_MAX_LENGTH,
  MESSAGE_MAX_LENGTH,
  REACTIONS,
  ROOMS,
  TEMPORARY_MESSAGE_DURATIONS,
  getRoom,
  isAliasColor,
  isRoomId,
  isValidAlias,
  isValidImageUrl,
  normalizeImageUrl,
  normalizeMessage,
  videoEmbedUrl,
  type Message,
  type Reaction,
  type ReactionEmoji,
  type RoomId
} from "../shared/chat";

type Identity = { alias: string; color: string };
type Draft = { body: string; imageUrl: string; temporaryMinutes: number };
const IDENTITY_KEY = "shit-chat-identity-v1";

function makeIdentity(): Identity {
  const adjective = ALIAS_ADJECTIVES[Math.floor(Math.random() * ALIAS_ADJECTIVES.length)];
  const noun = ALIAS_NOUNS[Math.floor(Math.random() * ALIAS_NOUNS.length)];
  const number = Math.floor(Math.random() * 90) + 10;
  const color = ALIAS_COLORS[Math.floor(Math.random() * ALIAS_COLORS.length)];
  return { alias: `${adjective}${noun}${number}`, color };
}

function loadIdentity(): Identity {
  try {
    const saved = JSON.parse(localStorage.getItem(IDENTITY_KEY) ?? "null") as Identity | null;
    if (saved && isValidAlias(saved.alias) && isAliasColor(saved.color)) return saved;
  } catch { /* regenerate corrupt local state */ }
  const identity = makeIdentity();
  localStorage.setItem(IDENTITY_KEY, JSON.stringify(identity));
  return identity;
}

function RoomNav({ activeRoom }: { activeRoom?: RoomId }) {
  return (
    <nav aria-label="Chat rooms" className="flex gap-1.5 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible md:px-3 md:pb-0">
      {ROOMS.map((room) => {
        const active = room.id === activeRoom;
        return (
          <Link
            aria-current={active ? "page" : undefined}
            className={`group flex min-w-max items-center gap-3 rounded-xl px-3 py-2.5 text-left transition duration-200 focus:outline-none focus:ring-2 focus:ring-[#d8a96b]/60 md:min-w-0 ${
              active
                ? "bg-[#292a2d] text-[#f5f1e8] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]"
                : "text-[#8d8b86] hover:bg-[#222326] hover:text-[#e8e3da]"
            }`}
            key={room.id}
            to={`/room/${room.id}`}
          >
            <span className={`flex h-7 w-7 items-center justify-center rounded-lg font-mono text-[9px] font-semibold ${active ? "bg-[#d8a96b] text-[#18191b]" : "bg-[#292a2d] text-[#777873] group-hover:text-[#d8a96b]"}`}>{room.glyph}</span>
            <span className="text-[13px] font-medium tracking-[-0.01em]">{room.label}</span>
            {active ? <span className="ml-auto hidden h-1.5 w-1.5 rounded-full bg-[#d8a96b] shadow-[0_0_10px_#d8a96b] md:block" /> : null}
          </Link>
        );
      })}
    </nav>
  );
}

function Shell({ children, activeRoom, identity }: { children: ComponentChildren; activeRoom?: RoomId; identity: Identity }) {
  return (
    <main className="min-h-screen bg-[#141517] font-sans text-[#ebe7df] selection:bg-[#d8a96b] selection:text-[#171719]">
      <style>{`@import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Manrope:wght@400;500;600;700&display=swap'); html{background:#141517} body{margin:0} *{scrollbar-width:thin;scrollbar-color:#38393d transparent} .font-sans{font-family:'Manrope',sans-serif}.font-mono{font-family:'DM Mono',monospace}@keyframes soft-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}.message-in{animation:soft-in .28s ease both}@media(prefers-reduced-motion:reduce){.message-in{animation:none}}`}</style>
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_70%_-20%,rgba(216,169,107,0.09),transparent_38%)]" />
      <div className="relative mx-auto min-h-screen max-w-[1600px] md:grid md:grid-cols-[232px_minmax(0,1fr)]">
        <aside className="border-b border-white/[0.06] bg-[#191a1d]/95 backdrop-blur-xl md:sticky md:top-0 md:h-screen md:border-b-0 md:border-r">
          <div className="flex items-center justify-between px-4 py-3.5 md:block md:px-5 md:pb-6 md:pt-6">
            <Link className="group block rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d8a96b]/60" to="/room/shitchat">
              <h1 className="text-xl font-semibold leading-none tracking-[-0.045em] md:text-2xl">
                shit<span className="text-[#d8a96b]">chat</span><span className="text-[#686862]">/</span>
              </h1>
              <p className="mt-1 hidden font-mono text-[9px] uppercase tracking-[0.18em] text-[#686862] md:block">anonymous frequency</p>
            </Link>
            <div className="flex items-center gap-2 rounded-full border border-white/[0.07] bg-white/[0.035] px-2.5 py-1.5 md:mt-5 md:w-full md:rounded-xl md:px-3 md:py-2.5">
              <span className="h-6 w-6 shrink-0 rounded-full ring-2 ring-white/5" style={{ backgroundColor: identity.color }} />
              <div className="min-w-0">
                <p className="hidden font-mono text-[8px] uppercase tracking-[0.12em] text-[#676863] md:block">your disposable name</p>
                <p className="max-w-32 truncate text-[11px] font-semibold text-[#d9d5cd] md:max-w-none">{identity.alias}</p>
              </div>
            </div>
          </div>
          <RoomNav activeRoom={activeRoom} />
          <div className="absolute bottom-6 hidden px-5 font-mono text-[9px] leading-5 text-[#555651] md:block">
            <p className="mb-1 flex items-center gap-2 text-[#8b8b84]"><span className="h-1.5 w-1.5 rounded-full bg-[#79a878] shadow-[0_0_8px_#79a878]" /> public channel</p>
            <p>no accounts · no history on you</p>
          </div>
        </aside>
        {children}
      </div>
    </main>
  );
}

function ExternalImage({ url }: { url: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <a className="mt-3 flex items-center justify-between rounded-xl border border-[#ba7b67]/30 bg-[#ba7b67]/5 px-3 py-3 text-xs text-[#d49b88] hover:bg-[#ba7b67]/10" href={url} rel="noreferrer" target="_blank">
        <span>Couldn’t load this image.</span><span className="font-semibold">Open link ↗</span>
      </a>
    );
  }
  return (
    <a className="mt-3 block w-fit max-w-full overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101113] p-1.5 shadow-xl shadow-black/20 focus:outline-none focus:ring-2 focus:ring-[#d8a96b]/60" href={url} rel="noreferrer" target="_blank">
      <img alt="User-posted attachment" className="max-h-[420px] max-w-full rounded-xl object-contain" loading="lazy" onError={() => setFailed(true)} src={url} />
    </a>
  );
}

function ExternalMedia({ url }: { url: string }) {
  const embedUrl = videoEmbedUrl(url);
  if (!embedUrl) return <ExternalImage url={url} />;
  return (
    <div className="mt-3 w-full max-w-2xl overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101113] p-1.5 shadow-xl shadow-black/20">
      <iframe
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        className="aspect-video w-full rounded-xl bg-black"
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        src={embedUrl}
        title="Shared video"
      />
      <a className="block px-2 py-1.5 font-mono text-[8px] text-[#696a65] hover:text-[#d8a96b]" href={url} rel="noreferrer" target="_blank">open original ↗</a>
    </div>
  );
}

function MessageCard({
  message, reactions, currentUserId, pendingReaction, onReact
}: {
  message: Message;
  reactions: Reaction[];
  currentUserId: string;
  pendingReaction: string;
  onReact: (messageId: string, emoji: ReactionEmoji) => void;
}) {
  const timestamp = new Date(message.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const minutesLeft = message.expiresAt ? Math.max(1, Math.ceil((Date.parse(message.expiresAt) - Date.now()) / 60000)) : 0;
  const timeLeft = minutesLeft >= 1440 ? `${Math.ceil(minutesLeft / 1440)}d` : minutesLeft >= 60 ? `${Math.ceil(minutesLeft / 60)}h` : `${minutesLeft}m`;
  return (
    <article className="message-in group relative grid grid-cols-[34px_minmax(0,1fr)] gap-3 rounded-2xl px-2 py-3 transition-colors hover:bg-white/[0.025] sm:px-3">
      <span className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-semibold text-[#18191b] shadow-[inset_0_0_0_1px_rgba(255,255,255,.12)]" style={{ backgroundColor: message.authorColor }}>{message.authorAlias.slice(0, 1)}</span>
      <div className="min-w-0">
      <header className="mb-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="text-[13px] font-semibold tracking-[-0.01em]" style={{ color: message.authorColor }}>{message.authorAlias}</span>
        <time className="font-mono text-[9px] text-[#5f605c]" dateTime={message.createdAt}>{timestamp}</time>
        {message.expiresAt ? <span className="rounded-full bg-[#d8a96b]/10 px-2 py-0.5 font-mono text-[8px] text-[#c99c62]" title="This message deletes itself">◷ {timeLeft}</span> : null}
      </header>
      {message.body ? <p className="max-w-3xl whitespace-pre-wrap break-words text-[14px] leading-6 text-[#d4d0c8]">{message.body}</p> : null}
      {message.imageUrl ? <ExternalMedia url={message.imageUrl} /> : null}
      <div className="mt-2 flex min-h-7 flex-wrap gap-1.5 opacity-70 transition-opacity group-hover:opacity-100">
        {REACTIONS.map((emoji) => {
          const matching = reactions.filter((reaction) => reaction.emoji === emoji);
          const selected = matching.some((reaction) => reaction.reactorId === currentUserId);
          const key = `${message.id}:${emoji}`;
          return (
            <button
              aria-label={`${selected ? "Remove" : "Add"} ${emoji} reaction`}
              aria-pressed={selected}
              className={`min-w-9 rounded-full border px-2 py-1 text-xs transition active:scale-90 focus:outline-none focus:ring-2 focus:ring-[#d8a96b]/60 ${
                selected ? "border-[#d8a96b]/35 bg-[#d8a96b]/10 text-[#eee9df]" : "border-white/[0.07] bg-white/[0.025] text-[#85857f] hover:bg-white/[0.06] hover:text-white"
              }`}
              disabled={pendingReaction === key}
              key={emoji}
              onClick={() => onReact(message.id, emoji)}
              type="button"
            >
              {emoji}{matching.length ? <span className="ml-1 text-[10px]">{matching.length}</span> : null}
            </button>
          );
        })}
      </div>
      </div>
    </article>
  );
}

function Composer({ roomId, identity, draft, onDraft }: { roomId: RoomId; identity: Identity; draft: Draft; onDraft: (draft: Draft) => void }) {
  const sendMessage = useMutation<[input: { roomId: string; body: string; imageUrl: string; authorAlias: string; authorColor: string; temporaryMinutes: number }], string>("sendMessage");
  const [showImage, setShowImage] = useState(Boolean(draft.imageUrl));
  const [showExpiry, setShowExpiry] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const cleanBody = normalizeMessage(draft.body);
  const cleanImage = normalizeImageUrl(draft.imageUrl);
  const imageOkay = !cleanImage || isValidImageUrl(cleanImage);
  const canSend = Boolean(cleanBody || cleanImage) && cleanBody.length <= MESSAGE_MAX_LENGTH && imageOkay && !sending;

  async function submit() {
    if (!canSend) return;
    setSending(true);
    setError("");
    try {
      await sendMessage({ roomId, body: draft.body, imageUrl: draft.imageUrl, authorAlias: identity.alias, authorColor: identity.color, temporaryMinutes: draft.temporaryMinutes });
      onDraft({ body: "", imageUrl: "", temporaryMinutes: 0 });
      setShowImage(false);
      setShowExpiry(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Message vanished into the pipes. Try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="border-t border-white/[0.06] bg-[#18191c]/95 px-3 pt-3 pb-[max(14px,env(safe-area-inset-bottom))] backdrop-blur-xl sm:px-6 sm:pb-4">
      {showImage ? (
        <div className="mx-auto mb-2 flex max-w-4xl items-center gap-2 rounded-xl border border-white/[0.06] bg-[#202125] p-2">
          <span className="px-1 font-mono text-[9px] text-[#d8a96b]">MEDIA</span>
          <input
            aria-label="HTTPS image or video URL"
            className={`min-w-0 flex-1 rounded-lg border bg-[#17181a] px-3 py-2 text-xs text-[#e8e4dc] outline-none placeholder:text-[#5f605c] focus:border-[#d8a96b]/60 ${cleanImage && !imageOkay ? "border-[#ba7b67]" : "border-white/[0.07]"}`}
            maxLength={IMAGE_URL_MAX_LENGTH}
            onInput={(event) => onDraft({ ...draft, imageUrl: event.currentTarget.value })}
            placeholder="Imgur, YouTube, Vimeo, etc."
            type="url"
            value={draft.imageUrl}
          />
          <button aria-label="Remove image URL" className="rounded-lg px-2 py-1 text-[#73746f] hover:bg-white/5 hover:text-white" onClick={() => { setShowImage(false); onDraft({ ...draft, imageUrl: "" }); }} type="button">×</button>
        </div>
      ) : null}
      <div className="relative mx-auto flex max-w-4xl items-end gap-2 rounded-2xl border border-white/[0.08] bg-[#222327] p-2 shadow-[0_12px_40px_rgba(0,0,0,.24)] focus-within:border-[#d8a96b]/35">
        {showExpiry ? (
          <div className="absolute bottom-[calc(100%+8px)] left-10 z-20 w-44 overflow-hidden rounded-xl border border-white/[0.09] bg-[#242529] p-1.5 shadow-2xl shadow-black/50">
            <p className="px-2 pb-1.5 pt-1 font-mono text-[8px] uppercase tracking-[0.14em] text-[#686964]">disappear after</p>
            <button className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[11px] ${!draft.temporaryMinutes ? "bg-white/[0.06] text-[#eeeae2]" : "text-[#8b8c87] hover:bg-white/[0.04]"}`} onClick={() => { onDraft({ ...draft, temporaryMinutes: 0 }); setShowExpiry(false); }} type="button"><span>Never</span>{!draft.temporaryMinutes ? <span className="text-[#d8a96b]">✓</span> : null}</button>
            {TEMPORARY_MESSAGE_DURATIONS.map((option) => (
              <button className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[11px] ${draft.temporaryMinutes === option.minutes ? "bg-[#d8a96b]/10 text-[#d8a96b]" : "text-[#b0ada6] hover:bg-white/[0.04]"}`} key={option.minutes} onClick={() => { onDraft({ ...draft, temporaryMinutes: option.minutes }); setShowExpiry(false); }} type="button"><span>{option.label}</span>{draft.temporaryMinutes === option.minutes ? <span>✓</span> : null}</button>
            ))}
          </div>
        ) : null}
        <div className="flex shrink-0 items-center gap-0.5">
          <button aria-label="Add media URL" className="flex h-10 w-10 items-center justify-center rounded-xl text-lg text-[#777873] transition hover:bg-white/[0.05] hover:text-[#d8a96b] focus:outline-none focus:ring-2 focus:ring-[#d8a96b]/50" onClick={() => setShowImage(true)} title="Add image or video URL" type="button">＋</button>
          <button aria-expanded={showExpiry} aria-haspopup="menu" aria-label="Choose temporary message duration" className={`relative flex h-10 w-10 items-center justify-center rounded-xl font-mono text-sm transition focus:outline-none focus:ring-2 focus:ring-[#d8a96b]/50 ${draft.temporaryMinutes ? "bg-[#d8a96b]/15 text-[#d8a96b]" : "text-[#777873] hover:bg-white/[0.05] hover:text-[#d8a96b]"}`} onClick={() => setShowExpiry((open) => !open)} title="Choose when this message disappears" type="button">◷{draft.temporaryMinutes ? <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#d8a96b]" /> : null}</button>
        </div>
        <div className="min-w-0 flex-1 py-0.5">
          <textarea
            aria-label="Message"
            className="block h-10 max-h-36 min-h-10 w-full resize-none overflow-y-auto bg-transparent px-1 py-2.5 text-sm leading-5 text-[#eeeae2] outline-none placeholder:text-[#686964]"
            maxLength={MESSAGE_MAX_LENGTH}
            onInput={(event) => onDraft({ ...draft, body: event.currentTarget.value })}
            onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void submit(); } }}
            placeholder={`Message #${roomId}`}
            rows={1}
            value={draft.body}
          />
        </div>
        <button aria-label="Send message" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#d8a96b] text-base font-semibold text-[#19191b] transition hover:bg-[#e5b97d] disabled:cursor-not-allowed disabled:bg-[#303136] disabled:text-[#666762] focus:outline-none focus:ring-2 focus:ring-[#eee9df]" disabled={!canSend} onClick={() => void submit()} type="button">
          {sending ? "···" : "↑"}
        </button>
      </div>
      <div className="mx-auto mt-1.5 flex max-w-4xl justify-between gap-3 px-1 font-mono text-[8px] text-[#555651]">
        <span className={error || (cleanImage && !imageOkay) ? "text-[#c68c79]" : draft.temporaryMinutes ? "text-[#c99c62]" : ""}>{error || (cleanImage && !imageOkay ? "Use a valid HTTPS image URL" : draft.temporaryMinutes ? `temporary · disappears in ${TEMPORARY_MESSAGE_DURATIONS.find((option) => option.minutes === draft.temporaryMinutes)?.label}` : "enter to send · shift + enter for new line")}</span>
        <span className={draft.body.length > 450 ? "text-[#c68c79]" : ""}>{draft.body.length}/{MESSAGE_MAX_LENGTH}</span>
      </div>
    </div>
  );
}

function ChatRoom({ roomId, identity }: { roomId: RoomId; identity: Identity }) {
  const room = getRoom(roomId)!;
  const auth = useAuth();
  const messagesQuery = usePaginatedQuery<Message>("messages", { roomId }, { initialNumItems: 50 });
  const reactions = useQuery<Reaction[]>("roomReactions", { roomId });
  const toggleReaction = useMutation<[input: { roomId: string; messageId: string; emoji: ReactionEmoji }], boolean>("toggleReaction");
  const purgeExpiredMessages = useMutation<[input: { roomId: string }], number>("purgeExpiredMessages");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [pendingReaction, setPendingReaction] = useState("");
  const [reactionError, setReactionError] = useState("");
  const [newMessages, setNewMessages] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const feedRef = useRef<HTMLDivElement>(null);
  const previousCount = useRef(0);
  const previousHeight = useRef(0);
  const loadingOlder = useRef(false);
  const messages = useMemo(() => [...messagesQuery.page].reverse().filter((message) => !message.expiresAt || Date.parse(message.expiresAt) > now), [messagesQuery.page, now]);
  const draft = drafts[roomId] ?? { body: "", imageUrl: "", temporaryMinutes: 0 };

  useEffect(() => {
    void purgeExpiredMessages({ roomId });
    const timer = window.setInterval(() => {
      setNow(Date.now());
      void purgeExpiredMessages({ roomId });
    }, 30000);
    return () => window.clearInterval(timer);
  }, [roomId]);

  useEffect(() => {
    const feed = feedRef.current;
    if (!feed) return;
    if (loadingOlder.current) {
      feed.scrollTop += feed.scrollHeight - previousHeight.current;
      loadingOlder.current = false;
    } else if (messages.length > previousCount.current) {
      const nearBottom = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 180 || previousCount.current === 0;
      if (nearBottom) feed.scrollTo({ top: feed.scrollHeight, behavior: previousCount.current ? "smooth" : "auto" });
      else setNewMessages(true);
    }
    previousCount.current = messages.length;
  }, [messages.length]);

  useEffect(() => {
    previousCount.current = 0;
    setNewMessages(false);
  }, [roomId]);

  function loadOlder() {
    if (!feedRef.current) return;
    previousHeight.current = feedRef.current.scrollHeight;
    loadingOlder.current = true;
    messagesQuery.loadMore();
  }

  function jumpToLatest() {
    feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight, behavior: "smooth" });
    setNewMessages(false);
  }

  async function react(messageId: string, emoji: ReactionEmoji) {
    const key = `${messageId}:${emoji}`;
    if (pendingReaction) return;
    setPendingReaction(key);
    setReactionError("");
    try { await toggleReaction({ roomId, messageId, emoji }); }
    catch (reason) { setReactionError(reason instanceof Error ? reason.message : "Reaction failed."); }
    finally { setPendingReaction(""); }
  }

  return (
    <section className="flex h-[calc(100vh-124px)] min-h-[520px] flex-col bg-[#161719] md:h-screen">
      <header className="flex items-center justify-between gap-5 border-b border-white/[0.06] bg-[#18191c]/80 px-4 py-3.5 backdrop-blur-lg sm:px-7 sm:py-4">
        <div>
          <h2 className="text-lg font-semibold tracking-[-0.025em] text-[#f0ece4]">#{room.label.toLowerCase()}</h2>
          <p className="mt-0.5 text-[11px] text-[#73746f]">{room.description}</p>
        </div>
        <div className="hidden items-center gap-2 rounded-full border border-white/[0.06] bg-white/[0.025] px-3 py-1.5 font-mono text-[8px] text-[#777873] sm:flex"><span className="h-1.5 w-1.5 rounded-full bg-[#79a878]" /> live · public</div>
      </header>

      <div className="relative min-h-0 flex-1">
        <div className="h-full overflow-y-auto overscroll-contain px-2 py-4 sm:px-6" onScroll={(event) => {
          const el = event.currentTarget;
          if (el.scrollHeight - el.scrollTop - el.clientHeight < 100) setNewMessages(false);
        }} ref={feedRef}>
          {!messagesQuery.isDone ? (
            <div className="mb-4 text-center"><button className="rounded-full border border-white/[0.07] bg-white/[0.02] px-4 py-2 font-mono text-[9px] text-[#858680] hover:bg-white/[0.05] hover:text-[#d8a96b]" onClick={loadOlder} type="button">load older messages</button></div>
          ) : messages.length ? <p className="mb-4 text-center font-mono text-[8px] text-[#494a47]">start of the room</p> : null}

          {!messages.length ? (
            <div className="mx-auto flex min-h-[45vh] max-w-md flex-col items-center justify-center px-6 text-center">
              <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/[0.07] bg-white/[0.025] shadow-2xl shadow-black/20">
                <p className="font-mono text-sm font-medium text-[#d8a96b]">{room.glyph}</p>
              </div>
              <h3 className="text-lg font-semibold tracking-[-0.02em] text-[#dedad2]">It’s quiet in here.</h3>
              <p className="mt-2 max-w-sm text-xs leading-5 text-[#666762]">Start the conversation in #{room.label.toLowerCase()}. No introduction necessary.</p>
            </div>
          ) : (
            <div className="mx-auto max-w-4xl space-y-0.5">
              {messages.map((message) => (
                <MessageCard currentUserId={auth.userId} key={message.id} message={message} onReact={react} pendingReaction={pendingReaction} reactions={reactions.filter((reaction) => reaction.messageId === message.id)} />
              ))}
            </div>
          )}
          {reactionError ? <p className="sticky bottom-2 mx-auto w-fit rounded-xl border border-[#ba7b67]/30 bg-[#261f1e] px-3 py-2 text-xs text-[#d49b88] shadow-xl">{reactionError}</p> : null}
        </div>
        {newMessages ? <button className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-[#d8a96b] px-4 py-2 text-[10px] font-semibold text-[#19191b] shadow-xl shadow-black/30" onClick={jumpToLatest} type="button">New messages ↓</button> : null}
      </div>

      <Composer draft={draft} identity={identity} onDraft={(next) => setDrafts((current) => ({ ...current, [roomId]: next }))} roomId={roomId} />
    </section>
  );
}

function RoomRoute({ identity }: { identity: Identity }) {
  const { roomId = "" } = useParams<{ roomId: string }>();
  if (!isRoomId(roomId)) return <NotFound identity={identity} />;
  return <Shell activeRoom={roomId} identity={identity}><ChatRoom identity={identity} roomId={roomId} /></Shell>;
}

function RedirectHome() {
  const navigate = useNavigate();
  useEffect(() => {
    const timer = window.setTimeout(() => navigate("/room/shitchat", { replace: true }), 0);
    return () => window.clearTimeout(timer);
  }, [navigate]);
  return null;
}

function NotFound({ identity }: { identity: Identity }) {
  return (
    <Shell identity={identity}>
      <section className="flex min-h-[70vh] items-center justify-center px-6 text-center md:min-h-screen">
        <div>
          <p className="font-mono text-xs text-[#d8a96b]">404 / no signal</p>
          <h2 className="mt-4 text-3xl font-semibold tracking-[-0.04em] text-[#eeeae2]">This room doesn’t exist.</h2>
          <p className="mt-2 text-sm text-[#73746f]">Try somewhere with a little more noise.</p>
          <Link className="mt-7 inline-block rounded-xl bg-[#d8a96b] px-5 py-3 text-xs font-semibold text-[#19191b] transition hover:bg-[#e5b97d] focus:outline-none focus:ring-2 focus:ring-white" to="/room/shitchat">Back to shitchat →</Link>
        </div>
      </section>
    </Shell>
  );
}

export function App() {
  const [identity] = useState<Identity>(() => loadIdentity());
  return (
    <Router>
      <Routes>
        <Route path="/" element={<RedirectHome />} />
        <Route path="/room/:roomId" element={<RoomRoute identity={identity} />} />
        <Route path="*" element={<NotFound identity={identity} />} />
      </Routes>
    </Router>
  );
}
