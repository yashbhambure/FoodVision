'use client';

import { getUseTta } from '@/services/inferencePreferences';

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { ArrowUpRight, ChevronDown, LoaderCircle, Play, ShieldCheck, Waypoints } from 'lucide-react';
import { SAMPLE_DISHES } from '@/components/upload/samples';
import { predictImage } from '@/services/api';
import type { ModelInfoResponse, PredictionResponse } from '@/types';
import styles from './pipeline.module.css';

function StageGraphic({ index, photo }: { index: number; photo: string }) {
  if (index === 0) return (
    <span className={styles.scan}>
      <img src={photo} alt="" width={64} height={64} />
      <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.5">
        <path d="M2 17V7Q2 2 7 2H17 M47 2H57Q62 2 62 7V17 M62 47V57Q62 62 57 62H47 M17 62H7Q2 62 2 57V47" />
      </svg>
    </span>
  );

  return (
    <svg viewBox="0 0 72 72" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
      {index === 1 && [2, 1, 0].map(i => (
        <g key={i} transform={`translate(0 ${i * 11})`} opacity={1 - i * .22}>
          <path d="M6 23 36 7 66 23 36 39Z" fill="var(--card-bg)" />
          <path d="M6 23 36 7 66 23 36 39Z" fill="currentColor" fillOpacity=".2" />
          <path d="M13.5 19 43.5 35M21 15 51 31M28.5 11 58.5 27M13.5 27 43.5 11M21 31 51 15M28.5 35 58.5 19" opacity=".6" strokeWidth="1" />
        </g>
      ))}
      {index === 2 && [43, 29, 17].map((width, i) => (
        <g key={i} transform={`translate(0 ${i * 17})`} fill="currentColor" stroke="none">
          <circle cx="10" cy="19" r="3" />
          <rect x="20" y="15" width="45" height="8" rx="3" opacity=".16" />
          <rect x="20" y="15" width={width} height="8" rx="3" opacity={1 - i * .24} />
        </g>
      ))}
      {index === 3 && <>
        <circle cx="36" cy="36" r="31" strokeDasharray="2 5" opacity=".6" />
        <ShieldCheck x={11} y={11} width={50} height={50} strokeWidth={1.5} fill="currentColor" fillOpacity=".14" />
      </>}
      {index === 4 && <>
        <circle cx="36" cy="36" r="24" strokeDasharray="3 4" opacity=".45" />
        <path d="M36 36 36 12M36 36 60 36M36 36 36 60M36 36 12 36" opacity=".65" />
        <circle cx="36" cy="36" r="9" fill="var(--card-bg)" />
        <circle cx="36" cy="36" r="9" fill="currentColor" fillOpacity=".2" />
        <circle cx="36" cy="12" r="4.5" fill="currentColor" />
        <circle cx="60" cy="36" r="4.5" fill="currentColor" />
        <circle cx="36" cy="60" r="4.5" fill="currentColor" />
        <circle cx="12" cy="36" r="4.5" fill="currentColor" />
      </>}
    </svg>
  );
}

const ACTION_LINKS = [
  { href: '/substitutions', label: 'Substitutions' },
  { href: '/nutrition', label: 'Nutrition' },
  { href: '/meal-planner', label: 'Meal planner' },
  { href: '/discovery', label: 'Discovery' },
  { href: '/dishes', label: 'My dishes' },
  { href: '/history', label: 'History' },
] as const;

