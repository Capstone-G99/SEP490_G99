const fs = require('fs');
const file = 'd:/SEP490_G99/SEP490_G99/frontend/pianobeauty-web/src/pages/admin/ReceivingRecordDetail.jsx';
let content = fs.readFileSync(file, 'utf8');

// Update saveContainer
const saveContainerRegex = /const saveContainer = async \(event\) => \{[\s\S]*?\} catch \(cause\) \{/;
content = content.replace(saveContainerRegex, 
`const saveContainer = async (event) => {
    event.preventDefault();
    const containerName = containerDraft.containerName.trim();
    const selectedItems = containerDraft.items;

    if (!containerName) return setError("Vui lòng nhập mã hoặc tên container.");
    if (selectedItems.length === 0) return setError("Vui lòng nhập ít nhất một sản phẩm.");
    if (selectedItems.some((item) => !item.locationId)) return setError("Vui lòng chọn vị trí lưu kho cho tất cả sản phẩm.");

    const duplicated = (detail?.quantityEntries || []).some(
      (entry) => normalize(entry.containerName) === normalize(containerName)
    );
    if (duplicated) return setError(\`Container "\${containerName}" đã tồn tại. Vui lòng sửa container hiện có hoặc dùng mã khác.\`);

    setLoading(true);
    setError("");
    setSuccessMessage("");
    try {
      // Group items by batchItemId
      const grouped = selectedItems.reduce((acc, item) => {
        if (!acc[item.batchItemId]) acc[item.batchItemId] = [];
        acc[item.batchItemId].push(item);
        return acc;
      }, {});

      for (const batchItemId of Object.keys(grouped)) {
        const groupItems = grouped[batchItemId];
        const payloadItems = groupItems.map(item => ({
          serialNumber: item.serialNumber || null,
          year: item.year ? Number(item.year) : null,
          origin: item.origin || null
        }));

        await receivingService.addQuantityEntry(receivingRecordId, {
          batchItemId: Number(batchItemId),
          instrumentTypeId: null,
          modelId: null,
          instrumentName: null,
          containerName,
          quantity: groupItems.length,
          items: payloadItems,
          receivedAt: containerDraft.receivedAt
            ? new Date(containerDraft.receivedAt).toISOString()
            : null,
          notes: containerDraft.notes.trim() || null,
          locationId: Number(groupItems[0].locationId),
        });
      }
`);

// Update table UI inside modal
const tableRegex = /<div className="sbm-container-item-editor">[\s\S]*?<\/div>(\s*<div className="sbm-create-container-footer">)/;

content = content.replace(tableRegex, 
`<div className="sbm-container-item-editor" style={{ overflowX: "auto" }}>
                  <div className="sbm-container-item-row sbm-container-item-head" style={{ gridTemplateColumns: 'minmax(180px, 1.5fr) minmax(130px, 1fr) minmax(80px, 0.7fr) minmax(100px, 1fr) minmax(150px, 1fr) 40px', minWidth: '850px' }}>
                    <span>Sản phẩm</span>
                    <span>Serial Number</span>
                    <span>Năm SX</span>
                    <span>Xuất xứ</span>
                    <span>Vị trí lưu kho</span>
                    <span></span>
                  </div>
                  {containerDraft.items.length === 0 && <div className="sbm-container-picker-empty">Chưa chọn sản phẩm nào cho container.</div>}
                  {containerDraft.items.slice((draftPage - 1) * DRAFT_PAGE_SIZE, draftPage * DRAFT_PAGE_SIZE).map((item) => {
                    return (
                      <div className="sbm-container-item-row has-value" key={item.localId} style={{ gridTemplateColumns: 'minmax(180px, 1.5fr) minmax(130px, 1fr) minmax(80px, 0.7fr) minmax(100px, 1fr) minmax(150px, 1fr) 40px', minWidth: '850px' }}>
                        <div className="sbm-container-item-name">
                          <strong>{item.instrumentName}</strong>
                          <small>{item.instrumentTypeName} · Model {item.modelName}</small>
                        </div>
                        <input className="sbm-input" type="text" placeholder="Serial" value={item.serialNumber} onChange={(event) => patchContainerItem(item.localId, 'serialNumber', event.target.value)} />
                        <input className="sbm-input" type="number" placeholder="Năm" value={item.year} onChange={(event) => patchContainerItem(item.localId, 'year', event.target.value)} />
                        <input className="sbm-input" type="text" placeholder="Xuất xứ" value={item.origin} onChange={(event) => patchContainerItem(item.localId, 'origin', event.target.value)} />
                        <select className="sbm-input sbm-product-location-select" required value={item.locationId || ""} onChange={(event) => patchContainerItemLocation(item.batchItemId, event.target.value)} aria-label="Vị trí lưu kho">
                          <option value="">Chọn vị trí</option>
                          {warehouseLocations.map((location) => <option key={location.locationId} value={location.locationId}>{location.locationCode}{location.locationName ? \` — \${location.locationName}\` : ""}</option>)}
                        </select>
                        <button type="button" className="sbm-icon-button sbm-icon-button-danger" onClick={() => removeContainerItem(item.localId)} title="Bỏ sản phẩm khỏi container"><X size={16} /></button>
                      </div>
                    );
                  })}
                  {containerDraft.items.length > DRAFT_PAGE_SIZE && (
                    <div className="sbm-pagination" style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', padding: '12px 16px', borderTop: '1px solid #edf2f7' }}>
                      <button type="button" className="sbm-btn sbm-btn-outline sbm-btn-sm" disabled={draftPage === 1} onClick={() => setDraftPage(p => p - 1)}>Trang trước</button>
                      <span style={{ fontSize: '13px', display: 'flex', alignItems: 'center' }}>Trang {draftPage} / {Math.ceil(containerDraft.items.length / DRAFT_PAGE_SIZE)}</span>
                      <button type="button" className="sbm-btn sbm-btn-outline sbm-btn-sm" disabled={draftPage >= Math.ceil(containerDraft.items.length / DRAFT_PAGE_SIZE)} onClick={() => setDraftPage(p => p + 1)}>Trang sau</button>
                    </div>
                  )}
                </div>$1`);

// Update footer count
content = content.replace(
  '<strong>{containerDraft.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0)} cây</strong>',
  '<strong>{containerDraft.items.length} cây</strong>'
);

fs.writeFileSync(file, content);
console.log('Done script 2');

