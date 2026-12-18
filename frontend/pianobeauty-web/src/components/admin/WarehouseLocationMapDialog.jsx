import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import WarehouseFloorPlan from './WarehouseFloorPlan';

export default function WarehouseLocationMapDialog({ target, onClose, startAtLocation = false }) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) {
      dialog.showModal();
    }
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="warehouse-location-map-dialog"
      aria-labelledby={titleId}
      onClose={onClose}
    >
      <header className="warehouse-location-map-header">
        <div>
          <h3 id={titleId}>Sơ đồ kho</h3>
          <p>{target.label}</p>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current.close()}
          aria-label="Đóng sơ đồ kho"
        >
          <X
            size={20}
            aria-hidden="true"
          />
        </button>
      </header>
      <WarehouseFloorPlan
        targetLocation={target}
        startAtLocation={startAtLocation}
      />
    </dialog>
  );
}
