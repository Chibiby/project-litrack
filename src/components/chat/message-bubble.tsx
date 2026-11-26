"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Copy, CornerUpLeft, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ChatMessageView } from "@/lib/actions/chat";
import { segmentMessage } from "@/lib/chat/mentions";
import type { ReactionEmoji } from "@/lib/chat/view";
import { cn } from "@/lib/utils";
import { ReactionBar } from "@/components/chat/reaction-bar";
import { ReactionChips } from "@/components/chat/reaction-chips";

/** Hold this long on a touch screen to open a message's actions. */
const LONG_PRESS_MS = 450;
/** A finger that drifts this far is scrolling, not holding. */
const LONG_PRESS_SLOP_PX = 10;
/** How far around the message and its action bar the pointer may stray. */
const SAFE_AREA_PX = 16;

type Box = { left: number; top: number; right: number; bottom: number };

/**
 * The hover "safe area" (the safe-triangle / grace-area idea used by
 * Floating UI, Radix and Linear menus): the box that covers the bubble and
 * its action bar together, grown by `pad`. While the pointer stays inside it,
 * the bar stays open, so the trip from the message to the emoji row cannot
 * drop it by crossing a gap or clipping a corner.
 */
export function insideSafeArea(x: number, y: number, boxes: readonly Box[], pad = SAFE_AREA_PX): boolean {
  if (boxes.length === 0) return false;
  const left = Math.min(...boxes.map((b) => b.left)) - pad;
  const right = Math.max(...boxes.map((b) => b.right)) + pad;
  const top = Math.min(...boxes.map((b) => b.top)) - pad;
  const bottom = Math.max(...boxes.map((b) => b.bottom)) + pad;
  return x >= left && x <= right && y >= top && y <= bottom;
}

/** Only one message shows its hover actions at a time. */
let closeOpenMessage: (() => void) | null = null;

export function clockLabel(date: Date): string {
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(date);
}

function fullTimeLabel(date: Date): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export type BubblePosition = "single" | "first" | "middle" | "last";

