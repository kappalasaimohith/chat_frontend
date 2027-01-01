import { useState, useEffect } from 'react';
import { useSupabase } from '../contexts/SupabaseContext';
import Avatar from './Avatar';
import {
  AlertCircleIcon,
  CheckIcon,
  HashIcon,
  MessageSquareIcon,
  SearchIcon,
  SpinnerIcon,
  UsersIcon,
  XIcon,
} from './Icons';

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

function NewChatModal({ onClose, onCreate }) {
  const [isGroup, setIsGroup] = useState(false);
  const [name, setName] = useState('');
  const [members, setMembers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const { session } = useSupabase();

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape' && !loading) onClose?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, loading]);

  useEffect(() => {
    const timeoutId = setTimeout(async () => {
      const q = searchQuery.trim();
      if (!q || q.length < 2 || !session?.access_token) {
        setSearchResults([]);
        setSearching(false);
        return;
      }
      if (!isGroup && selectedUser && q === selectedUser.email) {
        setSearchResults([]);
        return;
      }

      setSearching(true);
      try {
        const response = await fetch(`${API_BASE_URL}/api/users/search?q=${encodeURIComponent(q)}`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (response.ok) {
          const users = await response.json();
          setSearchResults(Array.isArray(users) ? users : []);
        } else {
          setSearchResults([]);
        }
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 280);

    return () => clearTimeout(timeoutId);
  }, [searchQuery, session, isGroup, selectedUser]);

  const handleModeSwitch = (groupMode) => {
    setIsGroup(groupMode);
    setError(null);
    setSearchQuery('');
    setSearchResults([]);
    setSelectedUser(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (isGroup) {
        if (!name.trim()) throw new Error('Group name is required');
        if (members.length === 0) throw new Error('Please add at least one member');
        await onCreate({
          is_group: true,
          name: name.trim(),
          member_ids: members.map((u) => u.id),
        });
      } else {
        if (!selectedUser) throw new Error('Please select a user to chat with');
        await onCreate({
          is_group: false,
          other_user_id: selectedUser.id,
        });
      }
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const addMember = (u) => {
    if (!members.find((m) => m.id === u.id)) {
      setMembers((prev) => [...prev, u]);
      setSearchQuery('');
      setSearchResults([]);
      setError(null);
    } else {
      setError('That user is already added.');
    }
  };

  const removeMember = (id) => {
    setMembers((prev) => prev.filter((u) => u.id !== id));
  };

  const selectUserFromSearch = (u) => {
    if (isGroup) {
      addMember(u);
    } else {
      setSelectedUser(u);
      setSearchQuery(u.email);
      setSearchResults([]);
      setError(null);
    }
  };

  const isFormValid = isGroup ? name.trim().length > 0 && members.length > 0 : !!selectedUser;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose?.();
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-panel border border-white/10 shadow-2xl shadow-black/60 p-6 max-h-[90vh] overflow-y-auto scrollbar-thin animate-modal-in">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-100 tracking-tight">New Conversation</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Start a direct message or spin up a group chat
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/5 transition-colors"
            aria-label="Close modal"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented mode switcher */}
        <div className="grid grid-cols-2 gap-1 p-1 mb-5 bg-canvas/80 border border-white/[0.06] rounded-xl">
          <button
            type="button"
            onClick={() => handleModeSwitch(false)}
            className={`inline-flex items-center justify-center gap-2 py-2 text-xs font-medium rounded-lg transition-all ${
              !isGroup
                ? 'bg-active text-slate-100 shadow-sm ring-1 ring-white/10'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <MessageSquareIcon className="w-3.5 h-3.5 text-emerald-400" />
            <span>Direct Message</span>
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch(true)}
            className={`inline-flex items-center justify-center gap-2 py-2 text-xs font-medium rounded-lg transition-all ${
              isGroup
                ? 'bg-active text-slate-100 shadow-sm ring-1 ring-white/10'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <UsersIcon className="w-3.5 h-3.5 text-violet-400" />
            <span>Group Chat</span>
          </button>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 p-3 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl">
            <AlertCircleIcon className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isGroup && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Group Name</label>
              <div className="relative">
                <HashIcon className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={loading}
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 bg-elevated border border-white/[0.08] rounded-xl focus:outline-none focus:border-indigo-500/60 focus:ring-2 focus:ring-indigo-500/20 transition-all"
                  placeholder="e.g. Weekend Plans"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              {isGroup ? 'Add Members' : 'Find User'}
            </label>
            <div className="relative">
              <SearchIcon className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (!isGroup && selectedUser) setSelectedUser(null);
                }}
                disabled={loading}
                className="w-full pl-10 pr-10 py-2.5 text-sm text-slate-100 placeholder-slate-500 bg-elevated border border-white/[0.08] rounded-xl focus:outline-none focus:border-indigo-500/60 focus:ring-2 focus:ring-indigo-500/20 transition-all"
                placeholder="Search by email address..."
              />
              {searching ? (
                <SpinnerIcon className="w-4 h-4 text-indigo-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              ) : (
                searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSearchResults([]);
                      setSelectedUser(null);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-500 hover:text-slate-200"
                    aria-label="Clear search"
                  >
                    <XIcon className="w-3.5 h-3.5" />
                  </button>
                )
              )}
            </div>

            {/* Search results */}
            {searchResults.length > 0 && (
              <div className="mt-2 bg-elevated border border-white/[0.08] rounded-xl shadow-xl overflow-hidden max-h-48 overflow-y-auto scrollbar-thin divide-y divide-white/[0.05]">
                {searchResults.map((u) => {
                  const alreadyAdded = isGroup && members.some((m) => m.id === u.id);
                  return (
                    <button
                      type="button"
                      key={u.id}
                      disabled={alreadyAdded}
                      onClick={() => selectUserFromSearch(u)}
                      className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 text-left hover:bg-active transition-colors disabled:opacity-50"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar name={u.email} seed={u.id} size="sm" />
                        <span className="text-sm text-slate-100 truncate">{u.email}</span>
                      </div>
                      {alreadyAdded && (
                        <span className="text-[11px] font-medium text-emerald-400 shrink-0">Added</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {searchQuery.trim().length >= 2 && !searching && searchResults.length === 0 && !selectedUser && (
              <p className="mt-2 text-xs text-slate-500 px-1">No matching users found.</p>
            )}
          </div>

          {/* Selected DM user card */}
          {!isGroup && selectedUser && (
            <div className="flex items-center justify-between gap-3 p-3 bg-emerald-500/10 border border-emerald-500/25 rounded-xl animate-fade-in">
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar name={selectedUser.email} seed={selectedUser.id} size="sm" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-100 truncate">{selectedUser.email}</p>
                  <p className="text-[11px] text-emerald-400">Ready to message</p>
                </div>
              </div>
              <CheckIcon className="w-4 h-4 text-emerald-400 shrink-0" />
            </div>
          )}

          {/* Selected group members chips */}
          {isGroup && members.length > 0 && (
            <div>
              <p className="text-xs font-medium text-slate-400 mb-2">
                Selected members ({members.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {members.map((m) => (
                  <span
                    key={m.id}
                    className="inline-flex items-center gap-1.5 pl-1.5 pr-2 py-1 text-xs text-slate-100 bg-elevated border border-white/10 rounded-full"
                  >
                    <Avatar name={m.email} seed={m.id} size="xs" />
                    <span className="max-w-[160px] truncate">{m.email}</span>
                    <button
                      type="button"
                      onClick={() => removeMember(m.id)}
                      className="p-0.5 rounded-full text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                      aria-label={`Remove ${m.email}`}
                    >
                      <XIcon className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Footer actions */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-sm font-medium text-slate-300 bg-elevated hover:bg-active border border-white/[0.08] rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !isFormValid}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 rounded-xl shadow-lg shadow-indigo-950/60 ring-1 ring-white/10 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {loading && <SpinnerIcon className="w-4 h-4" />}
              <span>{loading ? 'Creating...' : isGroup ? 'Create Group' : 'Start Chat'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default NewChatModal;
