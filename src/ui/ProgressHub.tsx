/**
 * Progress — "is it working?" One card per question, each with a live
 * status and how often it's worth checking, so nobody has to guess which
 * screen answers what.
 */

import { useEffect, useState } from 'react';
import { asymmetryReport, overallGap } from '../engine/asymmetry';
import { buildRoadmap, currentWeekIndex, daysUntil } from '../engine/roadmap';
import { alignmentSummary, type AlignmentSummary } from '../posture/describe';
import {
  getActiveBlock,
  getBalanceSets,
  getConditioningLogs,
  getIntimacyLogs,
  getBlockHistory,
  getBodyMetrics,
  getPhysiqueLogs,
  getPostureLogs,
} from '../storage/repository';
import type { ConditioningLog, PillarKind, UserProfile } from '../engine/types';
import { clockText, max30Logs, MAX30_START, MAX30_TOTAL, maxOutTrends, nextMax30 } from '../programs/max30';
import { parseYmd } from '../programs/digDeeper';
import { COLLECTIONS, ddLiftTrends, ddRoadmap, ymd } from '../programs/digDeeper';
import type { ProgramState } from '../state/program';
import { goalProgress } from '../engine/goals';
import { cardioMinutesThisWeek, WEEKLY_CARDIO_TARGET_MIN } from '../engine/cardio';
import { controlScore, erectionScore, intimacyDue, type IntimacyLog } from '../engine/intimacy';
import { TrendChart } from './charts/TrendChart';
import { describeGap } from './Asymmetry';
import { VolumeReadout } from './VolumeReadout';

export interface ProgressHubProps {
  profile: UserProfile;
  /** Dig Deeper's plan, when it's the lifting program. */
  program?: ProgramState;
  onOpenRoadmap: () => void;
  onOpenProgress: () => void;
  onOpenPhysique: () => void;
  onNewPhysique: () => void;
  onOpenPosture: () => void;
  onOpenAsymmetry: () => void;
  onOpenPillar: (kind: PillarKind) => void;
  onOpenConditioning: () => void;
  onOpenIntimacy: () => void;
}

interface Status {
  plan?: string;
  body?: string;
  physique?: string;
  alignment?: AlignmentSummary;
  balance?: string;
  cardioMinutes?: number;
  conditioning?: ConditioningLog[];
  intimacy?: IntimacyLog[];
}

const DAY = 86_400_000;

function HubCard(props: { title: string; status: string; tells: string; check: string; onClick: () => void }) {
  return (
    <button className="hub-card" onClick={props.onClick}>
      <div className="hub-card__head">
        <span className="hub-card__title">{props.title}</span>
        <span className="hub-card__meta">›</span>
      </div>
      <div className="hub-card__status">{props.status}</div>
      <div className="hub-card__body">{props.tells}</div>
      <div className="hub-card__when">
        <strong>Check:</strong> {props.check}
      </div>
    </button>
  );
}