function pipelineStages(model: ModelInfoResponse | null, result: PredictionResponse | null) {
  const threshold = Math.round((model?.low_confidence_threshold ?? .4) * 100) + '%';
  const shapes = result?.tensor_shapes;
  const features = shapes?.find(s => s.stage === 'Stage 4')?.shape
    ?? model?.stages?.find(s => s.stage_index === 4)?.output_shape ?? [1, 768, 7, 7];
  const reliability = result?.reliability;
  const calories = result?.calorie_info;
  const prepTime = result?.stage_timings_ms?.preprocess;
  const numClasses = model?.num_classes ?? 101;
  return [
    {
      name: 'Input & validation', short: 'Input', detail: 'JPEG · PNG · WebP',
      description: 'Validates file size (≤10 MB), magic bytes, and dimensions, fixes EXIF rotation, converts to RGB, and resizes/normalizes to 224 × 224.',
      label: 'Input tensor', value: (shapes?.[0]?.shape ?? [1, 3, 224, 224]).join(' × '),
      note: prepTime != null ? `${prepTime.toFixed(1)} ms to prepare` : 'Batch × channels × height × width',
    },
    {
      name: 'Vision & features', short: 'Vision', detail: 'ConvNeXt-Tiny',
      description: 'Four stages extract 768-D features used for dish classification, Grad-CAM explanations, visual similarity search, and custom dish matching.',
      label: 'Final feature tensor', value: features.join(' × '),
      note: result ? `${result.inference_time_ms.toFixed(1)} ms forward pass` : 'Supports segmentation & custom dishes',
    },
    {
      name: 'Prediction & trust', short: 'Predict', detail: `${numClasses} classes · 43 bins`,
      description: 'Softmax ranks the top 5 matching dishes, then checks historical test-set accuracy across 43 confidence bins and flags unfamiliar images.',
      label: 'Test set accuracy',
      value: reliability ? `${(reliability.empirical_accuracy * 100).toFixed(1)}%` : result ? 'Top 5 predictions' : '43 confidence bins',
      note: reliability ? `${reliability.sample_size.toLocaleString('en-US')} predictions in this bin` : 'Ranked by calibrated confidence',
    },
    {
      name: 'Portion & nutrition', short: 'Nutrition', detail: `${threshold} confidence gate`,
      description: `Below ${threshold} confidence, calories are withheld. Otherwise, FoodVision combines portion/volume cues, ingredients, and reference nutrition per serving.`,
      label: 'Estimated calories',
      value: !result ? `${threshold} minimum confidence` : result.is_low_confidence ? 'Withheld' : calories ? `${calories.calories} kcal` : 'Unavailable',
      note: !result ? 'USDA & ICMR-NIN references' : result.is_low_confidence ? 'Low prediction confidence' : calories?.serving ?? 'No reference serving',
    },
    {
      name: 'Insights & actions', short: 'Actions', detail: 'Plan · Swap · Track',
      description: 'Explore healthier substitutions, ask the AI food assistant, save custom recipes, log meals, generate meal plans, and track local history.',
      label: 'Explore FoodVision', value: '', note: '',
    },
  ];
}