export type MessageBubbleProps = {
  message: ChatMessageView;
  viewerId: string;
  position: BubblePosition;
  /** Shown while an optimistic send is in flight. */
  sending?: boolean;
  /** Rendered as a quote above the text; clicking jumps to the original. */
  onJumpTo?: (messageId: string) => void;
  canEdit: boolean;
  canDelete: boolean;
  onReact: (emoji: ReactionEmoji) => void;
  onReply: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

/**
 * One message: the bubble, its quote, its reactions, and — on hover, focus or
 * long-press — the reaction bar, Reply and More. Messenger shape: own messages
 * right in primary blue, others left on muted; corners tighten inside a group.
 */
export function MessageBubble({
  message,
  viewerId,
  position,
  sending = false,
  onJumpTo,
  canEdit,
  canDelete,
  onReact,
  onReply,
  onEdit,
  onDelete,
}: MessageBubbleProps) {
  const mine = message.authorId === viewerId;
  const [active, setActive] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressStart = useRef<{ x: number; y: number } | null>(null);
  const bubbleAreaRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<((e: PointerEvent) => void) | null>(null);
  const canAct = !message.deleted && !sending;
  const showActions = (active || menuOpen) && canAct && !sheetOpen;

  function stopTracking() {
    if (trackRef.current) document.removeEventListener("pointermove", trackRef.current);
    trackRef.current = null;
  }

  // A stable function another message (or the safe-area check) calls to
  // close this one. It touches only refs and a state setter, so it never
  // goes stale.
  const closeHandle = useRef(() => {
    if (trackRef.current) document.removeEventListener("pointermove", trackRef.current);
    trackRef.current = null;
    setActive(false);
  });

  function activate() {
    stopTracking();
    if (closeOpenMessage && closeOpenMessage !== closeHandle.current) closeOpenMessage();
    closeOpenMessage = closeHandle.current;
    setActive(true);
  }

  /** The pointer left the row: keep the bar while it heads for it. */
  function trackSafeArea() {
    stopTracking();
    const track = (e: PointerEvent) => {
      const boxes = [bubbleAreaRef.current, barRef.current]
        .filter((el): el is HTMLDivElement => el !== null)
        .map((el) => el.getBoundingClientRect());
      if (!insideSafeArea(e.clientX, e.clientY, boxes)) closeHandle.current();
    };
    trackRef.current = track;
    document.addEventListener("pointermove", track);
  }

  useEffect(
    () => () => {
      if (pressTimer.current) clearTimeout(pressTimer.current);
      stopTracking();
      if (closeOpenMessage === closeHandle.current) closeOpenMessage = null;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- unmount only
    []
  );
  const myReactions = new Set(message.reactions.filter((r) => r.userIds.includes(viewerId)).map((r) => r.emoji));
  const segments = message.deleted ? [] : segmentMessage(message.body, message.mentions);
  const createdAt = new Date(message.createdAt);

  const corner = mine
    ? {
        single: "rounded-2xl rounded-br-md",
        first: "rounded-2xl rounded-br-md",
        middle: "rounded-2xl rounded-r-md",
        last: "rounded-2xl rounded-tr-md",
      }[position]
    : {
        single: "rounded-2xl rounded-bl-md",
        first: "rounded-2xl rounded-bl-md",
        middle: "rounded-2xl rounded-l-md",
        last: "rounded-2xl rounded-tl-md",
      }[position];

  function clearPress() {
    if (pressTimer.current) clearTimeout(pressTimer.current);
    pressTimer.current = null;
    pressStart.current = null;
  }

  function copyText() {
    void navigator.clipboard?.writeText(message.body).catch(() => {});
  }

  return (
    <div
      data-message-row
      id={`chat-message-${message.id}`}
      tabIndex={0}
      aria-label={`${message.author.displayName}, ${clockLabel(createdAt)}`}
      className={cn(
        "group/msg relative flex w-full flex-col rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring",
        mine ? "items-end" : "items-start"
      )}
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse") return;
        activate();
      }}
      onPointerLeave={(e) => {
        clearPress();
        if (e.pointerType !== "mouse") return;
        if (showActions) trackSafeArea();
        else setActive(false);
      }}
      onPointerDown={(e) => {
        if (e.pointerType !== "touch" || !canAct) return;
        clearPress();
        pressStart.current = { x: e.clientX, y: e.clientY };
        pressTimer.current = setTimeout(() => {
          pressTimer.current = null;
          navigator.vibrate?.(10);
          setSheetOpen(true);
        }, LONG_PRESS_MS);
      }}
      onPointerMove={(e) => {
        const start = pressStart.current;
        if (!start) return;
        if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > LONG_PRESS_SLOP_PX) clearPress();
      }}
      onPointerUp={clearPress}
      onPointerCancel={clearPress}
      onContextMenu={(e) => {
        // A long-press on a phone opens our actions, not the browser's menu.
        if (pressStart.current || sheetOpen) e.preventDefault();
      }}
      onFocus={() => setActive(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setActive(false);
      }}
    >
      {message.replyTo && !message.deleted && (
        <button
          type="button"
          onClick={() => onJumpTo?.(message.replyTo!.id)}
          className={cn(
            "mb-0.5 max-w-[78%] truncate rounded-xl border-l-2 border-primary/50 bg-muted/60 px-3 py-1 text-left text-xs text-muted-foreground",
            "hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          )}
        >
          <span className="font-medium text-foreground">{message.replyTo.authorName}</span>
          {": "}
          {message.replyTo.deleted ? <em>Message removed</em> : message.replyTo.excerpt}
        </button>
      )}

      <div
        ref={bubbleAreaRef}
        className={cn("relative flex max-w-[78%] items-center gap-1", mine && "flex-row-reverse")}
      >
        <div
          data-bubble
          title={fullTimeLabel(createdAt)}
          className={cn(
            "min-w-0 whitespace-pre-wrap break-words px-3 py-2 text-caption leading-relaxed",
            "[-webkit-touch-callout:none] [@media(hover:none)]:select-none",
            corner,
            message.deleted
              ? "border border-dashed border-border bg-transparent italic text-muted-foreground"
              : mine
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-foreground",
            sending && "opacity-70"
          )}
        >
          {message.deleted ? (
            "Message removed"
          ) : (
            segments.map((segment, index) =>
              segment.kind === "mention" ? (
                <span
                  key={index}
                  className={cn(
                    "rounded px-0.5 font-semibold",
                    mine ? "bg-primary-foreground/20" : "bg-primary/10 text-primary"
                  )}
                >
                  {segment.text}
                </span>
              ) : (
                <span key={index}>{segment.text}</span>
              )
            )
          )}
        </div>

        {showActions && (
          <div
            ref={barRef}
            aria-live="off"
            className={cn(
              // Padding, not margin: the gap stays inside the hover area,
              // so the pointer can travel from the bubble up to the bar.
              "absolute bottom-full z-20 flex items-center gap-1 pb-1.5",
              mine ? "right-0" : "left-0"
            )}
          >
            <ReactionBar mine={myReactions} onPick={onReact} />
            <div className="flex items-center rounded-full border border-border/70 bg-popover p-0.5 shadow-md">
              <button
                type="button"
                aria-label="Reply"
                onClick={onReply}
                className="flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:size-8"
              >
                <CornerUpLeft className="size-4" aria-hidden />
              </button>
              <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen} modal={false}>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label="More"
                    className="flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:size-8"
                  >
                    <MoreHorizontal className="size-4" aria-hidden />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align={mine ? "end" : "start"}>
                  <DropdownMenuItem
                    onSelect={copyText}
                  >
                    Copy
                  </DropdownMenuItem>
                  {canEdit && <DropdownMenuItem onSelect={onEdit}>Edit</DropdownMenuItem>}
                  {canDelete && (
                    <DropdownMenuItem onSelect={onDelete} className="text-destructive focus:text-destructive">
                      Delete
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        )}
      </div>

      {sheetOpen &&
        createPortal(
          <MessageActionSheet
            mine={mine}
            body={message.body}
            myReactions={myReactions}
            canEdit={canEdit}
            canDelete={canDelete}
            onClose={() => setSheetOpen(false)}
            onReact={onReact}
            onReply={onReply}
            onCopy={copyText}
            onEdit={onEdit}
            onDelete={onDelete}
          />,
          document.body
        )}

      {!message.deleted && (
        <ReactionChips reactions={message.reactions} viewerId={viewerId} mine={mine} onToggle={onReact} />
      )}

      {(sending || message.editedAt || position === "last" || position === "single") && (
        <p className="mt-0.5 px-1 text-2xs text-muted-foreground">
          {sending ? (
            "Sending…"
          ) : (
            <>
              {(position === "last" || position === "single") && clockLabel(createdAt)}
              {message.editedAt && !message.deleted && (
                <>
                  {(position === "last" || position === "single") && " · "}
                  <span>edited</span>
                </>
              )}
            </>
          )}
        </p>
      )}
    </div>
  );
}

/**
 * The phone's long-press view, Messenger style: the screen dims, the reaction
 * bar sits above a copy of the message, and its actions are listed below. Tap
 * outside or press Escape to close.
 */
function MessageActionSheet({
  mine,
  body,
  myReactions,
  canEdit,
  canDelete,
  onClose,
  onReact,
  onReply,
  onCopy,
  onEdit,
  onDelete,
}: {
  mine: boolean;
  body: string;
  myReactions: ReadonlySet<string>;
  canEdit: boolean;
  canDelete: boolean;
  onClose: () => void;
  onReact: (emoji: ReactionEmoji) => void;
  onReply: () => void;
  onCopy: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const openedAt = useRef(0);
  useEffect(() => {
    openedAt.current = Date.now();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const actions = [
    { label: "Reply", icon: CornerUpLeft, run: onReply, danger: false },
    { label: "Copy", icon: Copy, run: onCopy, danger: false },
    ...(canEdit ? [{ label: "Edit", icon: Pencil, run: onEdit, danger: false }] : []),
    ...(canDelete ? [{ label: "Delete", icon: Trash2, run: onDelete, danger: true }] : []),
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Message actions"
      ref={(el) => el?.focus()}
      tabIndex={-1}
      onClick={(e) => {
        // The lifting finger can land a click on the backdrop; ignore it.
        if (e.target === e.currentTarget && Date.now() - openedAt.current > 350) onClose();
      }}
      className={cn(
        "fixed inset-0 z-50 flex flex-col justify-center gap-2 bg-black/45 p-4 outline-none backdrop-blur-md",
        "animate-in fade-in-0 duration-fast motion-reduce:animate-none",
        mine ? "items-end" : "items-start"
      )}
    >
      <ReactionBar
        mine={myReactions}
        onPick={(emoji) => {
          onClose();
          onReact(emoji);
        }}
        className="animate-in zoom-in-95 duration-fast motion-reduce:animate-none"
      />
      <div
        aria-hidden
        className={cn(
          "max-h-[40vh] max-w-[85%] overflow-y-auto whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-caption leading-relaxed shadow-lg",
          mine ? "bg-primary text-primary-foreground" : "bg-card text-foreground"
        )}
      >
        {body}
      </div>
      <ul className="min-w-52 overflow-hidden rounded-2xl bg-popover py-1 shadow-lg animate-in zoom-in-95 duration-fast motion-reduce:animate-none">
        {actions.map((a) => (
          <li key={a.label}>
            <button
              type="button"
              onClick={() => {
                onClose();
                a.run();
              }}
              className={cn(
                "flex h-11 w-full items-center justify-between gap-6 px-4 text-sm font-medium hover:bg-muted focus-visible:bg-muted focus-visible:outline-none",
                a.danger ? "text-destructive" : "text-foreground"
              )}
            >
              {a.label}
              <a.icon className="size-4" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