export function ProgressHub(props: ProgressHubProps) {
  const [status, setStatus] = useState<Status>({});

  useEffect(() => {
    void (async () => {
      const now = Date.now();
      const [history, active, metrics, physique, posture, sets, conditioning, intimacy] = await Promise.all([
        getBlockHistory(),
        getActiveBlock(),
        getBodyMetrics(),
        getPhysiqueLogs(),
        getPostureLogs(),
        getBalanceSets(),
        getConditioningLogs(),
        getIntimacyLogs(),
      ]);
      const weeks = buildRoadmap(history[0]?.startedAt ?? active?.startedAt ?? now);
      const i = currentWeekIndex(weeks, now);
      const week = weeks[i]!;
      const phase = week.phase === 'build' ? 'Build' : week.phase === 'deload' ? 'Deload' : 'Retest';

      const waists = metrics.filter((m) => m.measurements?.waist !== undefined);
      const weights = metrics.filter((m) => m.weight !== undefined);
      const change = (xs: number[], unit: string) => {
        if (xs.length < 2) return undefined;
        const d = Math.round((xs.at(-1)! - xs[0]!) * 10) / 10;
        return `${d > 0 ? '+' : ''}${d}${unit.startsWith('%') ? '' : ' '}${unit}`;
      };
      const waistChange = change(waists.map((m) => m.measurements!.waist!), 'in waist');
      const weightChange = change(weights.map((m) => m.weight!), 'lb');
      const fatChange = change(metrics.filter((m) => m.bodyFatPct !== undefined).map((m) => m.bodyFatPct!), '% body fat');
      const body =
        waistChange || weightChange || fatChange
          ? [waistChange, weightChange, fatChange].filter(Boolean).join(' · ') + ' since you started'
          : weights.length || waists.length
            ? 'One check-in so far — the trend starts next week'
            : 'No weigh-ins yet';

      const lastPhoto = physique.at(-1);
      const unilateral = asymmetryReport(sets);

      const goal = goalProgress(metrics, props.profile, now)?.weight;
      const goalWord = goal && goal.status !== 'start' ? ` · ${goal.status === 'hit' ? 'Weight goal hit' : goal.status === 'on-track' ? 'On track' : goal.status === 'ahead' ? 'Ahead of goal' : 'Behind goal'}` : '';
      const dd = props.program?.active ? props.program : undefined;
      const ddWeeks = dd ? ddRoadmap(dd.settings.startDate) : undefined;
      const ddWeek = ddWeeks ? ddWeeks.find((w) => ymd(new Date(now)) >= w.start && ymd(new Date(now)) <= w.end) ?? ddWeeks[0]! : undefined;
      setStatus({
        plan: ddWeek
          ? `Dig Deeper week ${ddWeek.week} of 12 · ${COLLECTIONS[ddWeek.collection].name}${goalWord}`
          : `Week ${Math.min(i + 1, 12)} of 12 · ${phase} · ${daysUntil(weeks.at(-1)!.start, now)} days to retest${goalWord}`,
        body,
        physique: lastPhoto ? `Last photos ${Math.floor((now - lastPhoto.at) / DAY)} days ago` : 'No photos yet',
        alignment: alignmentSummary(posture, now),
        balance: unilateral.length ? describeGap(overallGap(unilateral)) : 'No one-sided lifts logged yet',
        cardioMinutes: cardioMinutesThisWeek(conditioning, now),
        conditioning,
        intimacy,
      });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="phase-screen hub">
      <div className="phase-screen__eyebrow">Progress</div>
      <p className="hub__intro">Is it working? Each card answers one question — and says how often it’s worth checking.</p>

      <HubCard
        title="Q4 plan"
        status={status.plan ?? '…'}
        tells={props.program?.active ? 'Where you are in Dig Deeper’s 12 weeks, your Dec 31 goals, and the holidays coming up.' : 'Where you are in the 12 weeks: build weeks, deloads, holidays, retest.'}
        check="Glance at it weekly."
        onClick={props.onOpenRoadmap}
      />
      <HubCard
        title="Strength & body"
        status={status.body ?? '…'}
        tells="Your lift strength trends, plus weight and waist. Waist shrinking while lifts hold or rise = fat loss with muscle kept."
        check="Weekly, right after the Today check-in."
        onClick={props.onOpenProgress}
      />
      <HubCard
        title="Physique photos"
        status={status.physique ?? '…'}
        tells="Front, side and rear photos with a before/after slider — the change the mirror hides week to week."
        check="Monthly. Same spot, same light, mornings."
        onClick={status.physique === 'No photos yet' ? props.onNewPhysique : props.onOpenPhysique}
      />

      {props.program?.active ? (
        <DigDeeperCard program={props.program} onOpen={props.onOpenRoadmap} />
      ) : (
        <section className="hub__group">
          <VolumeReadout />
          <p className="hub__caption">
            Hard sets per muscle this week. 10–20 is the growth zone; under 10 means that muscle is falling behind. Check weekly.
          </p>
        </section>
      )}

      {status.cardioMinutes !== undefined && (
        <button className="hub-card" onClick={props.onOpenConditioning}>
          <div className="hub-card__head">
            <span className="hub-card__title">Cardio & blood flow</span>
            <span className="hub-card__meta">›</span>
          </div>
          <div className="hub-card__status">
            {status.cardioMinutes} of {WEEKLY_CARDIO_TARGET_MIN} min this week
          </div>
          <div className="cardio-meter" role="img" aria-label={`${status.cardioMinutes} of ${WEEKLY_CARDIO_TARGET_MIN} minutes`}>
            <i style={{ width: `${Math.min(100, (status.cardioMinutes / WEEKLY_CARDIO_TARGET_MIN) * 100)}%` }} />
          </div>
          <div className="hub-card__body">
            Blood flow drives erections. In studies, about 160 min a week of moderate-to-hard cardio improved them over 6
            months. Stairs, rope, walks, runs, Insanity and Dig Deeper cardio all count.
          </div>
          <div className="hub-card__when">
            <strong>Check:</strong> Mid-week. Short? A brisk 20-minute walk closes the gap. Tap to log one.
          </div>
        </button>
      )}
      {status.conditioning && <Max30Card logs={status.conditioning} />}
      <IntimacyCard logs={status.intimacy} onOpen={props.onOpenIntimacy} />
      <HubCard
        title="Posture"
        status={status.alignment ? status.alignment.headline : 'No scan yet — take one to see which side is off'}
        tells="A camera scan measures hip and shoulder tilt. Watch the trend, not one reading."
        check="Every 2–4 weeks, same spot and stance each time."
        onClick={props.onOpenPosture}
      />
      {status.alignment && status.alignment.side !== 'level' && (
        <button className="btn btn--text" onClick={() => props.onOpenPillar('realign')}>
          Do the Realign routine for this ›
        </button>
      )}
      <HubCard
        title="Left / right balance"
        status={status.balance ?? '…'}
        tells="Built automatically from your one-sided lifts. A gap over 10% means the weaker side gets its sets first."
        check="Monthly — nothing to do but log your sets."
        onClick={props.onOpenAsymmetry}
      />
    </div>
  );
}

/** Dig Deeper's scoreboard: workouts logged, consistency, and the weights going up. */
function DigDeeperCard({ program, onOpen }: { program: ProgramState; onOpen: () => void }) {
  const { plan } = program;
  const trends = ddLiftTrends(program.logs).slice(0, 5);
  return (
    <button className="hub-card" onClick={onOpen}>
      <div className="hub-card__head">
        <span className="hub-card__title">Dig Deeper</span>
        <span className="hub-card__meta">›</span>
      </div>
      <div className="hub-card__status">
        {plan.done} of {plan.total} workouts logged
        {plan.consistency !== undefined ? ` · ${plan.consistency}% consistency` : ''}
      </div>
      {trends.length > 0 ? (
        <ul className="dd-trends">
          {trends.map((t) => (
            <li key={t.exercise} className="dd-trends__row">
              <span>{t.exercise}</span>
              <span data-numeric>{t.times > 1 ? `${t.first} → ${t.latest} lb` : `${t.latest} lb`}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="hub-card__body">Log weights when you save a workout and your top weight per exercise shows up here.</div>
      )}
      <div className="hub-card__when">
        <strong>Check:</strong> Weekly. The weights should creep up inside each 4-week collection.
      </div>
    </button>
  );
}

/** The private check-in: due prompt, last scores, and the trend once there are two. */
function IntimacyCard({ logs, onOpen }: { logs?: IntimacyLog[]; onOpen: () => void }) {
  if (!logs) return null;
  const last = logs.at(-1);
  const due = intimacyDue(logs, Date.now());
  const points = logs.flatMap((l) => {
    const score = erectionScore(l);
    return score === undefined ? [] : [{ at: l.at, value: score }];
  });
  const lastErection = last ? erectionScore(last) : undefined;
  const lastControl = last ? controlScore(last) : undefined;
  return (
    <div className="hub-card hub-card--static">
      <button className="hub-card__head hub-card__head--button" onClick={onOpen}>
        <span className="hub-card__title">Private check-in</span>
        <span className="hub-card__meta">{due ? 'Due · 2 min ›' : 'Take again ›'}</span>
      </button>
      <div className="hub-card__status">
        {last
          ? `Last ${new Date(last.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}: erections ${lastErection ?? '—'}/20 · control ${lastControl ?? '—'}/5`
          : 'Not taken yet'}
      </div>
      {points.length >= 2 && <TrendChart title="Erection score" points={points} unit="/20" />}
      <div className="hub-card__body">Five private questions on erections and control — the way to see whether all this training is working.</div>
      <div className="hub-card__when">
        <strong>Check:</strong> Monthly. Stored only on this phone.
      </div>
    </div>
  );
}

/** INSANITY MAX:30: how far through the 40 workouts, and whether the Max Out times are climbing. */
function Max30Card({ logs }: { logs: ConditioningLog[] }) {
  const start = parseYmd(MAX30_START).getTime();
  const done = max30Logs(logs, start).length;
  const next = nextMax30(logs, start);
  const trends = maxOutTrends(logs).slice(0, 5);
  return (
    <div className="hub-card hub-card--static">
      <div className="hub-card__head">
        <span className="hub-card__title">Insanity MAX:30</span>
      </div>
      <div className="hub-card__status">
        {done} of {MAX30_TOTAL} workouts{next ? ` · next: ${next.title}` : ' · complete'}
      </div>
      {trends.length > 0 ? (
        <ul className="dd-trends">
          {trends.map((t) => (
            <li key={t.title} className="dd-trends__row">
              <span>{t.title}</span>
              <span data-numeric>{t.times > 1 ? `${clockText(t.first)} → ${clockText(t.latest)}` : clockText(t.latest)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="hub-card__body">Your Max Out time per workout shows here — it should climb each time a workout comes round.</div>
      )}
      <div className="hub-card__when">
        <strong>Check:</strong> Weekly. Three a week alongside Dig Deeper: Monday and Wednesday nights off, plus Saturday.
      </div>
    </div>
  );
}
