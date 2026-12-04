import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { errorMessage } from '../api';
import AuthOptions from '../components/auth/AuthOptions';
import AuthLayout, { FormError } from '../components/layout/AuthLayout';
import useSlowNotice from '../hooks/useSlowNotice';
import { Button, Field, Input } from '../components/ui';
import useAuthStore from '../stores/authStore';

const FIELDS = [
  { key: 'full_name', label: 'Full name', type: 'text', autoComplete: 'name' },
  { key: 'username', label: 'Username', type: 'text', autoComplete: 'username', required: true },
  { key: 'email', label: 'Email', type: 'email', autoComplete: 'email', required: true },
  {
    key: 'password',
    label: 'Password',
    type: 'password',
    autoComplete: 'new-password',
    required: true,
    minLength: 8,
    maxLength: 72,
    hint: '8 to 72 characters.',
  },
];

export default function Register() {
  const register = useAuthStore((s) => s.register);
  const navigate = useNavigate();
  const [form, setForm] = useState({ full_name: '', username: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const slow = useSlowNotice(loading);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register({
        full_name: form.full_name.trim(),
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      navigate('/today', { replace: true });
    } catch (err) {
      setError(
        err.response?.status === 409
          ? 'An account with that email or username already exists.'
          : errorMessage(err, 'Could not create your account.'),
      );
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Free, and takes less than a minute."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-brand-text hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <FormError>{error}</FormError>
      <AuthOptions mode="signup" onError={setError}>
        <form onSubmit={submit} className="space-y-4">
          {FIELDS.map(({ key, label, hint, ...input }) => (
            <Field key={key} label={label} htmlFor={key} hint={hint}>
              <Input
                id={key}
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                {...input}
              />
            </Field>
          ))}
          <Button type="submit" loading={loading} className="w-full">
            Create account
          </Button>
          {slow && (
            <p className="text-center text-xs text-muted">The server is starting up. This can take up to a minute.</p>
          )}
        </form>
      </AuthOptions>
    </AuthLayout>
  );
}
