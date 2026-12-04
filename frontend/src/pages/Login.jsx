import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { errorMessage } from '../api';
import AuthOptions from '../components/auth/AuthOptions';
import AuthLayout, { FormError } from '../components/layout/AuthLayout';
import useSlowNotice from '../hooks/useSlowNotice';
import { Button, Field, Input } from '../components/ui';
import useAuthStore from '../stores/authStore';

export default function Login() {
  const login = useAuthStore((s) => s.login);
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const slow = useSlowNotice(loading);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login({ email: form.email.trim(), password: form.password });
      navigate('/today', { replace: true });
    } catch (err) {
      setError(err.response?.status === 401 ? 'Incorrect email or password.' : errorMessage(err));
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Sign in"
      subtitle="Welcome back."
      footer={
        <>
          New to FlowState?{' '}
          <Link to="/register" className="font-medium text-brand-text hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <FormError>{error}</FormError>
      <AuthOptions mode="signin" onError={setError}>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Email" htmlFor="email">
            <Input
              id="email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              autoComplete="email"
              required
            />
          </Field>
          <Field label="Password" htmlFor="password">
            <Input
              id="password"
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              autoComplete="current-password"
              required
            />
          </Field>
          <Button type="submit" loading={loading} className="w-full">
            Sign in
          </Button>
          {slow && (
            <p className="text-center text-xs text-muted">The server is starting up. This can take up to a minute.</p>
          )}
        </form>
      </AuthOptions>
    </AuthLayout>
  );
}
