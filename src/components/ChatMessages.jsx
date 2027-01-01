import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useSupabase } from '../contexts/SupabaseContext';
import { useWebSocket } from '../contexts/WebSocketContext';
import Avatar from './Avatar';
import { formatDayLabel, formatMessageTime, isSameDay } from '../utils/chatHelpers';
import {
  ArrowDownIcon,
  CheckCheckIcon,
  ClockIcon,
  MessageSquareIcon,
  SendIcon,
} from './Icons';

const GROUP_WINDOW_MS = 5 * 60 * 1000;

function ChatMessages({ chatId, groupMembers = [], isGroup = false, messages: propMessages }) {
  const { user } = useSupabase();
  const { messages: wsMessages, sendMessage } = useWebSocket();
  const [newMessage, setNewMessage] = useState('');
  const [optimisticMessages, setOptimisticMessages] = useState([]);
  const [showJumpToBottom, setShowJumpToBottom] = useState(false);

  const scrollContainerRef = useRef(null);
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);
  const nearBottomRef = useRef(true);

  // Merge REST history (propMessages), live WebSocket messages (wsMessages[chatId]), and optimistic messages.
  const chatMessages = useMemo(() => {
    const restMsgs = Array.isArray(propMessages)
      ? propMessages.filter((m) => m.chat_id === chatId)
      : [];
    const liveMsgs = Array.isArray(wsMessages[chatId]) ? wsMessages[chatId] : [];

    const byId = new Map();
    for (const msg of [...restMsgs, ...liveMsgs]) {
      if (msg?.id) byId.set(msg.id, msg);
    }
    const confirmed = Array.from(byId.values()).sort(
      (a, b) => new Date(a.inserted_at) - new Date(b.inserted_at)
    );

    const pending = optimisticMessages.filter(
      (om) =>
        !confirmed.some(
          (pm) =>
            pm.content === om.content &&
            pm.sender_id === om.sender_id &&
            Math.abs(new Date(pm.inserted_at).getTime() - new Date(om.inserted_at).getTime()) < 30000
        )
    );

    return [...confirmed, ...pending];
  }, [propMessages, wsMessages, chatId, optimisticMessages]);

  const getSenderLabel = useCallback(
    (senderId, message) => {
      if (senderId === user?.id) return 'You';
      if (Array.isArray(groupMembers)) {
        const member = groupMembers.find((m) => m.user_id === senderId);
        if (member?.email) return member.email;
      }
      if (message?.sender_email) return message.sender_email;
      if (typeof senderId === 'string' && senderId.length > 20 && senderId.includes('-')) {
        return 'Unknown User';
      }
      return senderId || 'Unknown User';
    },
    [groupMembers, user?.id]
  );

  // Reset optimistic messages when switching chats
  useEffect(() => {
    setOptimisticMessages([]);
    setShowJumpToBottom(false);
    nearBottomRef.current = true;
    requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
    });
  }, [chatId]);

  // Auto-scroll when user is already near the bottom
  useEffect(() => {
    if (nearBottomRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setShowJumpToBottom(false);
    } else if (chatMessages.length > 0) {
      setShowJumpToBottom(true);
    }
  }, [chatMessages.length]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    const isNear = distance < 120;
    nearBottomRef.current = isNear;
    if (isNear) setShowJumpToBottom(false);
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    nearBottomRef.current = true;
    setShowJumpToBottom(false);
  };

  const resizeTextarea = (el) => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  };

  const submitMessage = () => {
    const content = newMessage.trim();
    if (!content) return;

    const optimisticMsg = {
      id: `optimistic-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      chat_id: chatId,
      sender_id: user.id,
      content,
      inserted_at: new Date().toISOString(),
    };

    setOptimisticMessages((prev) => [...prev, optimisticMsg]);
    sendMessage(chatId, content);
    setNewMessage('');
    nearBottomRef.current = true;
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.focus();
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    submitMessage();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitMessage();
    }
  };

  return (
    <div className="relative flex flex-col h-full min-h-0">
      {/* Message stream */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto scrollbar-thin px-4 sm:px-6 py-5"
      >
        {chatMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 animate-fade-in">
            <div className="w-12 h-12 rounded-2xl bg-elevated border border-white/[0.08] flex items-center justify-center text-indigo-400 mb-3">
              <MessageSquareIcon className="w-5 h-5" />
            </div>
            <p className="text-sm font-medium text-slate-200">No messages yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Send the first message below to kick off the conversation.
            </p>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto">
            {chatMessages.map((message, index) => {
              const prev = chatMessages[index - 1];
              const next = chatMessages[index + 1];
              const isCurrentUser = message.sender_id === user?.id;
              const isOptimistic = String(message.id).startsWith('optimistic-');

              const showDayDivider = !prev || !isSameDay(prev.inserted_at, message.inserted_at);

              const sameSenderAsPrev =
                !showDayDivider &&
                prev &&
                prev.sender_id === message.sender_id &&
                Math.abs(new Date(message.inserted_at) - new Date(prev.inserted_at)) < GROUP_WINDOW_MS;

              const sameSenderAsNext =
                next &&
                isSameDay(next.inserted_at, message.inserted_at) &&
                next.sender_id === message.sender_id &&
                Math.abs(new Date(next.inserted_at) - new Date(message.inserted_at)) < GROUP_WINDOW_MS;

              const senderLabel = getSenderLabel(message.sender_id, message);

              // Smart grouped bubble corners
              const bubbleShape = isCurrentUser
                ? `${sameSenderAsPrev ? 'rounded-tr-md' : 'rounded-tr-2xl'} ${
                    sameSenderAsNext ? 'rounded-br-md' : 'rounded-br-sm'
                  } rounded-l-2xl`
                : `${sameSenderAsPrev ? 'rounded-tl-md' : 'rounded-tl-2xl'} ${
                    sameSenderAsNext ? 'rounded-bl-md' : 'rounded-bl-sm'
                  } rounded-r-2xl`;

              return (
                <div key={message.id}>
                  {showDayDivider && (
                    <div className="flex items-center justify-center my-5">
                      <span className="px-3 py-1 text-[11px] font-medium text-slate-400 bg-panel/90 border border-white/[0.08] rounded-full shadow-sm">
                        {formatDayLabel(message.inserted_at)}
                      </span>
                    </div>
                  )}

                  <div
                    className={`group flex items-end gap-2 ${
                      isCurrentUser ? 'justify-end' : 'justify-start'
                    } ${sameSenderAsPrev ? 'mt-1' : 'mt-3.5'} animate-slide-up`}
                  >
                    {/* Incoming avatar in group chats */}
                    {!isCurrentUser && isGroup && (
                      <div className="w-7 shrink-0">
                        {!sameSenderAsNext && (
                          <Avatar
                            name={senderLabel}
                            seed={message.sender_id}
                            size="xs"
                          />
                        )}
                      </div>
                    )}

                    <div
                      className={`max-w-[82%] sm:max-w-[70%] flex flex-col ${
                        isCurrentUser ? 'items-end' : 'items-start'
                      }`}
                    >
                      {isGroup && !isCurrentUser && !sameSenderAsPrev && (
                        <span className="text-[11px] font-medium text-indigo-300/90 mb-1 px-1">
                          {senderLabel}
                        </span>
                      )}

                      <div
                        className={`px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words shadow-sm ${bubbleShape} ${
                          isCurrentUser
                            ? `bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-indigo-950/30 ${
                                isOptimistic ? 'opacity-80' : ''
                              }`
                            : 'bg-panel border border-white/[0.07] text-slate-100'
                        }`}
                      >
                        <p>{message.content}</p>
                      </div>

                      {!sameSenderAsNext && (
                        <div
                          className={`mt-1 px-1 flex items-center gap-1 text-[10px] tabular-nums text-slate-500 ${
                            isCurrentUser ? 'flex-row-reverse' : 'flex-row'
                          }`}
                        >
                          <span>{formatMessageTime(message.inserted_at)}</span>
                          {isCurrentUser &&
                            (isOptimistic ? (
                              <ClockIcon className="w-3 h-3 text-slate-500" />
                            ) : (
                              <CheckCheckIcon className="w-3 h-3 text-indigo-400" />
                            ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} className="h-2" />
          </div>
        )}
      </div>

      {/* Jump to latest pill */}
      {showJumpToBottom && (
        <button
          type="button"
          onClick={scrollToBottom}
          className="absolute bottom-24 right-6 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-100 bg-panel/95 hover:bg-active border border-white/10 rounded-full shadow-xl shadow-black/50 backdrop-blur-md transition-all animate-fade-in"
        >
          <ArrowDownIcon className="w-3.5 h-3.5 text-indigo-400" />
          <span>Latest</span>
        </button>
      )}

      {/* Composer */}
      <div className="px-3 sm:px-6 pb-4 pt-2 bg-gradient-to-t from-canvas via-canvas/95 to-transparent shrink-0">
        <form
          onSubmit={handleFormSubmit}
          className="max-w-4xl mx-auto flex items-end gap-2 p-2 pl-4 bg-panel/95 backdrop-blur-xl border border-white/[0.09] focus-within:border-indigo-500/50 focus-within:ring-2 focus-within:ring-indigo-500/15 rounded-2xl shadow-xl shadow-black/40 transition-all"
        >
          <textarea
            ref={textareaRef}
            rows={1}
            value={newMessage}
            onChange={(e) => {
              setNewMessage(e.target.value);
              resizeTextarea(e.target);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Write a message..."
            className="flex-1 max-h-[140px] py-2 text-sm text-slate-100 placeholder-slate-500 bg-transparent resize-none focus:outline-none scrollbar-thin leading-relaxed"
          />
          <button
            type="submit"
            disabled={!newMessage.trim()}
            className="p-2.5 rounded-xl text-white bg-gradient-to-br from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 shadow-md shadow-indigo-950/60 transition-all disabled:opacity-35 disabled:cursor-not-allowed shrink-0"
            title="Send message (Enter)"
            aria-label="Send message"
          >
            <SendIcon className="w-4 h-4" />
          </button>
        </form>
        <p className="max-w-4xl mx-auto mt-1.5 px-2 hidden sm:block text-[10px] text-slate-500">
          Press <kbd className="px-1 py-0.5 rounded bg-elevated border border-white/[0.08] text-slate-400">Enter</kbd> to send ·{' '}
          <kbd className="px-1 py-0.5 rounded bg-elevated border border-white/[0.08] text-slate-400">Shift</kbd> +{' '}
          <kbd className="px-1 py-0.5 rounded bg-elevated border border-white/[0.08] text-slate-400">Enter</kbd> for a new line
        </p>
      </div>
    </div>
  );
}

export default ChatMessages;
