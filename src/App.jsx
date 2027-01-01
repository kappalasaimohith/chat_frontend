import { Routes, Route, Navigate } from 'react-router-dom';
import { useSupabase } from './contexts/SupabaseContext';
import Login from './pages/Login';
import Register from './pages/Register';
import Chat from './pages/Chat';
import { AlertCircleIcon, MessageSquareIcon, SpinnerIcon } from './components/Icons';

function ConfigurationError() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-auth-glow p-4">
      <div className="w-full max-w-md p-8 space-y-5 bg-panel/90 backdrop-blur-xl rounded-2xl border border-white/10 shadow-2xl shadow-black/50 text-center animate-modal-in">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-rose-500/15 border border-rose-500/20 text-rose-400 flex items-center justify-center">
          <AlertCircleIcon className="w-7 h-7" />
        </div>
        <div>
          <h1 className="text-xl font-semibold text-slate-100 tracking-tight">Configuration Required</h1>
          <p className="mt-2 text-sm text-slate-400 leading-relaxed">
            Supabase environment variables are missing. Set them in{' '}
            <code className="px-1.5 py-0.5 rounded-md bg-elevated border border-white/10 text-indigo-300 text-xs">
              chat_frontend/.env
            </code>{' '}
            and restart the dev server.
          </p>
        </div>
        <div className="bg-canvas/80 border border-white/10 p-4 rounded-xl text-left text-xs font-mono text-slate-300 space-y-1">
          <div>
            <span className="text-indigo-400">VITE_SUPABASE_URL</span>=https://your-project.supabase.co
          </div>
          <div>
            <span className="text-indigo-400">VITE_SUPABASE_ANON_KEY</span>=your_publishable_key
          </div>
        </div>
      </div>
    </div>
  );
}

function AppLoader() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-auth-glow gap-4">
      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-900/40 ring-1 ring-white/20">
        <MessageSquareIcon className="w-6 h-6 text-white" />
      </div>
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <SpinnerIcon className="w-4 h-4 text-indigo-400" />
        <span>Loading workspace...</span>
      </div>
    </div>
  );
}

function ProtectedRoute({ children }) {
  const { user, loading, configError } = useSupabase();

  if (configError) {
    return <ConfigurationError />;
  }

  if (loading) {
    return <AppLoader />;
  }

  if (!user) return <Navigate to="/login" replace />;

  return children;
}

function App() {
  const { configError } = useSupabase();

  if (configError) {
    return <ConfigurationError />;
  }

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Chat />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
