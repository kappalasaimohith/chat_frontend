import { useState, useEffect, useRef, useMemo } from 'react';
import { useSupabase } from '../contexts/SupabaseContext';
import { useWebSocket } from '../contexts/WebSocketContext';
import ChatList from '../components/ChatList';
import ChatMessages from '../components/ChatMessages';
import NewChatModal from '../components/NewChatModal';
import GroupMemberManager from '../components/GroupMemberManager';
import ConfirmModal from '../components/ConfirmModal';
import Avatar from '../components/Avatar';
import { getChatDisplayName } from '../utils/chatHelpers';
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  LogOutIcon,
  MessageSquareIcon,
  PlusIcon,
  SearchIcon,
  SpinnerIcon,
  TrashIcon,
  UsersIcon,
  XIcon,
} from '../components/Icons';

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

function Chat() {
  const { user, session, signOut } = useSupabase();
  const { joinChat, leaveChat, currentChatId, connected, connecting, connectionError } = useWebSocket();
  const [chats, setChats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [showGroupMemberManager, setShowGroupMemberManager] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletingChat, setDeletingChat] = useState(false);
  const [error, setError] = useState(null);
  const [currentChat, setCurrentChat] = useState(null);
  const [chatFilter, setChatFilter] = useState('all'); // 'all' | 'dm' | 'group'
  const [chatSearch, setChatSearch] = useState('');

  // State for group members
  const [groupMembers, setGroupMembers] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(false);

  // State for messages and polling interval
  const [messages, setMessages] = useState([]);
  const pollingRef = useRef(null);

  // Auto-dismiss error toast after 6 seconds
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), 6000);
    return () => clearTimeout(t);
  }, [error]);

  // Fetch user's chats
  useEffect(() => {
    async function fetchChats() {
      if (!user || !session?.access_token) {
        setError('You must be logged in to view chats');
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(`${API_BASE_URL}/api/chats`, {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });
        if (!response.ok) throw new Error('Failed to fetch chats');

        const data = await response.json();
        setChats(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error('Error fetching chats:', err);
        setError('Failed to load chats. Please try again.');
      } finally {
        setLoading(false);
      }
    }

    fetchChats();
  }, [user, session]);

  // Update current chat info when currentChatId changes
  useEffect(() => {
    if (currentChatId) {
      const chat = chats.find((c) => c.id === currentChatId);
      const cacheKey = `chat_history_${currentChatId}`;
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          setMessages(Array.isArray(parsed) ? parsed : []);
        } catch {
          setMessages([]);
        }
      } else {
        setMessages([]);
      }

      if (chat && !chat.is_group && !chat.other_user_email && session?.access_token) {
        fetch(`${API_BASE_URL}/api/chats/${chat.id}/users`, {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        })
          .then((res) => res.json())
          .then((members) => {
            if (Array.isArray(members)) {
              const emails = members.map((m) => m.email).filter(Boolean);
              const otherEmail = emails.find((e) => e !== user?.email) || 'Unknown User';
              setCurrentChat({
                ...chat,
                user_emails: emails,
                other_user_email: otherEmail,
                display_name: otherEmail,
              });
            } else {
              setCurrentChat(chat);
            }
          })
          .catch(() => setCurrentChat(chat));
      } else {
        setCurrentChat(chat || null);
      }

      if (chat && chat.is_group && session?.access_token) {
        setLoadingMembers(true);
        fetch(`${API_BASE_URL}/api/chats/${currentChatId}/users`, {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        })
          .then((response) => response.json())
          .then((members) => {
            setGroupMembers(Array.isArray(members) ? members : []);
          })
          .catch((err) => {
            console.error('Error fetching group members:', err);
            setGroupMembers([]);
          })
          .finally(() => {
            setLoadingMembers(false);
          });
      } else {
        setGroupMembers([]);
      }
    } else {
      setCurrentChat(null);
      setGroupMembers([]);
      setMessages([]);
    }
  }, [currentChatId, chats, session, user]);

  // Poll messages every 20 seconds as a fallback alongside live WebSocket updates
  useEffect(() => {
    if (!currentChatId || !session?.access_token) {
      setMessages([]);
      if (pollingRef.current) clearInterval(pollingRef.current);
      return;
    }

    let active = true;
    async function fetchMessages() {
      try {
        const resp = await fetch(`${API_BASE_URL}/api/chats/${currentChatId}/messages`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (resp.ok && active) {
          const msgs = await resp.json();
          setMessages((prevMsgs) => {
            const all = [...(Array.isArray(prevMsgs) ? prevMsgs : []), ...(Array.isArray(msgs) ? msgs : [])];
            const deduped = Object.values(
              all.reduce((acc, m) => {
                acc[m.id] = m;
                return acc;
              }, {})
            ).sort((a, b) => new Date(a.inserted_at) - new Date(b.inserted_at));
            try {
              localStorage.setItem(`chat_history_${currentChatId}`, JSON.stringify(deduped));
            } catch {
              // Ignore storage quota errors
            }
            return deduped;
          });
        }
      } catch {
        // Silent retry on next interval
      }
    }

    fetchMessages();
    pollingRef.current = setInterval(fetchMessages, 20000);
    return () => {
      active = false;
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [currentChatId, session]);

  const counts = useMemo(() => {
    const dm = chats.filter((c) => !c.is_group).length;
    const group = chats.filter((c) => c.is_group).length;
    return { all: chats.length, dm, group };
  }, [chats]);

  const filteredChats = useMemo(() => {
    const q = chatSearch.trim().toLowerCase();
    return chats.filter((chat) => {
      if (chatFilter === 'dm' && chat.is_group) return false;
      if (chatFilter === 'group' && !chat.is_group) return false;
      if (!q) return true;
      const label = getChatDisplayName(chat, user?.email).toLowerCase();
      return label.includes(q);
    });
  }, [chats, chatFilter, chatSearch, user?.email]);

  const activeChatTitle = useMemo(
    () => getChatDisplayName(currentChat, user?.email),
    [currentChat, user?.email]
  );

  const handleSelectChat = (chatId) => {
    joinChat(chatId);
  };

  const handleCreateChat = async (newChat) => {
    if (!user || !session?.access_token) {
      setError('You must be logged in to create chats');
      return;
    }

    try {
      setError(null);
      const body = newChat.is_group
        ? { name: newChat.name, member_ids: newChat.member_ids, is_group: true }
        : { other_user_id: newChat.other_user_id };

      const response = await fetch(`${API_BASE_URL}/api/chats`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to create chat: ${response.status} ${errorText}`);
      }

      const { chat_id } = await response.json();

      const chatsResponse = await fetch(`${API_BASE_URL}/api/chats`, {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });
      if (!chatsResponse.ok) throw new Error('Failed to fetch chats');

      const chatsData = await chatsResponse.json();
      setChats(Array.isArray(chatsData) ? chatsData : []);

      joinChat(chat_id);
      setShowNewChatModal(false);
    } catch (err) {
      console.error('Error creating chat:', err);
      setError(err.message);
      throw err;
    }
  };

  const handleDeleteChat = async () => {
    if (!currentChatId || !session?.access_token) return;
    setDeletingChat(true);
    try {
      const resp = await fetch(`${API_BASE_URL}/api/chats/${currentChatId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (!resp.ok) {
        const txt = await resp.text();
        throw new Error(txt || 'Failed to delete chat');
      }
      try {
        localStorage.removeItem(`chat_history_${currentChatId}`);
      } catch {
        // Ignore
      }
      setShowDeleteConfirm(false);
      leaveChat();
      const refreshed = await fetch(`${API_BASE_URL}/api/chats`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (refreshed.ok) {
        const list = await refreshed.json();
        setChats(Array.isArray(list) ? list : []);
      }
    } catch {
      setError('Failed to delete chat. Please try again.');
    } finally {
      setDeletingChat(false);
    }
  };

  const statusMeta = connected
    ? { label: 'Connected', dot: 'bg-emerald-400', text: 'text-emerald-400' }
    : connecting
    ? { label: 'Connecting...', dot: 'bg-amber-400 animate-pulse', text: 'text-amber-400' }
    : connectionError
    ? { label: 'Offline', dot: 'bg-rose-400', text: 'text-rose-400' }
    : { label: 'Idle', dot: 'bg-slate-500', text: 'text-slate-400' };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-canvas text-slate-100">
      {/* Sidebar */}
      <aside
        className={`${
          currentChatId ? 'hidden md:flex' : 'flex'
        } w-full md:w-80 lg:w-[336px] shrink-0 flex-col bg-sidebar border-r border-white/[0.07]`}
      >
        {/* Brand header */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-white/[0.06] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-950/50 ring-1 ring-white/15 shrink-0">
              <MessageSquareIcon className="w-[18px] h-[18px] text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-semibold tracking-tight text-slate-50 truncate">
                Realtime Chat
              </h1>
              <div className={`flex items-center gap-1.5 text-[11px] font-medium ${statusMeta.text}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                <span>{statusMeta.label}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowNewChatModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow-md shadow-indigo-950/50 ring-1 ring-white/10 transition-all"
            title="New Chat"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        </div>

        {/* Search & Filter */}
        <div className="p-3 space-y-2.5 border-b border-white/[0.05] shrink-0">
          <div className="relative">
            <SearchIcon className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={chatSearch}
              onChange={(e) => setChatSearch(e.target.value)}
              placeholder="Search conversations..."
              className="w-full pl-9 pr-8 py-2 text-xs text-slate-100 placeholder-slate-500 bg-panel border border-white/[0.07] rounded-xl focus:outline-none focus:border-indigo-500/50 focus:ring-2 focus:ring-indigo-500/15 transition-all"
            />
            {chatSearch && (
              <button
                type="button"
                onClick={() => setChatSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-500 hover:text-slate-300"
                aria-label="Clear search"
              >
                <XIcon className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 bg-canvas/70 border border-white/[0.05] rounded-xl">
            {[
              { id: 'all', label: 'All', count: counts.all },
              { id: 'dm', label: 'Direct', count: counts.dm },
              { id: 'group', label: 'Groups', count: counts.group },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setChatFilter(tab.id)}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 text-[11px] font-medium rounded-lg transition-all ${
                  chatFilter === tab.id
                    ? 'bg-active text-slate-100 shadow-sm ring-1 ring-white/10'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`tabular-nums text-[10px] px-1.5 rounded-full ${
                    chatFilter === tab.id ? 'bg-indigo-500/20 text-indigo-300' : 'text-slate-500'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Conversations list */}
        <div className="flex-1 overflow-y-auto scrollbar-thin p-2">
          {loading ? (
            <div className="space-y-1.5 p-1">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="flex items-center gap-3 p-2.5 rounded-xl animate-pulse">
                  <div className="w-10 h-10 rounded-full bg-white/[0.06] shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-3/4 rounded bg-white/[0.07]" />
                    <div className="h-2.5 w-1/2 rounded bg-white/[0.04]" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <ChatList
              chats={filteredChats}
              totalChats={chats.length}
              currentChatId={currentChatId}
              onSelectChat={handleSelectChat}
              onNewChat={() => setShowNewChatModal(true)}
            />
          )}
        </div>

        {/* User profile footer */}
        <div className="p-3 border-t border-white/[0.06] bg-panel/50 shrink-0">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative">
                <Avatar name={user?.email || 'Me'} seed={user?.id || user?.email} size="sm" />
                <span
                  className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-sidebar ${statusMeta.dot}`}
                />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-200 truncate">{user?.email}</p>
                <p className="text-[11px] text-slate-500 truncate">Signed in</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => signOut()}
              className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors shrink-0"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOutIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main chat area */}
      <main
        className={`${
          currentChatId ? 'flex' : 'hidden md:flex'
        } flex-1 flex-col min-w-0 bg-chat-pattern`}
      >
        {currentChatId ? (
          <>
            {/* Conversation header */}
            <header className="h-16 px-4 sm:px-5 flex items-center justify-between gap-3 bg-sidebar/90 backdrop-blur-md border-b border-white/[0.07] shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => leaveChat()}
                  className="md:hidden p-2 -ml-1 rounded-xl text-slate-400 hover:text-slate-100 hover:bg-white/5 transition-colors"
                  aria-label="Back to chats"
                >
                  <ArrowLeftIcon className="w-5 h-5" />
                </button>
                <Avatar
                  name={activeChatTitle}
                  seed={currentChat?.id || activeChatTitle}
                  isGroup={!!currentChat?.is_group}
                  size="md"
                />
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-slate-100 truncate">
                    {activeChatTitle}
                  </h2>
                  <p className="text-xs text-slate-400 truncate flex items-center gap-1.5">
                    {currentChat?.is_group ? (
                      <>
                        {loadingMembers ? (
                          <span className="inline-flex items-center gap-1">
                            <SpinnerIcon className="w-3 h-3" /> Loading members...
                          </span>
                        ) : (
                          <span>
                            Group · {groupMembers.length}{' '}
                            {groupMembers.length === 1 ? 'member' : 'members'}
                          </span>
                        )}
                      </>
                    ) : (
                      <span>Direct message</span>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {currentChat?.is_group && (
                  <button
                    type="button"
                    onClick={() => setShowGroupMemberManager(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-elevated hover:bg-active border border-white/[0.08] rounded-xl transition-colors"
                  >
                    <UsersIcon className="w-3.5 h-3.5 text-indigo-400" />
                    <span className="hidden sm:inline">Members</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-colors"
                  title="Delete chat"
                  aria-label="Delete chat"
                >
                  <TrashIcon className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Messages pane */}
            <div className="flex-1 min-h-0">
              <ChatMessages
                chatId={currentChatId}
                groupMembers={currentChat?.is_group ? groupMembers : []}
                isGroup={!!currentChat?.is_group}
                messages={messages}
              />
            </div>
          </>
        ) : (
          /* Empty state when no conversation is selected */
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center animate-fade-in">
            <div className="relative mb-6">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-violet-500/20 border border-indigo-400/20 flex items-center justify-center shadow-xl shadow-black/40">
                <MessageSquareIcon className="w-8 h-8 text-indigo-400" />
              </div>
              <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center">
                <span className={`w-2 h-2 rounded-full ${statusMeta.dot}`} />
              </span>
            </div>
            <h2 className="text-lg font-semibold text-slate-100 tracking-tight">
              Your messages, live
            </h2>
            <p className="mt-2 max-w-sm text-sm text-slate-400 leading-relaxed">
              Select a conversation from the sidebar or start a new direct message or group chat.
            </p>
            <button
              type="button"
              onClick={() => setShowNewChatModal(true)}
              className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 rounded-xl shadow-lg shadow-indigo-950/60 ring-1 ring-white/10 transition-all"
            >
              <PlusIcon className="w-4 h-4" />
              <span>Start a new chat</span>
            </button>
          </div>
        )}
      </main>

      {/* Modals */}
      {showNewChatModal && (
        <NewChatModal
          onClose={() => setShowNewChatModal(false)}
          onCreate={handleCreateChat}
        />
      )}

      {showGroupMemberManager && currentChatId && (
        <GroupMemberManager
          chatId={currentChatId}
          onClose={() => setShowGroupMemberManager(false)}
        />
      )}

      {showDeleteConfirm && (
        <ConfirmModal
          title="Delete this chat?"
          description={`"${activeChatTitle}" and all of its messages will be permanently removed for every member.`}
          confirmLabel="Delete chat"
          loading={deletingChat}
          onConfirm={handleDeleteChat}
          onCancel={() => setShowDeleteConfirm(false)}
        />
      )}

      {/* Error Toast */}
      {error && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm flex items-start gap-2.5 p-3.5 bg-panel/95 backdrop-blur-xl border border-rose-500/30 text-slate-100 rounded-xl shadow-2xl shadow-black/60 animate-slide-up">
          <AlertCircleIcon className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
          <p className="text-xs leading-relaxed text-slate-200 flex-1">{error}</p>
          <button
            type="button"
            onClick={() => setError(null)}
            className="p-1 rounded-md text-slate-400 hover:text-slate-100 hover:bg-white/5 transition-colors"
            aria-label="Dismiss error"
          >
            <XIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default Chat;
