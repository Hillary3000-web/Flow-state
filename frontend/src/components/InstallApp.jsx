import { useState } from 'react';
import toast from 'react-hot-toast';
import { LuDownload, LuShare, LuSmartphone, LuSquarePlus, LuX } from 'react-icons/lu';
import { needsTour } from '../lib/onboarding';
import { isIOS, promptInstall, useInstallStore } from '../lib/pwa';
import useAuthStore from '../stores/authStore';
import { Button, Card } from './ui';

const DISMISSED = 'flowstate:install-banner-dismissed';

async function install() {
  if (await promptInstall()) toast.success('FlowState is installed');
}

/** How to install on iPhone and iPad, where Safari has no install prompt. */
function IOSSteps() {
  return (
    <>
      Tap <LuShare className="inline align-[-2px]" aria-label="Share" /> Share, then{' '}
      <LuSquarePlus className="inline align-[-2px]" aria-hidden="true" /> <b className="font-medium">Add to Home Screen</b>.
    </>
  );
}

/**
 * A one-time, dismissible suggestion to install the app, on phones only, once the
 * product tour is out of the way. Shown only where installing is possible.
 */
export function InstallBanner() {
  const { installPrompt, installed } = useInstallStore();
  const user = useAuthStore((s) => s.user);
  const [dismissed, setDismissed] = useState(() => !!localStorage.getItem(DISMISSED));

  if (installed || dismissed || !user || needsTour(user) || !(installPrompt || isIOS())) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISSED, '1');
    setDismissed(true);
  };

  return (
    <div className="mb-6 flex items-start gap-3 rounded-xl border border-line bg-surface p-4 md:hidden">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-subtle text-brand-text">
        <LuSmartphone size={18} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-fg">Get the FlowState app</p>
        <p className="mt-0.5 text-[13px] text-muted">
          {installPrompt ? 'Add it to your home screen. It opens full screen, like any other app.' : <IOSSteps />}
        </p>
        {installPrompt && (
          <Button size="sm" className="mt-3" onClick={install}>
            <LuDownload size={15} /> Install
          </Button>
        )}
      </div>
      <button
        onClick={dismiss}
        aria-label="Dismiss"
        className="-m-1 rounded-md p-1 text-muted transition-colors hover:bg-hover hover:text-fg"
      >
        <LuX size={16} />
      </button>
    </div>
  );
}

/** The Settings card: install, how to install, or that it's already installed. */
export function InstallCard() {
  const { installPrompt, installed } = useInstallStore();

  let description;
  let action = null;
  if (installed) {
    description = 'FlowState is installed on this device.';
  } else if (installPrompt) {
    description = 'Add FlowState to your home screen or desktop. It opens in its own window, like any other app.';
    action = (
      <Button variant="secondary" onClick={install}>
        <LuDownload size={16} /> Install
      </Button>
    );
  } else if (isIOS()) {
    description = <IOSSteps />;
  } else {
    description = 'Open FlowState in Chrome on Android, or Safari on iPhone, to add it to your home screen.';
  }

  return (
    <Card className="flex items-center justify-between gap-4 p-5">
      <div>
        <p className="text-sm font-medium text-fg">Install the app</p>
        <p className="text-[13px] text-muted">{description}</p>
      </div>
      {action}
    </Card>
  );
}
