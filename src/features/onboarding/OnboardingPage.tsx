import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { BackgroundBlobs } from '@/components/decor/BackgroundBlobs';
import { BouncingCellLoader } from '@/components/decor/BouncingCellLoader';
import { LiveSelly } from '@/components/mascot/LiveSelly';
import { Button } from '@/components/ui/Button';
import { Field, inputClass } from '@/components/ui/Field';
import { useAuth } from '@/auth/useAuth';
import { t } from '@/copy/id';
import { useProfile } from '@/db/hooks';
import { completeOnboarding } from '@/db/repo';
import { loadSample } from '@/db/seed';
import { celebrate } from '@/lib/celebrate';
import { requestPersistentStorage } from '@/lib/persist';

const STEPS = 4;

const firstName = (full: string | null) => (full?.split(/\s+/)[0] ?? '').slice(0, 24);

function Step({
  title,
  onSubmit,
  children,
}: {
  title: string;
  onSubmit?: () => void;
  children: ReactNode;
}) {
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit?.();
  };
  return (
    <form onSubmit={submit} className="grid gap-5">
      <div className="flex items-center gap-4">
        <LiveSelly size={88} className="shrink-0" />
        <h1 className="font-heading text-2xl">{title}</h1>
      </div>
      {children}
    </form>
  );
}

export function OnboardingPage() {
  const profile = useProfile();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const [step, setStep] = useState(0);
  const auth = useAuth();
  const [typedName, setTypedName] = useState<string | null>(null);
  // until she types, the nickname starts from her first name at Google (when she signed in with it)
  const name = typedName ?? firstName(auth.displayName);
  const setName = setTypedName;
  const [school, setSchool] = useState<'ITB' | 'other'>('ITB');
  const [otherSchool, setOtherSchool] = useState('');
  const [faculty, setFaculty] = useState('');
  const [major, setMajor] = useState('');
  const [wantsSample, setWantsSample] = useState(false);
  const [saving, setSaving] = useState(false);

  if (profile === undefined) return <BouncingCellLoader />;
  if (profile?.onboarded && !saving) return <Navigate to="/" replace />;

  const next = () => setStep((s) => s + 1);
  const choose = (sample: boolean) => {
    setWantsSample(sample);
    next();
  };

  async function finish() {
    setSaving(true);
    if (wantsSample) await loadSample();
    await completeOnboarding({
      nickname: name.trim(),
      university: school === 'ITB' ? 'ITB' : otherSchool.trim() || t.onboarding.schoolOther,
      faculty: faculty.trim() || undefined,
      major: major.trim() || undefined,
    });
    requestPersistentStorage();
    celebrate('onboarding', 'grape');
    navigate('/', { replace: true });
  }

  const steps = [
    <Step key="name" title={t.onboarding.nameTitle} onSubmit={() => name.trim() && next()}>
      <Field label={t.onboarding.nameLabel}>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t.onboarding.namePlaceholder}
          className={inputClass}
        />
      </Field>
      <Button type="submit" disabled={!name.trim()}>
        {t.common.next}
      </Button>
    </Step>,

    <Step key="school" title={t.onboarding.schoolTitle} onSubmit={next}>
      <fieldset className="flex flex-wrap gap-3">
        {(['ITB', 'other'] as const).map((value) => (
          <label key={value} className="relative">
            <input
              type="radio"
              name="school"
              checked={school === value}
              onChange={() => setSchool(value)}
              className="peer sr-only"
            />
            <span className="inline-flex rounded-full border-2 border-line bg-card px-5 py-2 font-heading peer-checked:bg-sunshine peer-checked:text-ink peer-checked:shadow-[3px_3px_0_0_var(--color-line)] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-line">
              {value === 'ITB' ? t.onboarding.schoolItb : t.onboarding.schoolOther}
            </span>
          </label>
        ))}
      </fieldset>
      {school === 'other' && (
        <Field label={t.onboarding.schoolOtherLabel}>
          <input
            value={otherSchool}
            onChange={(e) => setOtherSchool(e.target.value)}
            className={inputClass}
          />
        </Field>
      )}
      <Field label={`${t.onboarding.facultyLabel} ${t.common.optional}`}>
        <input
          value={faculty}
          onChange={(e) => setFaculty(e.target.value)}
          placeholder={t.onboarding.facultyPlaceholder}
          className={inputClass}
        />
      </Field>
      <Field
        label={`${t.onboarding.majorLabel} ${t.common.optional}`}
        hint={t.onboarding.schoolHint}
      >
        <input
          value={major}
          onChange={(e) => setMajor(e.target.value)}
          placeholder={t.onboarding.majorPlaceholder}
          className={inputClass}
        />
      </Field>
      <div className="flex gap-3">
        <Button type="submit">{t.common.next}</Button>
        <Button variant="ghost" onClick={next}>
          {t.common.skip}
        </Button>
      </div>
    </Step>,

    <Step key="sample" title={t.onboarding.sampleTitle}>
      <p className="text-muted">{t.onboarding.sampleBody}</p>
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => choose(true)}>{t.onboarding.sampleYes}</Button>
        <Button variant="secondary" onClick={() => choose(false)}>
          {t.onboarding.sampleNo}
        </Button>
      </div>
    </Step>,

    <Step key="done" title={t.onboarding.doneTitle} onSubmit={finish}>
      <p className="text-muted">{t.onboarding.doneBody}</p>
      <Button type="submit" disabled={saving}>
        {t.onboarding.doneButton}
      </Button>
    </Step>,
  ];

  return (
    <main className="relative grid min-h-dvh place-items-center px-4 py-10">
      <BackgroundBlobs />
      <div className="sticker relative z-10 w-full max-w-md rounded-card bg-card p-6">
        <p className="mb-4 text-sm text-muted" aria-live="polite">
          {t.onboarding.step(step + 1, STEPS)}
        </p>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -24 }}
            transition={{ duration: 0.18 }}
          >
            {steps[step]}
          </motion.div>
        </AnimatePresence>
      </div>
    </main>
  );
}
