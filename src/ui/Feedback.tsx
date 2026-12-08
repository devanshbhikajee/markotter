import s from './App.module.css';

/** A visual acknowledgement, never a modal: input and focus remain with the tool. */
export function Feedback({ message, noticeId }: { message: string; noticeId: number }) {
  const copied = /copied/i.test(message);
  return (
    <div className={s.feedback} role="status" aria-live="polite" aria-atomic="true">
      {message && (
        <div key={noticeId} className={`${s.toast} ${copied ? s.copyToast : s.noticeToast}`}>
          {copied && (
            <img className={s.toastOtter} src="/brand/peek.webp" width="82" height="64" alt="" />
          )}
          {copied && (
            <svg
              className={s.toastCheck}
              width="42"
              height="42"
              viewBox="0 0 42 42"
              aria-hidden="true"
            >
              <circle cx="21" cy="21" r="19" />
              <path d="m12 21 6 6 12-12" pathLength="1" />
            </svg>
          )}
          <span>{message}</span>
        </div>
      )}
    </div>
  );
}
