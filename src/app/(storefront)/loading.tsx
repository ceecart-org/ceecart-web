export default function StorefrontLoading() {
  return (
    <main className="wrap" style={{ paddingTop: '24px', paddingBottom: '40px' }}>
      <div
        style={{
          height: '28px',
          width: '220px',
          borderRadius: '8px',
          background: '#e9efe9',
          marginBottom: '18px',
        }}
      />
      <div className="cc-products">
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            style={{
              background: '#fff',
              border: '1px solid var(--line)',
              borderRadius: '14px',
              overflow: 'hidden',
            }}
          >
            <div style={{ aspectRatio: '1', background: '#f1f5f1' }} />
            <div style={{ padding: '12px', display: 'grid', gap: '8px' }}>
              <div style={{ height: '14px', width: '80%', borderRadius: '6px', background: '#eef3ee' }} />
              <div style={{ height: '16px', width: '50%', borderRadius: '6px', background: '#e8eee8' }} />
              <div style={{ height: '36px', borderRadius: '10px', background: '#edf5ef' }} />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
