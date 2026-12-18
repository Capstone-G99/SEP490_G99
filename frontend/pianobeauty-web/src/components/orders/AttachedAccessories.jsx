export default function AttachedAccessories({ items }) {
  if (!items.length) {
    return null;
  }

  return (
    <div style={{ fontSize: '11px', color: '#6d28d9', marginTop: '4px', fontWeight: 600 }}>
      <span>Phụ kiện đi kèm:</span>
      {items.map((item) => (
        <div key={item.displayKey}>
          {item.accessoryName || 'Phụ kiện'} × {item.quantity} {item.unit || 'cái'}
        </div>
      ))}
    </div>
  );
}
