import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Button } from '@bytes/src/components/Button';
import { IconButton } from '@bytes/src/components/IconButton';
import { TooltipProvider } from '@bytes/src/components/Tooltip';
import {
  ArrowUpIcon, StopSolidIcon, EditBigIcon, CheckIcon, CopyIcon, ArrowRotateClockwiseIcon,
  Brain1Icon, CodeBracketsIcon, WindowAppIcon, TriangleExclamationIcon,
} from '@bytes/gen/icons';
import { cn } from '@bytes/src/lib/utils';
import { IN_ARTIFACT, getSample, streamChat } from './api.js';
import { createLiveMessage } from './live-message.js';
import { DEFAULT_EFFORT, DEFAULT_MODEL, findModel } from './models.js';
import { ModelPicker, OFFERED_EFFORTS, useRemembered } from './ModelPicker.jsx';
import { Reveal } from './Reveal.jsx';
import { Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceDescription, TraceIcon, TraceLine, TraceTitle } from './Trace.jsx';

const FOOTNOTE = IN_ARTIFACT
  ? "Uses your own Claude account. Answers are live UI built from LiveKit's Bytes components, running in a locked-down worker."
  : "Answers are live UI built from LiveKit's Bytes components, running in a locked-down worker.";
const SUGGESTIONS = [
  'Compare plans for a team running 20 voice agents',
  'Show a latency dashboard for my support agent',
  'Help me pick STT, LLM and TTS providers for a phone agent',
];
let nextId = 1;

export function ChatApp() {
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState('');
  const [model, setModel] = useRemembered('genui-chat-model', DEFAULT_MODEL, findModel);
  const [effort, setEffort] = useRemembered('genui-chat-effort', DEFAULT_EFFORT, (id) => OFFERED_EFFORTS.some((e) => e.id === id));
  const [lives, setLives] = useState({}); // reply id → its live message (its step summary and compiler notes read it)
  // In a claude.ai artifact, replies come from the viewer's own Claude account; null = not available here.
  const [canAsk, setCanAsk] = useState(!IN_ARTIFACT);
  useEffect(() => { if (IN_ARTIFACT) getSample().then((s) => setCanAsk(!!s)); }, []);
  const settingsRef = useRef({ model, effort });
  settingsRef.current = { model, effort };
  const messagesRef = useRef(messages);
  const livesRef = useRef(lives);
  livesRef.current = lives;
  const abortRef = useRef(null);
  const scrollRef = useRef(null);
  const stickRef = useRef(true);
  messagesRef.current = messages;

  const patch = (id, change) => setMessages((list) => list.map((m) => (m.id === id ? { ...m, ...change(m) } : m)));

  // `before` lets Retry resend from an earlier point in the conversation.
  const send = useCallback(async (text, before = messagesRef.current) => {
    text = text.trim();
    if (!text || abortRef.current) return;
    const user = { id: nextId++, role: 'user', text };
    const reply = { id: nextId++, role: 'assistant', text: '', thinking: '', status: 'streaming', startedAt: Date.now() };
    // Compiler notes on an answer ride along at the start of the next user message,
    // so the model learns what was stripped and fixes it (the person never sees them).
    let notes = null;
    const history = [];
    for (const m of [...before, user]) {
      if (!m.text || m.status === 'error') continue;
      if (m.role === 'assistant') { history.push({ role: 'assistant', content: m.text }); notes = notesFor(livesRef.current[m.id]); continue; }
      history.push({ role: 'user', content: notes ? `<compiler_notes>\n${notes}\n</compiler_notes>\n\n${m.text}` : m.text });
      notes = null;
    }
    setMessages([...before, user, reply]);
    setDraft('');
    stickRef.current = true;
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    try {
      await streamChat(history, {
        ...settingsRef.current,
        signal: controller.signal,
        onEvent(e) {
          if (e.type === 'thinking') patch(reply.id, (m) => ({ thinking: m.thinking + e.text, thinkingAt: m.thinkingAt ?? Date.now() }));
          else if (e.type === 'text') patch(reply.id, (m) => ({ text: m.text + e.text, textAt: m.textAt ?? Date.now() }));
          else if (e.type === 'error') patch(reply.id, () => ({ status: 'error', error: e.message }));
        },
      });
      patch(reply.id, (m) => ({ status: m.status === 'error' ? 'error' : 'done', doneAt: Date.now() }));
    } catch (err) {
      const stopped = err?.name === 'AbortError';
      patch(reply.id, (m) => ({ status: stopped && m.text ? 'done' : 'error', error: stopped ? 'Stopped.' : err.message, doneAt: Date.now() }));
    } finally {
      abortRef.current = null;
      setBusy(false);
    }
  }, []);

  const stop = () => abortRef.current?.abort();
  const reset = () => { stop(); setMessages([]); setDraft(''); };
  const retry = (replyId) => {
    const list = messagesRef.current;
    const at = list.findIndex((m) => m.id === replyId);
    if (at > 0 && list[at - 1].role === 'user') send(list[at - 1].text, list.slice(0, at - 1));
  };
  const fix = () => send('Fix the problems the compiler found in your last answer.');
  const onLive = useCallback((id, live) => setLives((all) => {
    const next = { ...all };
    if (live) next[id] = live; else delete next[id];
    return next;
  }), []);

  // keep the newest content in view while the user hasn't scrolled up
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && stickRef.current) el.scrollTop = el.scrollHeight;
  });
  const onScroll = () => {
    const el = scrollRef.current;
    stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const empty = messages.length === 0;
  const composer = (
    <Composer value={draft} onChange={setDraft} onSend={() => send(draft)} onStop={stop} busy={busy} disabled={!canAsk}
      picker={<ModelPicker model={model} effort={effort} onModel={setModel} onEffort={setEffort} />} />
  );

  return (
    <TooltipProvider>
      <div className="bg-bg1 text-fg1 flex h-dvh">
        <div className="flex min-w-0 flex-1 flex-col">
          {/* New chat on the right */}
          <header className="grid h-12 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 px-2">
            <div />
            <div />
            <div className="flex justify-end">
              {!empty && (
                <Reveal><Button variant="ghost" size="sm" leftIcon={<EditBigIcon className="size-4" />} onClick={reset}>New chat</Button></Reveal>
              )}
            </div>
          </header>

          <main ref={scrollRef} onScroll={onScroll} className="flex-1 overflow-y-auto">
            {empty ? (
              <EmptyState composer={composer} onPick={canAsk ? send : undefined} note={IN_ARTIFACT && !canAsk ? 'Claude isn\'t available in this view. Open the page on claude.ai, signed in, to chat.' : null} />
            ) : (
              <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-6 pt-6 pb-10">
                {messages.map((m) =>
                  m.role === 'user'
                    ? <UserMessage key={m.id} text={m.text} />
                    : <AssistantMessage key={m.id} message={m} onUserTurn={send} onLive={onLive} live={lives[m.id]}
                        onRetry={busy ? undefined : () => retry(m.id)}
                        onFix={busy || m.id !== messages[messages.length - 1].id ? undefined : fix} />,
                )}
              </div>
            )}
          </main>

          {!empty && (
            <footer className="mx-auto flex w-full max-w-3xl flex-col gap-2 px-6 pb-3">
              <Reveal>{composer}</Reveal>
              <Reveal text delay={120}><p className="text-fg4 text-center text-xs">{FOOTNOTE}</p></Reveal>
            </footer>
          )}
        </div>
      </div>
    </TooltipProvider>
  );
}

