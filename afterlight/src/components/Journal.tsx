/**
 * AFTERLIGHT — discovery journal.
 */

type JournalProps = {
  entries: Array<{ id: string; title: string; body: string; discoveredAt: number }>;
  onClose: () => void;
};

export const Journal = ({ entries, onClose }: JournalProps) => {
  return (
    <div className="al-journal">
      <div className="header">
        <h2 style={{ margin: 0, fontSize: 18, color: '#bfe3ff' }}>Discovery Journal</h2>
        <button
          className="al-btn"
          style={{ padding: '6px 12px', fontSize: 12 }}
          onClick={onClose}
        >
          Close
        </button>
      </div>
      <div className="list">
        {entries.length === 0 ? (
          <div className="al-empty">No discoveries yet. Explore the valley and speak to the companion.</div>
        ) : (
          entries
            .slice()
            .reverse()
            .map((e) => (
              <div key={e.id} className="entry">
                <div style={{ fontWeight: 700, color: '#60e6c8' }}>{e.title}</div>
                <div>{e.body}</div>
                <div className="when">
                  {new Date(e.discoveredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            ))
        )}
      </div>
      <div className="al-empty" style={{ marginTop: 8, fontSize: 11 }}>
        {entries.length} discovered this session
      </div>
    </div>
  );
};
