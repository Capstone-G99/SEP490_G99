const fs = require('fs');
const file = 'd:/SEP490_G99/SEP490_G99/frontend/pianobeauty-web/src/pages/admin/ReceivingRecordDetail.jsx';
let content = fs.readFileSync(file, 'utf8');

// 1. Add state for draftPage and draftPageSize
if (!content.includes('const [draftPage, setDraftPage] = useState(1);')) {
  content = content.replace('const [containerDraft, setContainerDraft] = useState({', 
    'const [draftPage, setDraftPage] = useState(1);\n  const [addQty, setAddQty] = useState(1);\n  const DRAFT_PAGE_SIZE = 10;\n  const [containerDraft, setContainerDraft] = useState({');
}

// 2. Replace addContainerProduct
const addFnRegex = /const addContainerProduct = \(\) => \{[\s\S]*?setShowContainerProductOptions\(false\);\n  \};/;
content = content.replace(addFnRegex, 
`const addContainerProduct = () => {
    if (!containerProductId || addQty < 1) return;
    const source = (detail?.quantityComparisons || []).find(
      (item) => Number(item.batchItemId) === Number(containerProductId)
    );
    if (!source) return;

    const newItems = Array.from({ length: addQty }).map(() => ({
      localId: Date.now() + Math.random().toString(),
      batchItemId: source.batchItemId,
      instrumentName: source.instrumentName || source.modelName,
      instrumentTypeName: source.instrumentTypeName,
      modelName: source.modelName,
      orderedQuantity: Number(source.orderedQuantity || 0),
      actualQuantity: Number(source.actualQuantity || 0),
      serialNumber: '',
      year: '',
      origin: '',
      locationId: ''
    }));

    setContainerDraft((current) => ({
      ...current,
      items: [...current.items, ...newItems],
    }));
    
    setContainerProductId("");
    setContainerProductSearch("");
    setShowContainerProductOptions(false);
    setAddQty(1);
    setDraftPage(Math.ceil((containerDraft.items.length + addQty) / DRAFT_PAGE_SIZE) || 1);
  };`);

// 3. Replace remove and patch functions
const removeFnRegex = /const removeContainerProduct = \(batchItemId\) => \{[\s\S]*? \);[\s\S]*?  \};/;
content = content.replace(removeFnRegex, 
`const removeContainerItem = (localId) => {
    setContainerDraft((current) => {
      const newItems = current.items.filter((item) => item.localId !== localId);
      const newTotalPages = Math.ceil(newItems.length / DRAFT_PAGE_SIZE) || 1;
      if (draftPage > newTotalPages) setDraftPage(newTotalPages);
      return { ...current, items: newItems };
    });
  };

  const patchContainerItem = (localId, field, value) => {
    setContainerDraft((current) => ({
      ...current,
      items: current.items.map((item) =>
        item.localId === localId ? { ...item, [field]: value } : item
      ),
    }));
  };

  const patchContainerItemLocation = (batchItemId, locationId) => {
    setContainerDraft((current) => ({
      ...current,
      items: current.items.map((item) =>
        item.batchItemId === batchItemId ? { ...item, locationId } : item
      ),
    }));
  };`);

// 4. Update JSX for quantity input next to 'Thêm sản phẩm'
content = content.replace(
  '<button type="button" className="sbm-btn sbm-btn-outline" disabled={!containerProductId} onClick={addContainerProduct}><PlusCircle size={16} /> Thêm sản phẩm</button>',
  '<div style={{ display: "flex", gap: "8px", alignItems: "center" }}><input type="number" min="1" max="100" className="sbm-input" style={{ width: "60px", padding: "0 8px", textAlign: "center" }} value={addQty} onChange={(e) => setAddQty(Number(e.target.value) || 1)} title="Số lượng muốn thêm" /><button type="button" className="sbm-btn sbm-btn-outline" disabled={!containerProductId} onClick={addContainerProduct}><PlusCircle size={16} /> Thêm</button></div>'
);

fs.writeFileSync(file, content);
console.log('Done script 1');

