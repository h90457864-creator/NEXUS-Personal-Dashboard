import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  Send, Sparkles, Plus, Trash2, MessageSquare, Loader2, KeyRound, X,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { aiService } from '@/services/db';
import { useAsync } from '@/hooks/useAsync';
import { supabase } from '@/lib/supabase';
import type { AIMessage, AIConversation } from '@/types';

const PROMPT_STARTERS = [
  'Plan my day based on my tasks and goals',
  'How productive was I this week?',
  'Break down my top goal into next steps',
  'Suggest a study plan for my subjects',
  'Give me a quick daily review',
];

interface ChatMessage extends AIMessage {}

export function AIAssistantPage() {
  const conversationsQuery = useAsync<AIConversation[]>(() => aiService.listConversations(), []);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [deleting, setDeleting] = useState<AIConversation | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const conversations = conversationsQuery.data ?? [];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const openConversation = async (id: string) => {
    setActiveId(id);
    setLoadingMessages(true);
    const { data } = await aiService.listMessages(id);
    setMessages((data as ChatMessage[]) ?? []);
    setLoadingMessages(false);
  };

  const newConversation = () => {
    setActiveId(null);
    setMessages([]);
  };

  const send = async (text?: string) => {
    const message = (text ?? input).trim();
    if (!message || sending) return;
    setInput('');
    setSending(true);

    try {
      // Ensure a conversation exists
      let convId = activeId;
      if (!convId) {
        const { data: conv, error: convErr } = await aiService.createConversation(message.slice(0, 60) || 'New conversation');
        if (convErr || !conv) {
          toast.error(convErr ?? 'Could not start conversation.');
          setSending(false);
          return;
        }
        convId = (conv as AIConversation).id;
        setActiveId(convId);
      }

      const { data: userMsg, error: msgErr } = await aiService.createMessage(convId, 'user', message);
      if (msgErr || !userMsg) {
        toast.error(msgErr ?? 'Could not save your message.');
        setSending(false);
        return;
      }
      setMessages((prev) => [...prev, userMsg as ChatMessage]);

      // Ask the edge function (server-side Gemini key)
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      const functionUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/nexus-ai`;
      const res = await fetch(functionUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          Apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({ message, conversationId: convId }),
      });

      const payload = await res.json().catch(() => null);
      if (!res.ok || !payload?.reply) {
        const errText = payload?.error ?? `The AI service returned an error (${res.status}).`;
        // Show the error inline as a system-style notice, not as a fake reply
        toast.error(errText, { duration: 8000 });
        setSending(false);
        return;
      }

      const { data: aiMsg, error: aiErr } = await aiService.createMessage(convId, 'assistant', payload.reply);
      if (aiErr || !aiMsg) {
        toast.error('The AI replied but the message could not be saved.');
        setMessages((prev) => [...prev, {
          id: `temp-${Date.now()}`, user_id: '', conversation_id: convId,
          role: 'assistant', content: payload.reply,
          created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
        }]);
      } else {
        setMessages((prev) => [...prev, aiMsg as ChatMessage]);
      }
      conversationsQuery.refresh();
    } catch {
      toast.error('Network error. Check your connection and try again.');
    }
    setSending(false);
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    const { error } = await aiService.deleteConversation(deleting.id);
    setDeleteBusy(false);
    if (error) { toast.error(`Could not delete conversation: ${error}`); return; }
    toast.success('Conversation deleted');
    if (activeId === deleting.id) newConversation();
    setDeleting(null);
    conversationsQuery.refresh();
  };

  return (
    <div className="flex h-[calc(100vh-13rem)] gap-4 overflow-hidden">
      {/* Sidebar: conversations */}
      <div className="hidden w-60 shrink-0 flex-col gap-2 md:flex">
        <Button onClick={newConversation} className="gap-2 shrink-0">
          <Plus className="h-4 w-4" /> New conversation
        </Button>
        <div className="flex-1 space-y-1 overflow-y-auto pr-1">
          {conversationsQuery.loading ? (
            [...Array(3)].map((_, i) => <Skeleton key={i} className="h-11 w-full rounded-lg" />)
          ) : conversations.length === 0 ? (
            <p className="px-2 py-6 text-center text-xs text-muted-foreground">Your conversations will appear here.</p>
          ) : (
            conversations.map((c) => (
              <div
                key={c.id}
                className={`group flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors ${
                  activeId === c.id ? 'border-primary/40 bg-primary/10 text-primary' : 'border-transparent text-muted-foreground hover:bg-muted'
                }`}
              >
                <button className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => void openConversation(c.id)}>
                  <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{c.title}</span>
                </button>
                <button className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100" onClick={() => setDeleting(c)} aria-label="Delete conversation">
                  <Trash2 className="h-3.5 w-3.5 text-destructive" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Chat */}
      <Card className="flex min-w-0 flex-1 flex-col border-border/60 bg-card">
        <CardContent className="flex min-h-0 flex-1 flex-col p-4">
          {loadingMessages ? (
            <div className="flex-1 space-y-3 py-4">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-16 w-3/4 rounded-xl" />)}</div>
          ) : messages.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-secondary glow-primary">
                <Sparkles className="h-7 w-7 text-white" />
              </div>
              <div>
                <p className="text-sm font-semibold">Ask NEXUS AI anything</p>
                <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                  It can see your real tasks, goals, study, focus and finance records to give personal answers.
                </p>
              </div>
              <div className="flex max-w-md flex-wrap justify-center gap-2">
                {PROMPT_STARTERS.map((s) => (
                  <button
                    key={s}
                    onClick={() => void send(s)}
                    className="rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
              {messages.map((m) => (
                <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                      m.role === 'user'
                        ? 'rounded-br-sm bg-primary text-primary-foreground'
                        : 'rounded-bl-sm border border-border/60 bg-elevated text-foreground'
                    }`}
                  >
                    {m.content}
                  </div>
                </div>
              ))}
              {sending && (
                <div className="flex justify-start">
                  <div className="flex items-center gap-2 rounded-2xl rounded-bl-sm border border-border/60 bg-elevated px-4 py-3">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    <span className="text-xs text-muted-foreground">Thinking...</span>
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          )}

          <div className="mt-3 flex gap-2 border-t border-border/60 pt-3">
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
              placeholder="Ask about your plans, progress or what to do next..."
              rows={1}
              className="max-h-32 min-h-[44px] flex-1 resize-none"
              disabled={sending}
            />
            <Button size="icon" className="h-11 w-11 shrink-0" onClick={() => void send()} disabled={sending || !input.trim()} aria-label="Send message">
              <Send className="h-4 w-4" />
            </Button>
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <Badge variant="outline" className="gap-1 text-[9px] text-muted-foreground"><KeyRound className="h-2.5 w-2.5" /> Gemini</Badge>
            Responses come from Google Gemini via a secure server function. NEXUS AI can make mistakes.
          </p>
        </CardContent>
      </Card>

      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete conversation?</DialogTitle>
            <DialogDescription>"{deleting?.title}" and all its messages will be permanently removed.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setDeleting(null)} disabled={deleteBusy}>Cancel</Button>
            <Button variant="destructive" onClick={() => void handleDelete()} disabled={deleteBusy}>
              {deleteBusy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Trash2 className="mr-1 h-4 w-4" />} Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