// Shape of AI: an initial call to action with suggestions to start from.
function EmptyState({ composer, onPick, note }) {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col justify-center gap-7 px-6 pb-[12vh]">
      <Reveal text replay delay={120}>
        <h1 className="text-fg0 text-center text-3xl font-normal tracking-tight">What should we build?</h1>
      </Reveal>
      <Reveal replay delay={260}>{composer}</Reveal>
      {note && <p className="text-fg3 text-center text-sm">{note}</p>}
      <ul className={cn('flex flex-col', !onPick && 'pointer-events-none opacity-50')}>
        {SUGGESTIONS.map((s, i) => (
          <li key={s} className="border-separator1 border-b last:border-b-0">
            <Reveal text replay delay={400 + i * 120}>
              <button type="button" onClick={() => onPick?.(s)}
                className="text-fg3 hover:text-fg0 hover:bg-bg2 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors">
                <WindowAppIcon className="text-fg4 size-4 shrink-0" aria-hidden="true" />{s}
              </button>
            </Reveal>
          </li>
        ))}
      </ul>
    </div>
  );
}

function UserMessage({ text }) {
  return (
    <Reveal className="flex justify-end">
      <div className="bg-fg1/5 text-fg0 max-w-[85%] rounded-xl px-4 py-3 text-[15px] leading-5 whitespace-pre-wrap">{text}</div>
    </Reveal>
  );
}

