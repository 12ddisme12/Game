import { lazy, Suspense, useEffect, useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Swords,
  UserRound,
} from 'lucide-react';
import { HERO_SPLASH_ART } from '../assets/art.ts';
import './login.css';

const Game = lazy(() => import('../App.tsx'));
type Account = { id: string; name: string };

async function session() {
  const response = await fetch('/api/auth/session', { cache: 'no-store' });
  if (!response.ok) throw new Error();
  return (await response.json()).account as Account | null;
}

export function LoginScreen() {
  const [account, setAccount] = useState<Account | null>(null);
  const [checking, setChecking] = useState(true);
  const [creating, setCreating] = useState(false);
  const [visible, setVisible] = useState(false);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    session()
      .then(setAccount)
      .catch(() => setError('Không thể kết nối máy chủ. Hãy thử lại.'))
      .finally(() => setChecking(false));
  }, []);
  useEffect(() => {
    if (!account) return;
    const refresh = () => {
      session()
        .then((current) => {
          if (current?.id !== account.id) location.reload();
        })
        .catch(() => {});
    };
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [account]);

  function switchMode(register: boolean) {
    setCreating(register);
    setPassword('');
    setConfirm('');
    setVisible(false);
    setError('');
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (creating && password !== confirm) {
      setError('Mật khẩu nhập lại chưa khớp.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const response = await fetch(
        '/api/auth/' + (creating ? 'register' : 'login'),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, password }),
        },
      );
      const result = await response.json();
      if (!response.ok || !result.account) {
        setError(result.error || 'Vui lòng thử lại.');
        return;
      }
      setPassword('');
      setConfirm('');
      setAccount(result.account);
    } catch {
      setError('Không thể kết nối máy chủ. Hãy thử lại.');
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      if (!response.ok) throw new Error();
      location.reload();
    } catch {
      window.alert('Chưa thể đăng xuất. Hãy kiểm tra kết nối và thử lại.');
    }
  }
  if (account)
    return (
      <Suspense
        fallback={<div className="session-wait">Đang vào giang hồ…</div>}
      >
        <Game account={account} onLogout={logout} />
      </Suspense>
    );
  return (
    <main className="login">
      <img src={HERO_SPLASH_ART} alt="" className="login-art" />
      <div className="login-shade" />
      <section className="login-inner">
        <div className="login-title">
          <div className="login-seal">
            <Swords size={26} strokeWidth={1.5} />
          </div>
          <h1>
            Thiếu Niên
            <br />
            <em>Kiếm Hành</em>
          </h1>
        </div>
        {checking ? (
          <p role="status">Đang kiểm tra phiên đăng nhập…</p>
        ) : (
          <form onSubmit={submit}>
            <div className="login-tabs">
              <button
                type="button"
                disabled={busy}
                aria-pressed={!creating}
                onClick={() => switchMode(false)}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                disabled={busy}
                aria-pressed={creating}
                onClick={() => switchMode(true)}
              >
                Đăng ký
              </button>
            </div>
            <label htmlFor="account-name">Tên tài khoản</label>
            <div className="login-field">
              <UserRound />
              <input
                id="account-name"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                minLength={3}
                maxLength={24}
                pattern="[a-zA-Z0-9_]{3,24}"
                title="3–24 chữ cái không dấu, chữ số hoặc dấu gạch dưới"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  creating ? '3–24 ký tự, không dấu' : 'Nhập tên tài khoản'
                }
              />
            </div>
            <label htmlFor="login-password">Mật khẩu</label>
            <div className="login-field">
              <LockKeyhole />
              <input
                id="login-password"
                required
                minLength={10}
                maxLength={128}
                type={visible ? 'text' : 'password'}
                autoComplete={creating ? 'new-password' : 'current-password'}
                placeholder={creating ? 'Ít nhất 10 ký tự' : 'Nhập mật khẩu'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                onClick={() => setVisible(!visible)}
              >
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </div>
            {creating && (
              <>
                <label htmlFor="repeat-password">Nhập lại mật khẩu</label>
                <div className="login-field">
                  <LockKeyhole />
                  <input
                    id="repeat-password"
                    type={visible ? 'text' : 'password'}
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Xác nhận mật khẩu"
                    required
                    maxLength={128}
                  />
                </div>
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <button className="login-submit" disabled={busy}>
              {busy ? 'Đang xử lý…' : creating ? 'Tạo tài khoản' : 'Đăng nhập'}
              <ArrowRight size={19} />
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
