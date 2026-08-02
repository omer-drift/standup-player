import { X } from "lucide-react";

interface Props {
  onClose: () => void;
}

const SHORTCUTS: Array<[string, string]> = [
  ["→ / Space", "Next insight section / next person"],
  ["←", "Previous"],
  ["N / P", "Next / previous person (People phase)"],
  ["I", "Jump back to Insights"],
  ["S", "Remove current person from the standup"],
  ["T", "Toggle the speaker timer"],
  ["A", "Add / manage action items"],
  ["Alt + ↑ / ↓", "Reorder a focused person"],
  ["L", "Open load / paste dialog"],
  ["Enter", "Advance from last insight section into People"],
  ["?", "Toggle this cheatsheet"],
];

export function ShortcutsCheatsheet({ onClose }: Props) {
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts">
      <div className="modal__backdrop" onClick={onClose} />
      <div className="modal__panel modal__panel--narrow">
        <header className="modal__head">
          <h2>Keyboard shortcuts</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>
        <div className="modal__body">
          <table className="shortcuts">
            <tbody>
              {SHORTCUTS.map(([key, action]) => (
                <tr key={key}>
                  <td>
                    <kbd>{key}</kbd>
                  </td>
                  <td>{action}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