function AssistantMessage({ message, onUserTurn, onLive, live, onRetry, onFix }) {
  const stageRef = useRef(null);
  const turnRef = useRef(onUserTurn);
  turnRef.current = onUserTurn;
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const l = createLiveMessage(stageRef.current, { onUserTurn: (t) => turnRef.current(t) });
    onLive(message.id, l);
    return () => { onLive(message.id, null); l.dispose(); };
  }, [message.id, onLive]);
  useEffect(() => {
    if (!live) return;
    live.update(message.text);
    if (message.status !== 'streaming') live.flush();
  }, [live, message.text, message.status]);

  const done = message.status !== 'streaming';
  const copy = () => navigator.clipboard?.writeText(message.text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }, () => {});
  return (
    <div className="group/answer -mx-3 flex flex-col gap-3 rounded-xl px-3 py-2">
      <Reveal text><TurnTrace message={message} live={live} onFix={onFix} /></Reveal>
      <div ref={stageRef} className={cn('min-w-0', !message.text && 'hidden')} />
      {message.status === 'error' && (
        <div className="bg-bgSerious1 border-separatorSerious1 text-fgSerious1 rounded-lg border px-3 py-2 text-sm">{message.error}</div>
      )}
      {done && message.text && (
        <Reveal>
          <div className="-ml-1.5 flex items-center gap-0.5 opacity-70 transition-opacity group-hover/answer:opacity-100">
            <IconButton label={copied ? 'Copied' : 'Copy the DIL source'} variant="ghost" size="sm" onClick={copy}>{copied ? <CheckIcon /> : <CopyIcon />}</IconButton>
            {onRetry && <IconButton label="Retry" variant="ghost" size="sm" onClick={onRetry}><ArrowRotateClockwiseIcon /></IconButton>}
          </div>
        </Reveal>
      )}
    </div>
  );
}

/*
 * What the answer is doing, as one line (Claude-app style, drawn with Trace):
 *   waiting → thinking (latest thought) → building the UI → a summary you can open.
 */
function TurnTrace({ message, live, onFix }) {
  const running = message.status === 'streaming';
  const now = useNow(running);
  const { frames } = useLive(live);
  // always describe the whole answer, even while an earlier moment is being replayed
  let frame = null;
  for (let i = frames.length - 1; i >= 0 && !frame; i--) if (frames[i].compiled) frame = frames[i];
  const nodes = frame?.nodes ?? 0;
  const notes = frame?.compiled ? frame.compiled.diagnostics.length : 0;
  const end = message.doneAt ?? now;
  const thoughtMs = (message.textAt ?? (running ? now : end)) - (message.thinkingAt ?? message.startedAt);
  const buildMs = message.textAt ? end - message.textAt : 0;
  const [open, setOpen] = useState(false);

  if (running) {
    const building = !!message.text;
    const title = building ? 'Building the UI' : (latestThought(message.thinking) ?? 'Thinking');
    const since = building ? message.textAt : message.startedAt;
    return (
      <Trace>
        <TraceLine status="running">
          <TraceTitle>{title}</TraceTitle>
          <TraceDescription>{building && nodes ? `${nodes} components · ` : ''}{Math.max(0, Math.round((now - since) / 1000))}s</TraceDescription>
        </TraceLine>
      </Trace>
    );
  }

  const failed = message.status === 'error' && !message.text;
  const summary = failed
    ? 'Stopped before any UI was built'
    : [message.thinking || thoughtMs > 1500 ? `Thought for ${fmtSecs(thoughtMs)}` : null, `built ${nodes} components`].filter(Boolean).join(', ');
  return (
    <Trace>
      <TraceCollapsible open={open} onOpenChange={setOpen}>
        <TraceCollapsibleTrigger>
          <TraceLine status={failed ? 'error' : undefined}>
            <TraceTitle>{summary[0].toUpperCase() + summary.slice(1)}</TraceTitle>
            {notes > 0 && <TraceDescription className="text-fgSerious1">· {notes} compiler {notes === 1 ? 'note' : 'notes'}</TraceDescription>}
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent>
          <div className="border-separator1 mt-1.5 flex flex-col rounded-lg border [&>*+*]:border-separator1 [&>*+*]:border-t">
            <Step icon={<Brain1Icon />} title={`Thought for ${fmtSecs(thoughtMs)}`} detail={message.thinking
              ? <p className="text-fg3 text-sm leading-6 whitespace-pre-wrap">{stripMarks(message.thinking)}</p>
              : <p className="text-fg4 text-sm">No thinking summary for this answer.</p>} />
            {message.text && <Step icon={<CodeBracketsIcon />} title={`Wrote ${message.text.length.toLocaleString()} characters of DIL`} description={fmtSecs(buildMs)}
              detail={<pre className="text-fg2 max-h-72 overflow-auto font-mono text-xs leading-5 whitespace-pre-wrap">{message.text}</pre>} />}
            {message.text && <Step icon={<WindowAppIcon />} title={`Built ${nodes} components in the worker`} />}
            {notes > 0 && <Step icon={<TriangleExclamationIcon />} status="error" title={`${notes} compiler ${notes === 1 ? 'note' : 'notes'}`}
              detail={(
                <div className="flex flex-col items-start gap-2">
                  <ul className="flex flex-col gap-1 text-xs">{frame.compiled.diagnostics.map((d, i) => <li key={i}><code className="text-fgSerious1">{d.code}</code> <span className="text-fg3">{d.note}</span></li>)}</ul>
                  {onFix && <Button size="sm" onClick={onFix}>Ask Claude to fix these</Button>}
                </div>
              )} />}
          </div>
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  );
}

