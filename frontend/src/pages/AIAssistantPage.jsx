import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bot,
  HelpCircle,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  User as UserIcon,
} from "lucide-react";
import { Link } from "react-router-dom";
import AIProposalCard from "../components/AIProposalCard";
import PriorityBadge from "../components/PriorityBadge";
import StatusBadge from "../components/StatusBadge";
import { aiService } from "../services/aiService";
import { extractApiError, formatDateTime } from "../utils/dateUtils";

const STARTER_PROMPTS = [
  "I need to finish my React project today, prepare for tomorrow's interview, and learn Docker this weekend.",
  "Create three tasks for my React project.",
  "Show all my pending tasks.",
  "Which tasks should I complete first?",
  "Mark my interview preparation task as completed.",
  "Break my project into smaller tasks.",
];

function normalizeLoadedMessage(msg) {
  const payload = msg.structured_payload || {};
  return {
    id: msg.id,
    role: msg.role,
    content: msg.content,
    intent: payload.intent || null,
    clarification_question: payload.clarification_question || null,
    requires_confirmation: Boolean(payload.requires_confirmation),
    proposed_tasks: payload.proposed_tasks || [],
    proposed_updates: payload.proposed_updates || [],
    proposed_deletes: payload.proposed_deletes || [],
    matched_tasks: payload.matched_tasks || [],
    confirmedMessage: null,
  };
}

