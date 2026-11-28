'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, ShieldCheck } from 'lucide-react';
import { ProctorSession, ProctorState } from '@/lib/proctor';
import { Button, Card, Notice } from '../ui';

const FLAG_AT = 3;

/**
 * Wraps the test rounds. `children` receives `flush`: call it before a round is submitted so the server sees every
 * queued test-rule event before it decides. Until the student passes the camera check and starts the proctored window, the questions are not
 * shown (and the server does not send them). While the window is active, leaving full screen or switching tab hides the test.
 */
export function ProctorGate({ attemptId, onStarted, children }: { attemptId: string; onStarted: () => void; children: (flush: () => Promise<void>) => React.ReactNode }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const sessionRef = useRef<ProctorSession | null>(null);
  const [state, setState] = useState<ProctorState>({ stage: 'idle', blocked: false, cameraOk: false, faces: 0, major: 0, minor: 0, warnings: [], error: null });
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const unsupported = useMemo(() => ProctorSession.unsupported(), []);

  if (!sessionRef.current) sessionRef.current = new ProctorSession(attemptId, setState);
  const session = sessionRef.current;
  useEffect(() => () => session.stop(), [session]);

  const flush = useCallback(() => session.flush(), [session]);
  const active = state.stage === 'active';

  const check = async () => { if (videoRef.current) { setBusy(true); await session.prepare(videoRef.current); setBusy(false); } };
  const begin = async () => { setBusy(true); const ok = await session.begin(); setBusy(false); if (ok) onStarted(); };

  const preview = (
    <video ref={videoRef} playsInline muted aria-label="Your camera preview, shown only to you"
      className={active
        ? 'fixed bottom-4 right-4 z-40 h-24 w-32 rounded-2xl border-2 border-line bg-black object-cover shadow-lg [transform:scaleX(-1)]'
        : `w-full max-w-sm rounded-2xl border border-line bg-black object-cover [transform:scaleX(-1)] ${state.stage === 'ready' || state.stage === 'preparing' ? '' : 'hidden'}`} />
  );

  // Every fresh page load needs a new camera check and start, even when the server already has an earlier session.
  if (!active && state.stage !== 'stopped') {
    const ready = state.stage === 'ready';
    const oneFace = state.faces === 1;
    return (
      <Card title={<span className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-brand" /> Before you start: proctored test window</span>}
        subtitle="Your camera video never leaves this device — only rule summaries are logged.">
        <div className="flex flex-col gap-4 text-sm">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-2xl border border-line bg-paper p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand">Window & Integrity Rules</p>
              <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-muted">
                <li>Runs in <b className="text-ink">full screen</b>; switching tabs or leaving full screen pauses the test and logs an event.</li>
                <li>Paste, right-click, and developer shortcuts are disabled during rounds.</li>
                <li>Three serious events withhold automatic proof — you can still finish and ask your TPO to review.</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-line bg-paper p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand">Privacy Guarantee</p>
              <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-muted">
                <li><b className="text-ink">On-device camera check:</b> checks 1 face &amp; no phone locally in your browser; zero video uploaded.</li>
                <li>In code editors, only numeric typing statistics are summarized — never keystrokes or AI-detector verdicts.</li>
                <li>Your full integrity record is visible to you on completion.</li>
              </ul>
            </div>
          </div>

          {unsupported && <Notice tone="warn">{unsupported}</Notice>}
          {state.error && <Notice tone="warn">{state.error}</Notice>}

          <div className="flex flex-col items-start gap-3">
            {preview}
            {ready && (
              <div className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${oneFace && state.cameraOk ? 'border-ink/20 bg-ink text-white' : 'border-red-600/50 bg-red-600/10 text-red-700'}`}>
                <Camera className="h-3.5 w-3.5" />
                {!state.cameraOk ? 'Camera is not sending video.' : state.faces === 0 ? 'No face found — center yourself in frame.' : state.faces > 1 ? 'Multiple faces detected — only you should be visible.' : 'Camera check passed: 1 face detected ✓'}
              </div>
            )}
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-line bg-paper p-3.5">
            <input type="checkbox" className="mt-0.5" checked={agreed} onChange={e => setAgreed(e.target.checked)} disabled={!!unsupported} />
            <span className="text-xs leading-relaxed">I agree to run the on-device camera check for this practice drive and follow the rules above. I can stop anytime by leaving the drive.</span>
          </label>

          <div className="flex flex-wrap gap-3">
            {!ready && <Button busy={busy || state.stage === 'preparing'} disabled={!agreed || !!unsupported} onClick={check}>{state.stage === 'preparing' ? 'Starting camera…' : 'Check my camera'}</Button>}
            {ready && <Button busy={busy} disabled={!(oneFace && state.cameraOk)} onClick={begin}>Start the test in full screen</Button>}
          </div>
        </div>
      </Card>
    );
  }

  if (!active) return null; // stopped

  const left = Math.max(0, FLAG_AT - state.major);
  return (
    <>
      {preview}
      <div className="fixed left-4 top-4 z-40 flex max-w-xs flex-col gap-2 text-xs">
        <div className="flex items-center gap-2 rounded-full border border-line bg-card px-3 py-1 shadow">
          <span className={`inline-block h-2 w-2 rounded-full ${state.cameraOk && state.faces === 1 ? 'bg-green-600' : 'bg-red-600'}`} />
          <span>{!state.cameraOk ? 'Camera stopped' : state.faces === 1 ? 'Proctoring on' : state.faces === 0 ? 'No face in view' : 'More than one face'}</span>
          <span className="text-muted">· {state.major} serious, {state.minor} minor</span>
        </div>
        {state.warnings.slice(-2).map(w => (
          <div key={w.id} role="alert" className={`rounded-xl border px-3 py-1.5 shadow ${w.severity === 'major' ? 'border-red-600 bg-red-600/10' : 'border-line bg-card'}`}>
            {w.label}{w.severity === 'major' ? (left > 0 ? `. ${left} more serious event${left === 1 ? '' : 's'} and this drive adds no proof.` : '. This drive will not add proof to your profile.') : '.'}
          </div>
        ))}
      </div>
      {state.blocked && (
        <div role="alertdialog" aria-modal="true" aria-label="Return to the test" className="fixed inset-0 z-50 flex items-center justify-center bg-paper p-6">
          <div className="max-w-md rounded-3xl border border-line bg-card p-8 text-center shadow-lg">
            <h2 className="font-display text-2xl font-semibold">The test is paused</h2>
            <p className="mt-2 text-sm text-muted">You left full screen or switched away. Return to full screen to resume seeing the questions.</p>
            <div className="mt-5"><Button onClick={() => session.returnToFullScreen()}>Return to full screen</Button></div>
          </div>
        </div>
      )}
      <div className={state.blocked ? 'invisible' : 'proctored select-none'} aria-hidden={state.blocked}>{children(flush)}</div>
    </>
  );
}
