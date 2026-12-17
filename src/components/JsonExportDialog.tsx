import { useEffect, useRef, useState } from 'react';
import { downloadJsonFile } from '../utils/jsonExport';

interface JsonExportDialogProps {
  filename: string;
  json: string;
  onClose: () => void;
}

export function JsonExportDialog({ filename, json, onClose }: JsonExportDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const jsonRef = useRef<HTMLTextAreaElement>(null);
  const [status, setStatus] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  const copyJson = async () => {
    try {
      await navigator.clipboard.writeText(json);
      setStatus('JSON copied.');
    } catch {
      jsonRef.current?.focus();
      jsonRef.current?.select();
      setStatus('Clipboard access is unavailable. The JSON is selected for manual copying.');
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog modal-dialog--wide json-export-dialog"
      aria-labelledby="json-export-title"
      onClose={onClose}
    >
      <header className="modal-header">
        <h2 id="json-export-title">Exported JSON</h2>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => dialogRef.current?.close()}>
          Close
        </button>
      </header>
      <div className="modal-form">
        <textarea
          ref={jsonRef}
          className="form-textarea form-textarea--code json-export-text"
          aria-label="Template JSON"
          value={json}
          readOnly
          wrap="off"
          spellCheck={false}
        />
        <div className="modal-footer">
          <button type="button" className="btn btn--secondary" onClick={() => downloadJsonFile(json, filename)}>
            Download JSON
          </button>
          <button type="button" className="btn btn--primary" onClick={() => void copyJson()}>
            Copy JSON
          </button>
        </div>
        {status && <p className="pane__subtitle" role="status">{status}</p>}
      </div>
    </dialog>
  );
}
