import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowUp,
  Bot,
  Clock3,
  MessageSquare,
  Plus,
  Settings,
  Sparkles,
  Trash2,
  User,
  Zap
} from 'lucide-react';
import Markdown from '../../components/ui/Markdown';
import SourceList from '../../components/ui/SourceList';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { messageVariants, typingDotVariants } from '../../components/ui/motion';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { aiService } from '../../services/aiService';
import { SUGGESTED_QUESTIONS } from '../../utils/constants';
import { formatRelativeTime, getErrorCode, getErrorMessage } from '../../utils/format';

export default function Chat() {
  const { repository, status } = useOutletContext();
  const reduceMotion = useReducedMotion();
  const { aiConfigured } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeConversationId = searchParams.get('conversation') || '';
  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [error, setError] = useState('');
  const [needsAI, setNeedsAI] = useState(false);
  const [meta, setMeta] = useState(null);
  const scrollRef = useRef(null);
  const textareaRef = useRef(null);

  const ready = status?.status === 'ready';

  const loadConversations = useCallback(async () => {
    try {
      const data = await aiService.conversations({ repositoryId: repository._id, limit: 50 });
      setConversations(data.conversations || []);
    } catch (requestError) {
      setConversations([]);
    }
  }, [repository._id]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (!activeConversationId) {
      setMessages([]);
      setMeta(null);
      return;
    }
    let cancelled = false;
    setLoadingConversation(true);
    aiService
      .conversation(activeConversationId)
      .then((data) => {
        if (cancelled) return;
        setMessages(data.messages || []);
        setMeta(null);
      })
      .catch((requestError) => {
        if (cancelled) return;
        setError(getErrorMessage(requestError, 'Could not load this conversation'));
      })
      .finally(() => {
        if (!cancelled) setLoadingConversation(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeConversationId]);

  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages, sending]);

  const startNewChat = () => {
    setSearchParams({}, { replace: true });
    setMessages([]);
    setMeta(null);
    setError('');
    setInput('');
    textareaRef.current?.focus();
  };

  const send = async (question) => {
    const text = (question ?? input).trim();
    if (!text || sending) return;
    if (!ready) {
      setError('Index this repository before asking questions.');
      return;
    }

    setError('');
    setNeedsAI(false);
    setSending(true);
    setInput('');

    const optimistic = {
      _id: `optimistic-${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString()
    };
    setMessages((current) => [...current, optimistic]);

    try {
      const data = await aiService.chat({
        repositoryId: repository._id,
        message: text,
        conversationId: activeConversationId || undefined
      });

      setMessages((current) => [
        ...current.filter((message) => message._id !== optimistic._id),
        data.messages[0],
        data.messages[1]
      ]);
      setMeta({
        model: data.model,
        provider: data.provider,
        latencyMs: data.latencyMs,
        usage: data.usage,
        retrieval: data.retrieval
      });

      if (!activeConversationId && data.conversation?._id) {
        setSearchParams({ conversation: data.conversation._id }, { replace: true });
      }
      loadConversations();
    } catch (requestError) {
      setMessages((current) => current.filter((message) => message._id !== optimistic._id));
      const code = getErrorCode(requestError);
      if (code === 'AI_NOT_CONFIGURED') {
        setNeedsAI(true);
      } else {
        setError(getErrorMessage(requestError, 'The AI request failed'));
      }
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  };

  const removeConversation = async (conversation, event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!window.confirm(`Delete conversation "${conversation.title}"?`)) return;
    try {
      await aiService.deleteConversation(conversation._id);
      setConversations((current) => current.filter((item) => item._id !== conversation._id));
      if (activeConversationId === conversation._id) startNewChat();
      toast.success('Conversation deleted');
    } catch (requestError) {
      toast.error('Could not delete conversation', getErrorMessage(requestError));
    }
  };

  const onKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      send();
    }
  };

  const activeConversation = conversations.find((conversation) => conversation._id === activeConversationId);

  return (
    <div className="chat-page">
      <aside className="chat-sidebar">
        <div className="chat-sidebar-head">
          <h2>Conversations</h2>
          <Button variant="secondary" size="sm" icon={Plus} onClick={startNewChat}>
            New
          </Button>
        </div>
        <div className="chat-conversation-list">
          {conversations.length ? (
            conversations.map((conversation) => (
              <Link
                key={conversation._id}
                to={`?conversation=${conversation._id}`}
                className={`chat-conversation ${activeConversationId === conversation._id ? 'active' : ''}`}
              >
                <span className="chat-conversation-icon">
                  <MessageSquare size={14} />
                </span>
                <span className="chat-conversation-text">
                  <strong>{conversation.title}</strong>
                  <span>
                    {conversation.messageCount || 0} messages ·{' '}
                    {formatRelativeTime(conversation.lastMessageAt || conversation.updatedAt)}
                  </span>
                </span>
                <button
                  type="button"
                  className="icon-btn chat-conversation-delete"
                  onClick={(event) => removeConversation(conversation, event)}
                  aria-label={`Delete ${conversation.title}`}
                >
                  <Trash2 size={13} />
                </button>
              </Link>
            ))
          ) : (
            <p className="chat-sidebar-empty">No conversations yet. Ask a question to start one.</p>
          )}
        </div>
        <div className="chat-sidebar-foot">
          <Sparkles size={14} />
          <span>Answers are grounded in retrieved code only.</span>
        </div>
      </aside>

      <section className="chat-main">
        <header className="chat-head">
          <div>
            <h2>{activeConversation?.title || 'New conversation'}</h2>
            <p>
              {repository.name} · {status?.stats?.fileCount || 0} indexed files
            </p>
          </div>
          {meta?.model ? (
            <div className="chat-meta-badges">
              <Badge tone="accent">{meta.model}</Badge>
              {meta.latencyMs ? (
                <Badge tone="neutral">
                  <Clock3 size={11} /> {(meta.latencyMs / 1000).toFixed(1)}s
                </Badge>
              ) : null}
              {meta.retrieval?.lexicalOnly ? <Badge tone="warning">Lexical retrieval</Badge> : null}
            </div>
          ) : null}
        </header>

        {!aiConfigured || needsAI ? (
          <div className="inline-alert warning chat-config-alert">
            <AlertTriangle size={15} />
            <div>
              <strong>AI is not configured</strong>
              <span>
                Add an OpenAI-compatible API key in Settings to ask questions. CodeMind returns a clear error instead
                of inventing an answer.
              </span>
            </div>
            <Link to="/settings" className="btn btn-secondary btn-sm">
              <Settings size={14} /> Configure
            </Link>
          </div>
        ) : null}

        <div className="chat-scroll" ref={scrollRef}>
          {loadingConversation ? (
            <div className="chat-loading">
              <Skeleton width="70%" height={16} />
              <Skeleton width="88%" height={12} />
              <Skeleton width="54%" height={12} />
            </div>
          ) : messages.length ? (
            <div className="chat-messages">
              {messages.map((message, index) => (
                <motion.article
                  key={message._id}
                  className={`chat-message ${message.role}`}
                  variants={reduceMotion ? undefined : messageVariants}
                  initial={reduceMotion ? false : 'hidden'}
                  animate={reduceMotion ? false : 'show'}
                  custom={Math.min(index, 8) * 0.04}
                >
                  <span className="chat-avatar">
                    {message.role === 'assistant' ? <Bot size={16} /> : <User size={16} />}
                  </span>
                  <div className="chat-bubble">
                    <div className="chat-bubble-head">
                      <strong>{message.role === 'assistant' ? 'CodeMind' : 'You'}</strong>
                      {message.createdAt ? <span>{formatRelativeTime(message.createdAt)}</span> : null}
                    </div>
                    {message.role === 'assistant' ? (
                      <Markdown>{message.content}</Markdown>
                    ) : (
                      <p className="chat-user-text">{message.content}</p>
                    )}
                    {message.sources?.length ? (
                      <SourceList sources={message.sources} repositoryId={repository._id} title="Sources" compact />
                    ) : null}
                    {message.warnings?.length ? (
                      <div className="inline-alert warning compact">
                        <AlertTriangle size={13} />
                        <span>{message.warnings.join(' ')}</span>
                      </div>
                    ) : null}
                    {message.role === 'assistant' && (message.model || message.provider) ? (
                      <div className="chat-message-meta">
                        {message.model ? <span>{message.model}</span> : null}
                        {message.tokenUsage?.total ? <span>{message.tokenUsage.total} tokens</span> : null}
                        {message.latencyMs ? <span>{(message.latencyMs / 1000).toFixed(1)}s</span> : null}
                      </div>
                    ) : null}
                  </div>
                </motion.article>
              ))}

              {sending ? (
                <motion.article
                  className="chat-message assistant"
                  variants={reduceMotion ? undefined : messageVariants}
                  initial={reduceMotion ? false : 'hidden'}
                  animate={reduceMotion ? false : 'show'}
                >
                  <span className="chat-avatar">
                    <Bot size={16} />
                  </span>
                  <div className="chat-bubble">
                    <div className="chat-bubble-head">
                      <strong>CodeMind</strong>
                      <span>retrieving context…</span>
                    </div>
                    <div className="typing">
                      {[0, 1, 2].map((dot) => (
                        <motion.span
                          key={dot}
                          custom={dot}
                          variants={reduceMotion ? undefined : typingDotVariants}
                          initial={reduceMotion ? false : 'hidden'}
                          animate={reduceMotion ? false : 'show'}
                        />
                      ))}
                    </div>
                  </div>
                </motion.article>
              ) : null}
            </div>
          ) : (
            <div className="chat-empty">
              <EmptyState
                icon={Sparkles}
                title="Ask anything about this codebase"
                description="Answers are built from retrieved chunks of the indexed repository, with citations you can open at the exact lines."
              />
              <div className="suggested-questions">
                {SUGGESTED_QUESTIONS.map((question) => (
                  <button
                    key={question}
                    type="button"
                    className="suggested-question"
                    onClick={() => send(question)}
                    disabled={sending}
                  >
                    <Zap size={13} />
                    {question}
                  </button>
                ))}
              </div>
            </div>
          )}

          {error ? (
            <div className="inline-alert danger">
              <AlertTriangle size={15} />
              <span>{error}</span>
            </div>
          ) : null}
        </div>

        <div className="chat-composer">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={onKeyDown}
            rows={1}
            placeholder={ready ? 'Ask about architecture, a feature, a bug…' : 'Index the repository to start asking questions'}
            disabled={!ready || sending}
            aria-label="Message CodeMind AI"
          />
          <button
            type="button"
            className="chat-send"
            onClick={() => send()}
            disabled={!ready || sending || !input.trim()}
            aria-label="Send message"
          >
            <ArrowUp size={18} />
          </button>
        </div>
        <p className="chat-disclaimer">
          CodeMind AI only answers from retrieved repository content. Verify important changes before shipping.
        </p>
      </section>
    </div>
  );
}
