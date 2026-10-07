const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'frontend/pianobeauty-web/src/pages/admin/SupplierBatchManagement.jsx');
let content = fs.readFileSync(filePath, 'utf8');

const oldCode = `        const totalQuantity = poForm.batchItems.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
        await batchService.create({
          batchCode: poForm.batchCode,
          supplierId: Number(poForm.supplierId),
          orderDate: poForm.orderDate,
          expectedShipDate: poForm.expectedShipDate,
          paymentMethod: poForm.paymentMethod,
          warehouseId: Number(poForm.warehouseId),
          status: "Pending",
          totalQuantity,
          batchItems: poForm.batchItems
        });`;

const newCode = `        const totalQuantity = poForm.batchItems.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
        
        const mappedItems = poForm.batchItems.map(item => {
          const selectedModel = models.find(m => m.modelId === Number(item.modelId));
          return {
            ...item,
            modelId: Number(item.modelId),
            instrumentTypeId: selectedModel ? selectedModel.instrumentTypeId : 1,
            quantity: Number(item.quantity || 1),
            year: item.year ? Number(item.year) : null,
            proposedPurchasePrice: item.proposedPurchasePrice ? Number(item.proposedPurchasePrice) : 0
          };
        });

        await batchService.create({
          batchCode: poForm.batchCode,
          supplierId: Number(poForm.supplierId),
          orderDate: poForm.orderDate,
          expectedShipDate: poForm.expectedShipDate,
          paymentMethod: poForm.paymentMethod,
          warehouseId: Number(poForm.warehouseId),
          status: "Pending",
          totalQuantity,
          batchItems: mappedItems
        });`;

content = content.replace(oldCode, newCode);

fs.writeFileSync(filePath, content, 'utf8');
console.log("File fixed successfully!");

