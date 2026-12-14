/**
 * Generic pillar session player.
 *
 * Pre-rating -> steps in order (breath rings via BreathSequence, moves via
 * TimedPrompt) -> post-rating -> one PillarLog entry written on completion.
 * The same step player serves all four sessions — Reset, Realign, Unlock,
 * Ground differ only in their data, never in how they're driven.
 */

import { useEffect, useState } from 'react';
import { ActivationRating } from './ActivationRating';
import { BreathSequence, TimedPrompt } from './PhasePrimer';
import { appendPillarLog } from '../storage/repository';
import type { PillarSession, PillarStep } from '../pillars/types';
import { primeVoice, setVoiceOn, speak, spokenDuration, voiceOn } from './voice';

/** What the voice coach says as a step starts. */
export function spokenStep(step: PillarStep): string {
  return step.type === 'move' ? `${step.title}. ${spokenDuration(step.seconds)}. ${step.cue}` : `${step.protocol.name} breathing. ${step.cycles} breaths.`;
}

type Phase = 'preRating' | 'steps' | 'postRating';

export interface PillarPlayerProps {
  session: PillarSession;
  onComplete: () => void;
}

export function PillarPlayer({ session, onComplete }: PillarPlayerProps) {
  const [phase, setPhase] = useState<Phase>('preRating');
  const [stepIndex, setStepIndex] = useState(0);
  const [preActivation, setPreActivation] = useState<number | undefined>();
  const [startedAt] = useState(() => Date.now());
  const [voice, setVoice] = useState(voiceOn);

  // Each step after the first is announced as it starts (the first is spoken from the tap that starts the session).
  useEffect(() => {
    const step = session.steps[stepIndex];
    if (phase === 'steps' && step && stepIndex > 0) speak(spokenStep(step));
    if (phase === 'postRating') speak('Done.');
  }, [phase, stepIndex, session.steps]);

  const advanceStep = () => {
    if (stepIndex + 1 >= session.steps.length) {
      setPhase('postRating');
    } else {
      setStepIndex((i) => i + 1);
    }
  };

  const finish = async (postActivation: number) => {
    await appendPillarLog({
      id: `pillar-${session.kind}-${startedAt}`,
      kind: session.kind,
      startedAt,
      completedAt: Date.now(),
      preActivation,
      postActivation,
    });
    onComplete();
  };

  if (phase === 'preRating') {
    return (
      <ActivationRating
        prompt="How keyed up do you feel right now?"
        onSelect={(v) => {
          setPreActivation(v);
          primeVoice(session.steps[0] ? spokenStep(session.steps[0]) : undefined);
          setPhase('steps');
        }}
      />
    );
  }

  if (phase === 'postRating') {
    return <ActivationRating prompt="And now?" onSelect={(v) => void finish(v)} />;
  }

  const step = session.steps[stepIndex];
  if (!step) return null;

  return (
    <div className="phase-screen">
      <div className="phase-screen__eyebrow">
        {session.name} · {stepIndex + 1} of {session.steps.length}
      </div>
      {/* Keyed by step: two breath steps in a row would otherwise share one
          BreathSequence instance, and the second would inherit the first's
          "already completed" flag and never advance. */}
      {step.type === 'breath' ? (
        <BreathSequence key={stepIndex} protocol={step.protocol} cycles={step.cycles} onComplete={advanceStep} />
      ) : (
        <TimedPrompt key={stepIndex} seconds={step.seconds} title={step.title} lines={[step.cue]} onComplete={advanceStep} />
      )}
      <button
        className="interval__voice"
        aria-pressed={voice}
        onClick={() => {
          setVoiceOn(!voice);
          setVoice(!voice);
        }}
      >
        <i aria-hidden="true" /> Voice coach {voice ? 'on' : 'off'}
      </button>
    </div>
  );
}
