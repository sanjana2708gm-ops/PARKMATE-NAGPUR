import { useState } from 'react';
import { UserCheck, UserPlus, LogIn } from 'lucide-react';
import Button from '../ui/Button';
import Card from '../ui/Card';
import Input from '../ui/Input';
import StatusBanner from '../ui/StatusBanner';
import { signInWithPassword, signUpWithPassword } from '../../services/authService';

export default function AuthCard({
  title = 'Driver Sign In',
  subtitle = 'Sign in or create a free driver account.',
  allowSignUp = true,
  icon: Icon = UserCheck,
  onSuccess = null,
}) {
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      if (mode === 'signup') {
        const res = await signUpWithPassword(email, password, fullName);
        if (!res.session) {
          setInfo('Account created! Please check your email to confirm your address before signing in.');
          setMode('signin');
        } else if (onSuccess) {
          onSuccess(res);
        }
      } else {
        const res = await signInWithPassword(email, password);
        if (onSuccess) onSuccess(res);
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-extrabold text-charcoal-900">
            {mode === 'signup' ? 'Create Driver Account' : title}
          </h2>
          <p className="text-xs text-charcoal-600">{subtitle}</p>
        </div>
      </div>

      {allowSignUp && (
        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-charcoal-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError('');
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
              mode === 'signin' ? 'bg-white text-charcoal-900 shadow-sm' : 'text-charcoal-600'
            }`}
          >
            <LogIn className="h-3.5 w-3.5" />
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError('');
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
              mode === 'signup' ? 'bg-white text-charcoal-900 shadow-sm' : 'text-charcoal-600'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            Register
          </button>
        </div>
      )}

      {error && <StatusBanner tone="error">{error}</StatusBanner>}
      {info && <StatusBanner tone="success">{info}</StatusBanner>}

      <form onSubmit={handleSubmit} className="space-y-3">
        {mode === 'signup' && (
          <Input
            id="auth-fullname"
            label="Full Name"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g., Aarav Deshmukh"
            required
          />
        )}
        <Input
          id="auth-email"
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          required
        />
        <Input
          id="auth-password"
          label="Password"
          type="password"
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="At least 6 characters"
          required
        />
        <Button type="submit" disabled={loading} className="w-full">
          {loading
            ? mode === 'signup'
              ? 'Creating account...'
              : 'Signing in...'
            : mode === 'signup'
            ? 'Create Driver Account'
            : 'Sign In'}
        </Button>
      </form>
    </Card>
  );
}
