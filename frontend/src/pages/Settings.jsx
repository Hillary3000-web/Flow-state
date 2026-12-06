import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { authAPI, errorMessage } from '../api';
import { Button, Card, CardHeader, Field, Input, PageHeader, SegmentedControl } from '../components/ui';
import { InstallCard } from '../components/InstallApp';
import { browserTimeZone } from '../lib/timezone';
import useAuthStore from '../stores/authStore';
import useFocusStore from '../stores/focusStore';
import useUIStore from '../stores/uiStore';

const THEMES = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

function ProfileForm() {
  const { user, fetchUser } = useAuthStore();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [saving, setSaving] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await authAPI.updateMe({ full_name: fullName.trim() });
      await fetchUser();
      toast.success('Profile saved');
    } catch (err) {
      toast.error(errorMessage(err, 'Could not save your profile'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-4 p-5">
      <Field label="Email" htmlFor="email">
        <Input id="email" value={user?.email || ''} disabled />
      </Field>
      <Field label="Full name" htmlFor="full_name">
        <Input
          id="full_name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          autoComplete="name"
          maxLength={255}
        />
      </Field>
      <Field label="Timezone" htmlFor="timezone" hint="Set automatically from this device. “Today” and daily totals follow it.">
        <Input id="timezone" value={browserTimeZone().replaceAll('_', ' ')} disabled />
      </Field>
      <Button type="submit" loading={saving}>
        Save changes
      </Button>
    </form>
  );
}

function PasswordForm() {
  const [form, setForm] = useState({ old_password: '', new_password: '' });
  const [saving, setSaving] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await authAPI.changePassword(form);
      setForm({ old_password: '', new_password: '' });
      toast.success('Password updated');
    } catch (err) {
      toast.error(errorMessage(err, 'Could not update your password'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-4 p-5">
      <Field label="Current password" htmlFor="old_password">
        <Input
          id="old_password"
          type="password"
          value={form.old_password}
          onChange={(e) => setForm({ ...form, old_password: e.target.value })}
          autoComplete="current-password"
          required
        />
      </Field>
      <Field label="New password" htmlFor="new_password" hint="8 to 72 characters.">
        <Input
          id="new_password"
          type="password"
          value={form.new_password}
          onChange={(e) => setForm({ ...form, new_password: e.target.value })}
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          required
        />
      </Field>
      <Button type="submit" loading={saving}>
        Update password
      </Button>
    </form>
  );
}

export default function Settings() {
  const navigate = useNavigate();
  const { theme, setTheme } = useUIStore();
  const userId = useAuthStore((s) => s.user?.id);
  const hasPassword = useAuthStore((s) => s.user?.has_password !== false);
  const logout = useAuthStore((s) => s.logout);

  const signOut = async () => {
    await useFocusStore.getState().finish(false, { quiet: true });
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="max-w-2xl">
      <PageHeader title="Settings" />

      <div className="space-y-6">
        <Card>
          <CardHeader title="Appearance" description="Saved to your account, so every device matches." />
          <div className="p-5">
            <SegmentedControl label="Theme" options={THEMES} value={theme} onChange={setTheme} />
          </div>
        </Card>

        <Card>
          <CardHeader title="Profile" />
          <ProfileForm key={userId ?? 'loading'} />
        </Card>

        <Card>
          <CardHeader title="Password" />
          {hasPassword ? (
            <PasswordForm />
          ) : (
            <p className="p-5 text-sm text-muted">
              You sign in with Google, so this account has no password. Manage sign-in from your Google account.
            </p>
          )}
        </Card>

        <InstallCard />

        <Card className="flex items-center justify-between gap-4 p-5">
          <div>
            <p className="text-sm font-medium text-fg">Product tour</p>
            <p className="text-[13px] text-muted">A 30-second walk through FlowState.</p>
          </div>
          <Button variant="secondary" onClick={() => import('../lib/tour').then(({ startTour }) => startTour())}>
            Replay tour
          </Button>
        </Card>

        <Card className="flex items-center justify-between gap-4 p-5">
          <div>
            <p className="text-sm font-medium text-fg">Sign out</p>
            <p className="text-[13px] text-muted">Sign out of FlowState on this device.</p>
          </div>
          <Button variant="secondary" onClick={signOut}>
            Sign out
          </Button>
        </Card>
      </div>
    </div>
  );
}