export function InferencePipeline({ model }: { model: ModelInfoResponse | null }) {
  const id = useId();
  const [selected, setSelected] = useState(0);
  const [sample, setSample] = useState(SAMPLE_DISHES[0]);
  const [result, setResult] = useState<PredictionResponse | null>(null);
  const [status, setStatus] = useState<'idle' | 'running' | 'error'>('idle');
  const request = useRef<AbortController | null>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const running = status === 'running';
  const stages = pipelineStages(model, result);
  const stage = stages[selected];

  useEffect(() => () => request.current?.abort(), []);

  async function runSample() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 30000);
    setStatus('running');
    setResult(null);
    try {
      const image = await fetch(sample.imagePath, { signal: controller.signal });
      if (!image.ok) throw new Error('Sample unavailable');
      const file = new File([await image.blob()], sample.id + '.jpg', { type: 'image/jpeg' });
      const prediction = await predictImage(file, getUseTta(), controller.signal);
      if (!prediction.success || !prediction.top_predictions?.length || !Number.isFinite(prediction.inference_time_ms)) {
        throw new Error('Prediction unavailable');
      }
      setResult(prediction);
      setSelected(2);
      setStatus('idle');
    } catch {
      setStatus('error');
    } finally {
      window.clearTimeout(timeout);
      request.current = null;
    }
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = stages.length;
    const next = { ArrowLeft: (index + count - 1) % count, ArrowRight: (index + 1) % count,
      Home: 0, End: count - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setSelected(next);
    tabs.current[next]?.focus();
  }

  return (
    <section className={`app-panel ${styles.pipeline}`} aria-labelledby={id + '-title'}>
      <div className={styles.header}>
        <h2 id={id + '-title'}><Waypoints size={20} />Project workflow</h2>
        <div className={styles.actions}>
          <label className={styles.sample}>
            <img src={sample.imagePath} width={26} height={26} alt="" />
            <select aria-label="Sample photo" value={sample.id} disabled={running} onChange={event => {
              setSample(SAMPLE_DISHES[event.target.selectedIndex]);
              setResult(null);
              setSelected(0);
              setStatus('idle');
            }}>
              {SAMPLE_DISHES.map(dish => <option key={dish.id} value={dish.id}>{dish.name}</option>)}
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </label>
          <button type="button" className={styles.run} disabled={running} onClick={runSample}>
            {running ? <LoaderCircle size={16} /> : <Play size={14} fill="currentColor" />}
            {running ? 'Running…' : status === 'error' ? 'Retry' : result ? 'Run again' : 'Run sample'}
          </button>
        </div>
        <Link href={result ? `/analyzer?sample=${sample.id}` : '/analyzer'}>Open analyzer <ArrowUpRight size={15} /></Link>
      </div>

      <div className={styles.track} role="tablist" aria-label="Project workflow stages" aria-busy={running}>
        {stages.map(({ name, short, detail }, index) => (
          <button type="button" key={name} role="tab" id={id + index} aria-controls={id + '-panel'} aria-label={name}
            aria-selected={index === selected} tabIndex={index === selected ? 0 : -1}
            ref={el => { tabs.current[index] = el; }}
            onClick={() => setSelected(index)} onKeyDown={event => navigate(event, index)}>
            <span className={styles.visual} aria-hidden="true">
              <StageGraphic index={index} photo={sample.imagePath} />
            </span>
            <strong><span>{name}</span><span>{short}</span></strong>
            <small>{detail}</small>
          </button>
        ))}
      </div>

      <div className={styles.readout} role="tabpanel" id={id + '-panel'} aria-labelledby={id + selected} tabIndex={0}>
        <div>
          <h3><span>Step 0{selected + 1}</span> {stage.name}</h3>
          <p>{stage.description}</p>
        </div>
        {selected === 2 && result ? (
          <ol className={styles.ranking} aria-label="Predicted dishes">
            {result.top_predictions.map(item => (
              <li key={item.raw_class}>
                <span>{item.class_name}</span>
                <span aria-hidden="true"><i style={{ width: (item.confidence * 100) + '%' }} /></span>
                <span>{item.percentage}</span>
              </li>
            ))}
          </ol>
        ) : selected === 4 ? (
          <div className={styles.actionLinks}>
            <span>{stage.label}</span>
            <div>
              {ACTION_LINKS.map(link => (
                <Link key={link.href} href={link.href}>{link.label}</Link>
              ))}
            </div>
          </div>
        ) : (
          <div className={styles.output}>
            <span>{stage.label}</span><strong>{stage.value}</strong><span>{stage.note}</span>
          </div>
        )}
      </div>
      <div role="status" className={styles.status}>
        {running ? `Analyzing the ${sample.name.toLowerCase()} sample…` : status === 'error'
          ? 'Couldn’t analyze this sample. Check the local model service and retry. You can still explore each stage.'
          : result && <>
            <strong>{result.predicted_class}</strong> · {result.confidence_percentage} confidence
            {result.reliability && ` · ${(result.reliability.empirical_accuracy * 100).toFixed(1)}% bin accuracy (n=${result.reliability.sample_size.toLocaleString('en-US')})`}
            {result.stage_timings_ms && ` · ${result.stage_timings_ms.total.toFixed(1)} ms total`}
            {result.is_low_confidence && ' · Low confidence, calories withheld'}
            {result.unfamiliar?.is_unfamiliar && ' · Possibly unfamiliar dish'}
          </>}
      </div>
    </section>
  );
}
