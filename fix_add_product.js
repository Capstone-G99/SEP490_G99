const fs = require('fs');
const file = 'd:/SEP490_G99/SEP490_G99/frontend/pianobeauty-web/src/pages/admin/ReceivingRecordDetail.jsx';
let content = fs.readFileSync(file, 'utf8');

// Find the exact boundaries of the current addContainerProduct
const startIndex = content.indexOf('const addContainerProduct = () => {');
const endIndex = content.indexOf('};', startIndex) + 2;

const correctAddContainerProduct = `const addContainerProduct = () => {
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
  };`;

content = content.substring(0, startIndex) + correctAddContainerProduct + content.substring(endIndex);

fs.writeFileSync(file, content);
console.log('Fixed addContainerProduct');

