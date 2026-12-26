/**
 * Author: David Ralph
 * Tools: Anthropic. (2026). Claude (Opus 5.5) [LLM]. https://claude.ai
 * Note: AI utilised for logic scaffolding and structural prototyping.
 * Final implementation, refactoring, and debugging performed by the author.
 */
/** @jsxImportSource preact */
import { useEffect, useState } from 'preact/hooks';
import { size } from '../format.js';
import { Report } from './Report.jsx';

const MAX_BYTES = 4_500_000;

function useSeconds(since) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!since) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [since]);

  return since ? Math.max(0, Math.round((now - since) / 1000)) : 0;
}

function App() {
  const [job, setJob] = useState({});
  const busy = job.phase === 'busy';
  const seconds = useSeconds(busy && job.started);

  async function analyze(file) {
    if (busy || !file) return;

    if (file.size > MAX_BYTES) {
      return setJob({ error: `${file.name} is ${size(file.size)}. Choose a file up to 4.5 MB.` });
    }

    const started = Date.now();
    setJob({ phase: 'busy', file, started });

    try {
      const response = await fetch(`${API_URL}?filename=${encodeURIComponent(file.name)}`, {
        method: 'POST',
        headers: { 'content-type': 'application/octet-stream' },
        body: file,
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          result.error ?? `The analysis service returned an error (${response.status}). Try again.`,
        );
      }

      setJob({
        phase: 'done',
        file,
        started,
        result,
        seconds: Math.round((Date.now() - started) / 1000),
      });
    } catch (err) {
      const error =
        err instanceof TypeError
          ? "Couldn't reach the analysis service. Check your connection and try again."
          : err.message;
      setJob({ file, error });
    }
  }

  const status =
    job.error ??
    (busy
      ? `Analysing, ${seconds} s. Long documents and audio can take a few minutes.`
      : job.result && `Analysed in ${job.seconds} s.`);

  return (
    <>
      <label
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          analyze(event.dataTransfer.files[0]);
        }}
      >
        <input
          type="file"
          onChange={(event) => {
            analyze(event.currentTarget.files[0]);
            event.currentTarget.value = '';
          }}
        />
        <strong>{job.file?.name ?? 'Drop a file here or choose one'}</strong>
        <span>
          {!job.file
            ? 'Up to 4.5 MB'
            : busy
              ? size(job.file.size)
              : `${size(job.file.size)}. Drop or choose another file to analyse it.`}
        </span>
      </label>

      <p role="status" aria-live="polite">
        {status}
      </p>
      {job.result && <Report key={job.started} result={job.result} />}
    </>
  );
}

export { App };