export default function AIAssistantPage() {
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef(null);

  const loadConversations = useCallback(async () => {
    try {
      const list = await aiService.listConversations();
      setConversations(list);
    } catch {
      // Non-blocking sidebar fetch
    }
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const selectConversation = async (conversationId) => {
    setLoadingHistory(true);
    setError("");
    try {
      const detail = await aiService.getConversation(conversationId);
      setActiveConversationId(detail.id);
      setMessages((detail.messages || []).map(normalizeLoadedMessage));
    } catch (err) {
      setError(extractApiError(err, "Failed to load conversation history."));
    } finally {
      setLoadingHistory(false);
    }
  };

  const startNewChat = () => {
    setActiveConversationId(null);
    setMessages([]);
    setError("");
  };

  const handleSend = async (promptText) => {
    const text = (promptText ?? input).trim();
    if (!text || sending) return;

    setInput("");
    setError("");

    const tempUserMsg = {
      id: `temp-user-${Date.now()}`,
      role: "user",
      content: text,
    };
    setMessages((prev) => [...prev, tempUserMsg]);
    setSending(true);

    try {
      const resp = await aiService.sendMessage({
        message: text,
        conversationId: activeConversationId,
      });

      setActiveConversationId(resp.conversation_id);
      setMessages((prev) => [
        ...prev,
        {
          id: resp.message_id,
          role: "assistant",
          content: resp.assistant_message,
          intent: resp.intent,
          clarification_question: resp.clarification_question,
          requires_confirmation: resp.requires_confirmation,
          proposed_tasks: resp.proposed_tasks || [],
          proposed_updates: resp.proposed_updates || [],
          proposed_deletes: resp.proposed_deletes || [],
          matched_tasks: resp.matched_tasks || [],
          confirmedMessage: null,
        },
      ]);
      loadConversations();
    } catch (err) {
      setError(extractApiError(err, "Sorted AI could not process that request."));
    } finally {
      setSending(false);
    }
  };

  const handleConfirmProposal = async (messageId, confirmPayload) => {
    setError("");
    try {
      const result = await aiService.confirmActions({
        conversation_id: activeConversationId,
        ...confirmPayload,
      });
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId ? { ...m, confirmedMessage: result.message } : m
        )
      );
      loadConversations();
    } catch (err) {
      setError(extractApiError(err, "Failed to apply confirmed actions."));
    }
  };

  return (
    <div className="h-[calc(100vh-8.5rem)] flex flex-col lg:flex-row gap-5 pb-2">
      {/* Conversations sidebar */}
      <aside
        className="lg:w-64 shrink-0 bg-white rounded-3xl shadow-sm flex flex-col overflow-hidden max-h-52 lg:max-h-full animate-card-reveal"
        style={{ animationDelay: "60ms" }}
      >
        <div className="p-4 border-b border-zinc-100 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
            History
          </span>
          <button
            type="button"
            onClick={startNewChat}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#18181B] text-xs font-semibold text-white hover:bg-zinc-800"
          >
            <Plus className="h-3.5 w-3.5 text-[#D7F46E]" />
            <span>New</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
          {conversations.length === 0 ? (
            <p className="text-xs text-zinc-400 p-4 text-center">
              No saved chats yet.
            </p>
          ) : (
            conversations.map((conv) => (
              <button
                key={conv.id}
                type="button"
                onClick={() => selectConversation(conv.id)}
                className={`w-full text-left px-3 py-2.5 rounded-2xl text-xs flex items-center gap-2 transition-colors ${
                  activeConversationId === conv.id
                    ? "bg-[#18181B] text-white font-semibold"
                    : "text-zinc-600 hover:bg-zinc-100"
                }`}
              >
                <MessageSquare
                  className={`h-3.5 w-3.5 shrink-0 ${
                    activeConversationId === conv.id
                      ? "text-[#D7F46E]"
                      : "text-zinc-400"
                  }`}
                />
                <span className="truncate">{conv.title}</span>
              </button>
            ))
          )}
        </div>
      </aside>

      {/* Main chat panel */}
      <section
        className="flex-1 bg-white rounded-3xl shadow-sm flex flex-col min-w-0 overflow-hidden animate-card-reveal"
        style={{ animationDelay: "140ms" }}
      >
        <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-2xl bg-[#18181B] text-[#D7F46E] flex items-center justify-center">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-zinc-900">Sorted AI</h1>
              <p className="text-xs text-zinc-500">
                Natural language planning with confirmation-gated actions
              </p>
            </div>
          </div>
          <Link
            to="/tasks"
            className="text-xs font-semibold text-zinc-900 hover:underline"
          >
            Open Workspace →
          </Link>
        </div>

        {/* Messages area */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-[#F8F9FA]">
          {loadingHistory ? (
            <div className="flex items-center justify-center py-16 text-zinc-500 gap-2 text-sm">
              <Loader2 className="h-5 w-5 animate-spin text-zinc-900" />
              <span>Loading conversation...</span>
            </div>
          ) : messages.length === 0 ? (
            <div className="max-w-2xl mx-auto py-8 text-center space-y-6">
              <div>
                <div className="mx-auto h-12 w-12 rounded-2xl bg-[#D7F46E] text-zinc-900 flex items-center justify-center mb-3 shadow-sm">
                  <Bot className="h-6 w-6" />
                </div>
                <h2 className="text-lg font-bold text-zinc-900">
                  What would you like to organize today?
                </h2>
                <p className="mt-1 text-sm text-zinc-500">
                  Tell Sorted in plain English. It extracts priorities and
                  deadlines, reads your real schedule, and always asks before
                  making changes.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => handleSend(prompt)}
                    className="p-3.5 rounded-2xl border border-zinc-200 bg-white hover:border-zinc-900 hover:bg-zinc-50 text-xs text-zinc-700 transition-colors"
                  >
                    &ldquo;{prompt}&rdquo;
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === "user";
              const showMatchedTasks =
                !isUser &&
                msg.matched_tasks?.length > 0 &&
                (msg.intent === "list_tasks" ||
                  msg.intent === "prioritize_tasks");

              return (
                <div
                  key={msg.id}
                  className={`animate-list-item flex gap-3 ${
                    isUser ? "justify-end" : "justify-start"
                  }`}
                >
                  {!isUser && (
                    <div className="h-8 w-8 rounded-2xl bg-[#18181B] text-[#D7F46E] flex items-center justify-center shrink-0 mt-0.5">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}

                  <div
                    className={`max-w-2xl rounded-3xl px-4 py-3 text-sm ${
                      isUser
                        ? "bg-[#18181B] text-white"
                        : "bg-white border border-zinc-200 text-zinc-800 shadow-sm"
                    }`}
                  >
                    <p className="whitespace-pre-wrap leading-relaxed">
                      {msg.content}
                    </p>

                    {!isUser && msg.clarification_question && (
                      <div className="mt-2.5 rounded-2xl bg-[#C6BDF2]/30 border border-[#C6BDF2] p-3 text-xs text-zinc-900 flex items-start gap-2">
                        <HelpCircle className="h-4 w-4 shrink-0 mt-0.5 text-zinc-700" />
                        <span>{msg.clarification_question}</span>
                      </div>
                    )}

                    {showMatchedTasks && (
                      <div className="mt-3 space-y-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                          {msg.intent === "prioritize_tasks"
                            ? "Recommended Priority Order"
                            : `Matching Items (${msg.matched_tasks.length})`}
                        </p>
                        {msg.matched_tasks.map((task, idx) => (
                          <div
                            key={task.id}
                            className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-zinc-900 truncate">
                                {msg.intent === "prioritize_tasks"
                                  ? `${idx + 1}. ${task.title}`
                                  : task.title}
                              </p>
                              <p className="text-zinc-500 mt-0.5">
                                {formatDateTime(task.due_date)}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <PriorityBadge priority={task.priority} />
                              <StatusBadge status={task.status} />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {!isUser && (
                      <AIProposalCard
                        proposal={msg}
                        matchedTasks={msg.matched_tasks || []}
                        confirmedState={msg.confirmedMessage}
                        onConfirm={(payload) =>
                          handleConfirmProposal(msg.id, payload)
                        }
                      />
                    )}
                  </div>

                  {isUser && (
                    <div className="h-8 w-8 rounded-2xl bg-[#C6BDF2] text-zinc-900 flex items-center justify-center shrink-0 mt-0.5">
                      <UserIcon className="h-4 w-4" />
                    </div>
                  )}
                </div>
              );
            })
          )}

          {sending && (
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-2xl bg-[#18181B] text-[#D7F46E] flex items-center justify-center shrink-0">
                <Bot className="h-4 w-4" />
              </div>
              <div className="rounded-3xl bg-white border border-zinc-200 px-4 py-3 text-sm text-zinc-500 flex items-center gap-2 shadow-sm">
                <Loader2 className="h-4 w-4 animate-spin text-zinc-900" />
                <span>Thinking...</span>
              </div>
            </div>
          )}

          <div ref={endRef} />
        </div>

        {error && (
          <div className="mx-5 mb-2 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-4 border-t border-zinc-100 bg-white flex items-center gap-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending}
            placeholder="Tell Sorted what to plan, prioritize, or update..."
            className="flex-1 rounded-full border border-zinc-200 bg-zinc-50 px-5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 disabled:bg-zinc-100"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center gap-2 rounded-full bg-[#18181B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            <Send className="h-4 w-4 text-[#D7F46E]" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </section>
    </div>
  );
}
