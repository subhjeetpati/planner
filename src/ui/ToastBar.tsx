import { hideToast, useToast } from '../lib/toast';

export function ToastBar() {
  const toast = useToast();
  return (
    <div className="toast-area" role="status">
      {toast && (
        <div className="toast" key={toast.id}>
          <span>{toast.message}</span>
          {toast.undo && (
            <button type="button" onClick={() => { hideToast(); toast.undo?.(); }}>Undo</button>
          )}
        </div>
      )}
    </div>
  );
}
