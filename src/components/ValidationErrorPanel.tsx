import { useState } from "react";
import { AlertCircle, Check, Copy } from "lucide-react";
import { formatIssuesForClipboard, type ValidationIssue } from "../lib/validate";
import { copyText } from "../lib/clipboard";

interface Props {
  issues: ValidationIssue[];
  title: string;
  previewLimit?: number;
  className?: string;
}

export function ValidationErrorPanel({
  issues,
  title,
  previewLimit = 8,
  className = "modal__error",
}: Props) {
  const [copied, setCopied] = useState(false);
  const preview = issues.slice(0, previewLimit);
  const remaining = issues.length - preview.length;

  const copyAll = async () => {
    await copyText(formatIssuesForClipboard(issues));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className={className} role="alert">
      <AlertCircle size={18} aria-hidden />
      <div className="validation-error__body">
        <div className="validation-error__head">
          <strong>{title}</strong>
          <button
            type="button"
            className="btn btn--ghost validation-error__copy"
            onClick={() => void copyAll()}
            aria-label="Copy all validation errors"
          >
            {copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
            {copied ? "Copied" : "Copy all errors"}
          </button>
        </div>
        <ul>
          {preview.map((issue, i) => (
            <li key={i}>
              <code>{issue.path}</code> — {issue.message}
            </li>
          ))}
        </ul>
        {remaining > 0 && <span>…and {remaining} more.</span>}
      </div>
    </div>
  );
}
