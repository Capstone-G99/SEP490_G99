const fs = require('fs');
const file = 'd:/SEP490_G99/SEP490_G99/frontend/pianobeauty-web/src/pages/admin/ReceivingRecordDetail.jsx';
let content = fs.readFileSync(file, 'utf8');

// Fix global replacements for the table UI
const tableRegex = /<div className="sbm-container-item-editor">[\s\S]*?<\/div>(\s*<div className="sbm-create-container-footer">)/g;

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
                      <button type="button" className="sbm-btn sbm-btn-outline sbm-btn-sm" disabled={draftPage === 1} onClick={(e) => { e.preventDefault(); setDraftPage(p => p - 1); }}>Trang trước</button>
                      <span style={{ fontSize: '13px', display: 'flex', alignItems: 'center' }}>Trang {draftPage} / {Math.ceil(containerDraft.items.length / DRAFT_PAGE_SIZE)}</span>
                      <button type="button" className="sbm-btn sbm-btn-outline sbm-btn-sm" disabled={draftPage >= Math.ceil(containerDraft.items.length / DRAFT_PAGE_SIZE)} onClick={(e) => { e.preventDefault(); setDraftPage(p => p + 1); }}>Trang sau</button>
                    </div>
                  )}
                </div>$1`);

// Fix global replacements for the footer
const footerRegex = /<strong>\{containerDraft\.items\.reduce\(\(sum, item\) => sum \+ Number\(item\.quantity \|\| 0\), 0\)\} c.y<\/strong>/g;
content = content.replace(footerRegex, '<strong>{containerDraft.items.length} cây</strong>');

// Add quantity input globally
const addBtnRegex = /<button type="button" className="sbm-btn sbm-btn-outline" disabled=\{!containerProductId\} onClick=\{addContainerProduct\}><PlusCircle size=\{16\} \/> Thêm sản phẩm<\/button>/g;
content = content.replace(addBtnRegex, 
  '<div style={{ display: "flex", gap: "8px", alignItems: "center" }}><input type="number" min="1" max="100" className="sbm-input" style={{ width: "60px", padding: "0 8px", textAlign: "center" }} value={addQty} onChange={(e) => setAddQty(Number(e.target.value) || 1)} title="Số lượng muốn thêm" /><button type="button" className="sbm-btn sbm-btn-outline" disabled={!containerProductId} onClick={addContainerProduct}><PlusCircle size={16} /> Thêm</button></div>'
);

fs.writeFileSync(file, content);
console.log('Fixed duplicate modals');

