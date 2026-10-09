const fs = require('fs');
const file = 'd:/SEP490_G99/SEP490_G99/frontend/pianobeauty-web/src/pages/admin/ReceivingRecordDetail.jsx';
let content = fs.readFileSync(file, 'utf8');

// The file currently has:
// const patchContainerItemLocation = ...
// const addQuantityEntry = ...

// And somewhere there might be fragments of my broken saveContainer.
// Let's remove the broken fragment first.
// The broken fragment started with "const saveContainer = async (event) => {"
// and ended wherever. Wait, we can just replace everything from "const saveContainer =" to "const patchUnexpected =" (or "const addQuantityEntry =") with the correct saveContainer.

let startIndex = content.indexOf('const saveContainer = async (event) => {');
if (startIndex !== -1) {
  // Find the end of the broken saveContainer block.
  // It probably merged into addQuantityEntry? No, wait. 
  // Let's just find "const patchUnexpected" and "const addQuantityEntry"
  let endIndex = content.indexOf('const addQuantityEntry =', startIndex);
  if (endIndex === -1) {
    endIndex = content.indexOf('const patchUnexpected =', startIndex);
  }
  
  if (endIndex !== -1) {
    // Delete the broken block
    content = content.substring(0, startIndex) + content.substring(endIndex);
  }
}

// Now insert the correct saveContainer before addQuantityEntry
const correctSaveContainer = `
  const saveContainer = async (event) => {
    event.preventDefault();
    const containerName = containerDraft.containerName.trim();
    const selectedItems = containerDraft.items;

    if (!containerName) return setError("Vui lòng nhập mã hoặc tên container.");
    if (selectedItems.length === 0) return setError("Vui lòng nhập ít nhất một sản phẩm.");
    if (selectedItems.some((item) => !item.locationId)) return setError("Vui lòng chọn vị trí lưu kho cho tất cả sản phẩm.");

    const duplicated = (detail?.quantityEntries || []).some(
      (entry) => String(entry.containerName).trim().toLocaleLowerCase('vi') === containerName.toLocaleLowerCase('vi')
    );
    if (duplicated) return setError(\`Container "\${containerName}" đã tồn tại. Vui lòng sửa container hiện có hoặc dùng mã khác.\`);

    setLoading(true);
    setError("");
    setSuccessMessage("");
    try {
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

      const updated = await receivingService.getRecord(receivingRecordId);
      setDetail(updated);
      setShowCreateContainer(false);
      setContainerDraft({
        containerName: "",
        receivedAt: currentLocalDateTime(),
        notes: "",
        items: [],
      });
      setSuccessMessage(\`Đã lưu container \${containerName} thành công.\`);
    } catch (cause) { 
      setError(cause.response?.data?.error?.message || "Không thể lưu container.");
    } finally {
      setLoading(false);
    }
  };
`;

content = content.replace('const addQuantityEntry =', correctSaveContainer + '\n  const addQuantityEntry =');

fs.writeFileSync(file, content);
console.log('Fixed saveContainer');