function Step({ icon, title, description, detail, status }) {
  const line = (
    <TraceLine status={status}>
      <TraceIcon>{icon}</TraceIcon>
      <TraceTitle>{title}</TraceTitle>
      {description && <TraceDescription>{description}</TraceDescription>}
    </TraceLine>
  );
  if (!detail) return <div className="px-3 py-1.5">{line}</div>;
  return (
    <TraceCollapsible className="px-3 py-1.5">
      <TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="pt-1.5 pb-1 pl-6">{detail}</TraceCollapsibleContent>
    </TraceCollapsible>
  );
}

// Re-render whenever the answer's live message records something (its frames feed the step summary).
const noSubscribe = () => () => {};
function useLive(live) {
  useSyncExternalStore(live ? live.subscribe : noSubscribe, () => (live ? live.version : -1));
  return { frames: live?.frames ?? [] };
}

// What the compiler stripped from an answer, as plain lines for the model (null when clean).
function notesFor(live) {
  const frames = live?.frames ?? [];
  for (let i = frames.length - 1; i >= 0; i--) {
    const c = frames[i].compiled;
    if (c) return c.diagnostics.length ? c.diagnostics.map((d) => `- ${d.code}: ${d.note}`).join('\n') : null;
  }
  return null;
}

// The latest heading or sentence of the thinking summary, for the one-line status.
function latestThought(thinking) {
  if (!thinking) return null;
  const heads = [...thinking.matchAll(/\*\*(.+?)\*\*/g)];
  if (heads.length) return heads[heads.length - 1][1];
  const lines = thinking.trim().split('\n').filter(Boolean);
  const last = lines[lines.length - 1] ?? '';
  return last.length > 90 ? last.slice(0, 88) + '…' : last;
}
const stripMarks = (s) => s.replace(/\*\*(.+?)\*\*/g, '$1');
const fmtSecs = (ms) => (ms < 10000 ? `${Math.max(0, ms / 1000).toFixed(1)}s` : `${Math.round(ms / 1000)}s`);

function useNow(active) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [active]);
  return active ? now : Date.now();
}

// One card, like the Claude app's: text on top, controls inside along the bottom.
function Composer({ value, onChange, onSend, onStop, busy, picker, disabled }) {
  const ref = useRef(null);
  useLayoutEffect(() => { // grow with the text, up to a limit
    const el = ref.current;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 240) + 'px';
  }, [value]);
  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (!busy) onSend(); }
  };
  return (
    <div
      onClick={(e) => { if (e.target === e.currentTarget) ref.current.focus(); }}
      className="bg-bg2 flex w-full cursor-text flex-col rounded-[20px] shadow-[inset_0_0_0_1px_var(--color-separator1),0_4px_20px_rgb(0_0_0/0.08)] transition-shadow focus-within:shadow-[inset_0_0_0_1px_var(--color-separator2),0_4px_24px_rgb(0_0_0/0.12)]"
    >
      <textarea
        ref={ref}
        id="chat-input"
        rows={1}
        className="text-fg0 placeholder:text-fg4 max-h-[240px] min-h-12 w-full resize-none bg-transparent px-4 pt-3.5 pb-1 text-[15px] leading-6 outline-none"
        placeholder="Ask for a UI…"
        disabled={disabled}
        aria-label="Message"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
      />
      <div className="flex items-center gap-1 px-2.5 pb-2.5">
        <span className="flex-1" />
        {picker}
        {busy
          ? <IconButton label="Stop" variant="secondary" size="sm" className="rounded-full" onClick={onStop}><StopSolidIcon /></IconButton>
          : <IconButton label="Send" variant={value.trim() ? 'primary' : 'secondary'} size="sm" className="rounded-full" onClick={onSend} disabled={disabled || !value.trim()}><ArrowUpIcon /></IconButton>}
      </div>
    </div>
  );
}
