import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Lock, Mail, Pill, Boxes, Activity, ArrowRight, Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';
import Logo from '../components/Logo';
import Button from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }
    setLoading(true);
    try {
      const u = await login(email.trim(), password);
      toast.success(`Welcome back, ${u.full_name}`);
      navigate('/');
    } catch (err) {
      setError(err.message || 'Sign in failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (role) => {
    if (role === 'admin') {
      setEmail('admin@mediflow.com');
      setPassword('Admin@123');
    } else {
      setEmail('pharmacist@mediflow.com');
      setPassword('Pharma@123');
    }
    setError('');
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-mf-bg dark:bg-[#0B141E]">
      {/* Left Hero Panel */}
      <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 relative overflow-hidden bg-mf-sidebar p-12 flex-col justify-between text-white">
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 25%, #14B8A6 0%, transparent 45%), radial-gradient(circle at 85% 80%, #0D9488 0%, transparent 40%)',
          }}
        />
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              'linear-gradient(#ffffff 1px, transparent 1px), linear-gradient(90deg, #ffffff 1px, transparent 1px)',
            backgroundSize: '42px 42px',
          }}
        />

        <div className="relative z-10">
          <Logo light />
        </div>

        <div className="relative z-10 max-w-xl">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-mf-accent-light mb-6">
            <Activity className="h-3.5 w-3.5" />
            Pharmacy workspace
          </span>
          <h1 className="text-4xl xl:text-5xl font-bold tracking-tight leading-[1.12]">
            A clearer view of your{' '}
            <span className="text-teal-300">pharmacy operations.</span>
          </h1>
          <p className="mt-5 text-slate-300 text-base leading-relaxed">
            Manage medicine inventory, process sales and follow pharmacy performance from one workspace.
          </p>

          <div className="mt-10 grid grid-cols-3 gap-4">
            {[
              { icon: Boxes, label: 'Inventory', desc: 'Stock and expiry tracking' },
              { icon: Pill, label: 'Checkout', desc: 'Pharmacy sales' },
              { icon: Activity, label: 'Analytics', desc: 'Operational reports' },
            ].map(({ icon: Icon, label, desc }) => (
              <div
                key={label}
                className="rounded-2xl bg-white/[0.06] border border-white/10 p-4 backdrop-blur-sm"
              >
                <Icon className="h-5 w-5 text-mf-accent-light mb-2.5" />
                <p className="text-sm font-semibold">{label}</p>
                <p className="text-xs text-slate-400 mt-0.5">{desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-400 flex items-center justify-between">
          <span>MediFlow — Smart Pharmacy Management</span>
        </div>
      </div>

      {/* Right Sign-in Form */}
      <div className="lg:col-span-6 xl:col-span-5 flex items-center justify-center p-6 sm:p-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28 }}
          className="w-full max-w-md"
        >
          <div className="lg:hidden mb-8">
            <Logo light={false} />
          </div>

          <div className="bg-white dark:bg-[#111E2C] border border-mf-border dark:border-[#1F3245] rounded-2xl shadow-card p-8">
            <h2 className="text-2xl font-bold text-mf-text dark:text-white tracking-tight">
              Sign in to MediFlow
            </h2>
            <p className="text-sm text-mf-muted mt-1.5">
              Enter your staff credentials to access the pharmacy dashboard.
            </p>

            {error && (
              <div className="mt-5 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs font-medium text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <Input
                label="Email Address"
                type="email"
                icon={Mail}
                placeholder="admin@mediflow.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />

              <div>
                <Input
                  label="Password"
                  type={showPass ? 'text' : 'password'}
                  icon={Lock}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-mf-muted hover:text-mf-accent"
                >
                  {showPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {showPass ? 'Hide password' : 'Show password'}
                </button>
              </div>

              <Button type="submit" size="lg" loading={loading} className="w-full mt-2">
                Sign In
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            <div className="mt-6 pt-6 border-t border-mf-border dark:border-[#1F3245]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-mf-muted mb-3">
                Demo Seeded Accounts
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => fillDemo('admin')}
                  className="rounded-xl border border-mf-border dark:border-[#243B52] bg-mf-bg/70 dark:bg-[#0D1824] px-3 py-2.5 text-left hover:border-mf-accent transition-colors"
                >
                  <p className="text-xs font-semibold text-mf-text dark:text-white">Admin</p>
                  <p className="text-[10px] text-mf-muted truncate mt-0.5">admin@mediflow.com</p>
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('pharmacist')}
                  className="rounded-xl border border-mf-border dark:border-[#243B52] bg-mf-bg/70 dark:bg-[#0D1824] px-3 py-2.5 text-left hover:border-mf-accent transition-colors"
                >
                  <p className="text-xs font-semibold text-mf-text dark:text-white">Pharmacist</p>
                  <p className="text-[10px] text-mf-muted truncate mt-0.5">pharmacist@mediflow.com</p>
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
