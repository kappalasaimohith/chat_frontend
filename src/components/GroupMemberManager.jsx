import { useState, useEffect, useCallback } from 'react';
import { useSupabase } from '../contexts/SupabaseContext';
import Avatar from './Avatar';
import {
  AlertCircleIcon,
  SearchIcon,
  ShieldIcon,
  SpinnerIcon,
  UserPlusIcon,
  XIcon,
} from './Icons';

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

function GroupMemberManager({ chatId, onClose }) {
  const [members, setMembers] = useState([]);
  const [adminId, setAdminId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [addingUserId, setAddingUserId] = useState(null);
  const [removingUserId, setRemovingUserId] = useState(null);
  const { session, user } = useSupabase();

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const fetchMembers = useCallback(async () => {
    if (!session?.access_token) {
      setError('You must be logged in to view group members');
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/chats/${chatId}/members`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch members');
      const data = await response.json();
      if (Array.isArray(data.members) && 'admin_id' in data) {
        setMembers(data.members);
        setAdminId(data.admin_id);
      } else if (Array.isArray(data)) {
        setMembers(data);
        const admin = data.find((m) => m.is_admin);
        setAdminId(admin ? admin.user_id : null);
      } else {
        setMembers([]);
        setAdminId(null);
      }
    } catch {
      setError('Failed to load group members');
    } finally {
      setLoading(false);
    }
  }, [chatId, session]);

  useEffect(() => {
    if (session) fetchMembers();
  }, [session, fetchMembers]);

  useEffect(() => {
    const timeoutId = setTimeout(async () => {
      const q = searchQuery.trim();
      if (!q || q.length < 2 || !session?.access_token) {
        setSearchResults([]);
        setSearching(false);
        return;
      }

      setSearching(true);
      try {
        const response = await fetch(`${API_BASE_URL}/api/users/search?q=${encodeURIComponent(q)}`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (response.ok) {
          const users = await response.json();
          const available = (Array.isArray(users) ? users : []).filter(
            (u) => !members.some((m) => m.user_id === u.id)
          );
          setSearchResults(available);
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
  }, [searchQuery, session, members]);

  const addUserToGroup = async (userId) => {
    if (!session?.access_token) {
      setError('You must be logged in to add members');
      return;
    }

    setAddingUserId(userId);
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/api/chats/${chatId}/members`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ user_id: userId }),
      });

      if (response.ok) {
        await fetchMembers();
        setSearchQuery('');
        setSearchResults([]);
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to add user');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setAddingUserId(null);
    }
  };

  const removeUserFromGroup = async (userId) => {
    if (!session?.access_token) {
      setError('You must be logged in to remove members');
      return;
    }

    setRemovingUserId(userId);
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/api/chats/${chatId}/members/${userId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${session.access_token}` },
      });

      if (response.ok) {
        await fetchMembers();
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to remove user');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setRemovingUserId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-panel border border-white/10 shadow-2xl shadow-black/60 p-6 max-h-[90vh] overflow-y-auto scrollbar-thin animate-modal-in">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-100 tracking-tight">Group Members</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {loading ? 'Loading...' : `${members.length} ${members.length === 1 ? 'member' : 'members'}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/5 transition-colors"
            aria-label="Close"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 p-3 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl">
            <AlertCircleIcon className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span className="flex-1">{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-rose-300 hover:text-white"
              aria-label="Dismiss error"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Current members */}
        {loading ? (
          <div className="space-y-2 mb-6">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-elevated/50 animate-pulse">
                <div className="w-8 h-8 rounded-full bg-white/[0.06]" />
                <div className="h-3 w-1/2 rounded bg-white/[0.07]" />
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2 mb-6">
            {members.map((member, idx) => {
              const isAdmin = adminId && member.user_id === adminId;
              const isSelf = user?.id === member.user_id;
              const canRemove = user?.id === adminId && !isAdmin;

              return (
                <div
                  key={member.user_id || member.email || idx}
                  className="flex items-center justify-between gap-3 p-2.5 bg-elevated/80 border border-white/[0.06] rounded-xl"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={member.email || member.user_id} seed={member.user_id} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-medium text-slate-100 truncate">
                          {member.email || member.user_id}
                        </span>
                        {isSelf && (
                          <span className="text-[10px] font-medium text-slate-400">(you)</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        {isAdmin && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium bg-indigo-500/15 text-indigo-300 border border-indigo-400/20 rounded-md">
                            <ShieldIcon className="w-2.5 h-2.5" />
                            Admin
                          </span>
                        )}
                        {member.joined_at && (
                          <span className="text-[11px] text-slate-500">
                            Joined {new Date(member.joined_at).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {canRemove && (
                    <button
                      type="button"
                      disabled={removingUserId === member.user_id}
                      onClick={() => removeUserFromGroup(member.user_id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 rounded-lg transition-colors disabled:opacity-50 shrink-0"
                    >
                      {removingUserId === member.user_id && <SpinnerIcon className="w-3 h-3" />}
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Add new members */}
        <div className="pt-4 border-t border-white/[0.06]">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
            Add Members
          </h3>
          <div className="relative">
            <SearchIcon className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-10 py-2.5 text-sm text-slate-100 placeholder-slate-500 bg-elevated border border-white/[0.08] rounded-xl focus:outline-none focus:border-indigo-500/60 focus:ring-2 focus:ring-indigo-500/20 transition-all"
              placeholder="Search users by email..."
            />
            {searching && (
              <SpinnerIcon className="w-4 h-4 text-indigo-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            )}
          </div>

          {searchResults.length > 0 && (
            <div className="mt-2 bg-elevated border border-white/[0.08] rounded-xl overflow-hidden max-h-44 overflow-y-auto scrollbar-thin divide-y divide-white/[0.05]">
              {searchResults.map((u) => (
                <button
                  type="button"
                  key={u.id}
                  disabled={addingUserId === u.id}
                  onClick={() => addUserToGroup(u.id)}
                  className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 text-left hover:bg-active transition-colors disabled:opacity-50"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={u.email} seed={u.id} size="sm" />
                    <span className="text-sm text-slate-100 truncate">{u.email}</span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-indigo-300 shrink-0">
                    {addingUserId === u.id ? (
                      <SpinnerIcon className="w-3.5 h-3.5" />
                    ) : (
                      <UserPlusIcon className="w-3.5 h-3.5" />
                    )}
                    <span>Add</span>
                  </span>
                </button>
              ))}
            </div>
          )}

          {searchQuery.trim().length >= 2 && !searching && searchResults.length === 0 && (
            <p className="mt-2 text-xs text-slate-500 px-1">No available users found.</p>
          )}
        </div>
      </div>
    </div>
  );
}

export default GroupMemberManager;
