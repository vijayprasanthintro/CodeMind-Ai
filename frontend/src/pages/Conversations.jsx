import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MessageSquare, Search, Trash2 } from 'lucide-react';
import AnimatedBackdrop from '../components/AnimatedBackdrop';
import ParticleWave from '../components/ParticleWave';
import PageHeader from '../components/ui/PageHeader';
import EmptyState from '../components/ui/EmptyState';
import Badge from '../components/ui/Badge';
import Input from '../components/ui/Input';
import { SkeletonCard } from '../components/ui/Skeleton';
import { CountUp, GlowOrb, GradientMesh, Reveal, Stagger } from '../motion/MotionSystem';
import { aiService } from '../services/aiService';
import { useDebounce } from '../hooks/useDebounce';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useToast } from '../context/ToastContext';
import { formatDateTime, formatRelativeTime, getErrorMessage } from '../utils/format';
import '../styles/aurora-auth.css';

export default function Conversations() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);

  useDocumentTitle('AI Conversations');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await aiService.conversations({ limit: 100 });
      setData(result);
    } catch (error) {
      toast.error('Could not load conversations', getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const conversations = useMemo(() => {
    const list = data?.conversations || [];
    const needle = debouncedSearch.trim().toLowerCase();
    if (!needle) return list;
    return list.filter(
      (conversation) =>
        conversation.title.toLowerCase().includes(needle) ||
        (conversation.repository?.name || '').toLowerCase().includes(needle)
    );
  }, [data, debouncedSearch]);

  const remove = async (conversation) => {
    if (!window.confirm(`Delete "${conversation.title}"?`)) return;
    try {
      await aiService.deleteConversation(conversation._id);
      setData((current) => ({
        ...current,
        conversations: current.conversations.filter((item) => item._id !== conversation._id)
      }));
      toast.success('Conversation deleted');
    } catch (error) {
      toast.error('Could not delete conversation', getErrorMessage(error));
    }
  };

  return (
    <div className="page conversations-page">
      <div className="dash-hero aurora-hero aurora-page-hero animated-surface" style={{ marginBottom: 18 }}>
        <AnimatedBackdrop variant="hero" particle />
        <ParticleWave className="dash-particle-wave" />
        <GradientMesh />
        <GlowOrb className="aurora-page-orb" size={120} />
        <Reveal className="dash-hero-text">
          <span className="eyebrow aurora-kicker">AI workspace</span>
          <h1 className="aurora-gradient-text">Conversations</h1>
          <p>Every grounded conversation across your repositories, with the model that produced each answer.</p>
        </Reveal>
      </div>

      <Reveal className="toolbar aurora-toolbar aurora-repos-toolbar">
        <div className="toolbar-search">
          <Input
            icon={Search}
            placeholder="Search conversations…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search conversations"
          />
        </div>
        <div className="toolbar-meta">
          <strong><CountUp value={String(conversations.length)} /></strong>
          <span>conversations</span>
        </div>
      </Reveal>

      {loading ? (
        <div className="conversation-grid aurora-conversation-grid">
          <SkeletonCard lines={3} />
          <SkeletonCard lines={3} />
        </div>
      ) : conversations.length ? (
        <Stagger className="conversation-grid aurora-conversation-grid" gap={0.07}>
          {conversations.map((conversation) => (
            <article key={conversation._id} className="conversation-card aurora-conversation-card">
              <div className="conversation-card-head">
                <span className="conversation-icon aurora-conversation-icon">
                  <MessageSquare size={16} />
                </span>
                <div>
                  <Link
                    to={`/repositories/${conversation.repository?._id}/chat?conversation=${conversation._id}`}
                    className="conversation-title"
                  >
                    {conversation.title}
                  </Link>
                  <span className="conversation-repo">
                    {conversation.repository?.name || 'Repository removed'}
                  </span>
                </div>
                <button
                  type="button"
                  className="icon-btn danger"
                  onClick={() => remove(conversation)}
                  aria-label={`Delete ${conversation.title}`}
                >
                  <Trash2 size={15} />
                </button>
              </div>

              {conversation.lastMessagePreview ? (
                <p className="conversation-preview aurora-conversation-preview">{conversation.lastMessagePreview}</p>
              ) : null}

              <div className="conversation-card-foot aurora-conversation-foot">
                <div className="conversation-badges">
                  <Badge tone="neutral">{conversation.messageCount || 0} messages</Badge>
                  {conversation.repository?.status ? (
                    <Badge tone={conversation.repository.status === 'ready' ? 'success' : 'warning'}>
                      {conversation.repository.status}
                    </Badge>
                  ) : null}
                </div>
                <span title={formatDateTime(conversation.lastMessageAt || conversation.updatedAt)}>
                  {formatRelativeTime(conversation.lastMessageAt || conversation.updatedAt)}
                </span>
              </div>

              <Link
                to={`/repositories/${conversation.repository?._id}/chat?conversation=${conversation._id}`}
                className="link-arrow"
              >
                Continue conversation <ArrowRight size={14} />
              </Link>
            </article>
          ))}
        </Stagger>
      ) : (
        <EmptyState
          className="aurora-empty-state"
          icon={hasSearchIcon(debouncedSearch)}
          title={debouncedSearch ? 'No conversations match' : 'No conversations yet'}
          description={
            debouncedSearch
              ? 'Try a different search term.'
              : 'Open a repository and ask a question to start your first grounded conversation.'
          }
          action={
            <Link to="/repositories" className="btn btn-primary btn-sm">
              Choose a repository
            </Link>
          }
        />
      )}
    </div>
  );
}

function hasSearchIcon(needle) {
  return needle ? Search : MessageSquare;
}
