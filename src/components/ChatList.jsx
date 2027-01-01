import { useEffect, useState } from 'react';
import { useSupabase } from '../contexts/SupabaseContext';
import Avatar from './Avatar';
import { getChatDisplayName } from '../utils/chatHelpers';
import { MessageSquareIcon, PlusIcon, SearchIcon } from './Icons';

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

function ChatList({ chats = [], totalChats = 0, currentChatId, onSelectChat, onNewChat }) {
  const { user, session } = useSupabase();
  const [dmFallbackEmails, setDmFallbackEmails] = useState({});

  useEffect(() => {
    if (!session?.access_token || !Array.isArray(chats)) return;
    chats.forEach((chat) => {
      if (!chat.is_group && !chat.other_user_email && (!Array.isArray(chat.user_emails) || chat.user_emails.length < 2)) {
        if (!dmFallbackEmails[chat.id]) {
          fetch(`${API_BASE_URL}/api/chats/${chat.id}/users`, {
            headers: { Authorization: `Bearer ${session.access_token}` },
          })
            .then((res) => res.json())
            .then((members) => {
              if (Array.isArray(members)) {
                const emails = members.map((m) => m.email).filter(Boolean);
                setDmFallbackEmails((prev) => ({ ...prev, [chat.id]: emails }));
              }
            })
            .catch(() => {});
        }
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chats, session]);

  if (!chats || chats.length === 0) {
    if (totalChats > 0) {
      return (
        <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
          <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.06] flex items-center justify-center text-slate-500 mb-3">
            <SearchIcon className="w-4 h-4" />
          </div>
          <p className="text-xs font-medium text-slate-300">No matching chats</p>
          <p className="mt-1 text-[11px] text-slate-500">Try a different search or filter.</p>
        </div>
      );
    }

    return (
      <div className="flex flex-col items-center justify-center py-14 px-5 text-center">
        <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-400/15 flex items-center justify-center text-indigo-400 mb-3.5">
          <MessageSquareIcon className="w-5 h-5" />
        </div>
        <p className="text-sm font-medium text-slate-200">No conversations yet</p>
        <p className="mt-1 text-xs text-slate-500 leading-relaxed">
          Start a direct message or create a group to begin chatting.
        </p>
        {onNewChat && (
          <button
            type="button"
            onClick={onNewChat}
            className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-indigo-300 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-400/20 rounded-xl transition-colors"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            <span>New chat</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <ul className="space-y-1">
      {chats.map((chat) => {
        const displayName = getChatDisplayName(chat, user?.email, dmFallbackEmails[chat.id]);
        const isActive = currentChatId === chat.id;

        return (
          <li key={chat.id}>
            <button
              type="button"
              onClick={() => onSelectChat(chat.id)}
              className={`group relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all ${
                isActive
                  ? 'bg-active text-slate-50 ring-1 ring-white/[0.08] shadow-sm'
                  : 'text-slate-300 hover:bg-elevated/70 hover:text-slate-100'
              }`}
            >
              {isActive && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-6 rounded-r-full bg-indigo-500" />
              )}

              <Avatar
                name={displayName}
                seed={chat.id}
                isGroup={!!chat.is_group}
                size="md"
              />

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium truncate">{displayName}</span>
                </div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span
                    className={`inline-block w-1.5 h-1.5 rounded-full ${
                      chat.is_group ? 'bg-violet-400' : 'bg-emerald-400'
                    }`}
                  />
                  <span className="text-[11px] text-slate-500 group-hover:text-slate-400 transition-colors">
                    {chat.is_group ? 'Group chat' : 'Direct message'}
                  </span>
                </div>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export default ChatList;
