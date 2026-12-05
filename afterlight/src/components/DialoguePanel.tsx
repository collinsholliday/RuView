/**
 * AFTERLIGHT — dialogue panel (local authored companion).
 */

import type { DialogueNode } from '../playcanvas/dialogue';

type DialoguePanelProps = {
  node: DialogueNode;
  onChoice: (choiceId: string) => void;
  onClose: () => void;
  history: string[];
};

export const DialoguePanel = ({
  node,
  onChoice,
  onClose,
  history,
}: DialoguePanelProps) => {
  const choices = node.choices ?? [];
  const visited = history.length ? ` · ${history.length} spoken this session` : '';

  return (
    <div className="al-dialogue">
      <div className="card">
        <div className="name">Companion{visited}</div>
        <div className="text">{node.text}</div>
        {choices.length > 0 ? (
          <div className="choices">
            {choices.map((c, i) => (
              <button
                key={c.id}
                className="al-choice"
                onClick={() => onChoice(c.id)}
              >
                <span className="key">{String.fromCharCode(65 + i)}</span>
                {c.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="continue">
            No further replies.{' '}
            <span
              role="button"
              onClick={onClose}
              className="al-btn"
              style={{
                padding: 0,
                background: 'none',
                border: 'none',
                color: '#60e6c8',
                cursor: 'pointer',
                textDecoration: 'underline',
                fontSize: 'inherit',
              }}
            >
              Close
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
