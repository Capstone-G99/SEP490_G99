const mysql = require("mysql2/promise");

const SEED_TAG = "[TEST-COMPLETED-ONSITE]";
const ORDER_COUNT = 5;

async function main() {
  const db = await mysql.createConnection({
    host: process.env.PIANO_DB_HOST || "localhost",
    port: Number(process.env.PIANO_DB_PORT || 3306),
    user: process.env.PIANO_DB_USER,
    password: process.env.PIANO_DB_PASSWORD,
    database: process.env.PIANO_DB_NAME || "pianobeauty",
  });

  try {
    await db.beginTransaction();
    const [[existing]] = await db.query(
      "SELECT COUNT(*) count FROM OutboundOrders WHERE WorkflowData LIKE ?",
      [`${SEED_TAG}%`],
    );
    if (Number(existing.count) > 0) {
      throw new Error(`Seed already exists (${existing.count} orders).`);
    }

    const [[sale]] = await db.query(
      `SELECT u.UserId FROM Users u JOIN Roles r ON r.RoleId=u.RoleId
        WHERE r.RoleCode='SALE_STAFF' AND u.IsActive=1 ORDER BY u.UserId LIMIT 1`,
    );
    const [[staff]] = await db.query(
      `SELECT u.UserId FROM Users u JOIN Roles r ON r.RoleId=u.RoleId
        WHERE r.RoleCode IN ('WAREHOUSE_STAFF','STAFF') AND u.IsActive=1 ORDER BY u.UserId LIMIT 1`,
    );
    const [models] = await db.query(
      "SELECT ModelId,InstrumentTypeId FROM InstrumentModels ORDER BY ModelId LIMIT 5",
    );
    const [locations] = await db.query(
      "SELECT LocationId FROM WarehouseLocations WHERE IsActive=1 AND LocationType='INSTRUMENT' ORDER BY LocationId LIMIT 5",
    );
    if (!sale || !staff || !models.length || !locations.length) {
      throw new Error("Missing sale user, warehouse staff, model, or instrument location.");
    }

    const customers = [
      ["Nguyễn Hoàng Nam", "0908111001", "12 Nguyễn Trãi, Quận 1, TP.HCM", "Phím giữa phát tiếng lạch cạch"],
      ["Trần Thu Trang", "0908111002", "85 Lê Văn Sỹ, Quận 3, TP.HCM", "Pedal sustain hoạt động không ổn định"],
      ["Lê Minh Khôi", "0908111003", "31 Võ Văn Tần, Quận 3, TP.HCM", "Một số phím bị kẹt sau khi sử dụng"],
      ["Phạm Gia Hân", "0908111004", "204 Điện Biên Phủ, Bình Thạnh, TP.HCM", "Âm thanh bị rè ở quãng cao"],
      ["Võ Quốc Bảo", "0908111005", "67 Phan Văn Trị, Gò Vấp, TP.HCM", "Đàn cần kiểm tra và cân chỉnh tại nhà"],
    ];
    const now = new Date();

    for (let index = 0; index < ORDER_COUNT; index += 1) {
      const number = String(index + 1).padStart(2, "0");
      const handoverCode = `TEST-HT-ONSITE-${number}`;
      const outboundCode = `PXK-${handoverCode}`;
      const model = models[index % models.length];
      const location = locations[index % locations.length];
      const [customerName, customerPhone, address, issue] = customers[index];
      const createdAt = new Date(now.getTime() - (index + 10) * 86400000);
      const dispatchedAt = new Date(createdAt.getTime() + 2 * 86400000);
      const deliveredAt = new Date(dispatchedAt.getTime() + 86400000);
      const purchasePrice = 24000000 + index * 1500000;
      const salePrice = Math.round(purchasePrice * 1.4);
      const deliveryInfo = JSON.stringify({
        carrierName: "Nhân viên giao nhận PianoBeauty",
        recipientName: customerName,
        recipientPhone: customerPhone,
        recipientAddress: address,
        deliveryNotes: issue,
        customerReceivedAt: deliveredAt.toISOString(),
        customerReceivedBy: customerName,
      });
      const remarks = `${SEED_TAG} Đơn hoàn thành dùng để test sửa chữa tại nhà.\n` +
        `[PAYMENT_CONFIRMED:true:PAYMENT_CONFIRMED]\n` +
        `[DELIVERY_INFO:${deliveryInfo}:DELIVERY_INFO]`;

      const [instrument] = await db.query(
        `INSERT INTO Instruments
          (InventoryNumber,BatchId,InstrumentTypeId,ModelId,SerialNumber,Color,Size,
           \`Condition\`,PurchasePrice,CurrentCostPrice,Status,LocationId,Notes,
           CreatedAt,UpdatedAt,Origin,\`Year\`,InstrumentPriceVersionId,IsSurplus,
           IsUnrepairableReported,ReceivedAt,CostBasisAdjustment)
         VALUES (?,NULL,?,?,?,'Đen',NULL,'Repaired',?,?,'Sold',NULL,?,?,?,'Japan',?,NULL,0,0,?,0)`,
        [`TEST-HT-ONSITE-${number}`, model.InstrumentTypeId, model.ModelId,
          `HT-ONSITE-2026-${number}`, purchasePrice, purchasePrice,
          `${SEED_TAG} ${issue}`, createdAt, deliveredAt, 2000 + index, createdAt],
      );

      const [outbound] = await db.query(
        `INSERT INTO OutboundOrders
          (OrderCode,OutboundDate,Status,WorkflowData,CreatedBy,CreatedAt,UpdatedAt,AssignedTo,
           DeliveredAt,IsBusinessCompleted,IsLiquidation,Revision,SalesChannel)
         VALUES (?,?,'Completed',?,?,?, ?,?,?,1,0,1,'Retail')`,
        [outboundCode, dispatchedAt, remarks, sale.UserId, createdAt, deliveredAt,
          staff.UserId, deliveredAt],
      );

      const [movement] = await db.query(
        `INSERT INTO InventoryTransactions
          (InstrumentId,TransactionType,FromLocationId,ToLocationId,ReferenceType,
           ReferenceId,PerformedBy,TransactionDate,Notes)
         VALUES (?,'Outbound',?,NULL,'OutboundOrder',?,?,?,?)`,
        [instrument.insertId, location.LocationId, outbound.insertId, staff.UserId,
          dispatchedAt, `${SEED_TAG} Đã xuất và giao khách.`],
      );

      const [outboundItem] = await db.query(
        `INSERT INTO OutboundOrderItems
          (OutboundOrderId,InstrumentId,FromLocationId,InventoryTransactionId,Notes,Status,
           ReplacedByItemId,CostPrice,SalePrice,WasIssued,IssuedCondition,RepairOrderId)
         VALUES (?,?,?,?,?,'pass',NULL,?,?,1,'Repaired',NULL)`,
        [outbound.insertId, instrument.insertId, location.LocationId, movement.insertId,
          `${SEED_TAG} Đã kiểm tra đạt trước khi xuất.`, purchasePrice, salePrice],
      );

      const [handover] = await db.query(
        `INSERT INTO OrderHandovers
          (HandoverCode,SaleStaffId,CustomerName,CustomerPhone,DeliveryAddress,SalesChannel,
           ExpectedDeliveryDate,Status,Notes,OutboundOrderId,CreatedAt,UpdatedAt)
         VALUES (?,?,?,?,?,'Retail',?,'COMPLETED',?,?,?,?)`,
        [handoverCode, sale.UserId, customerName, customerPhone, address, deliveredAt,
          `${SEED_TAG} ${issue}`, outbound.insertId, createdAt, deliveredAt],
      );
      await db.query(
        `INSERT INTO OrderHandoverItems
          (OrderHandoverId,InstrumentId,SalePrice,Notes,AccessoryId,Quantity)
         VALUES (?,?,?,?,NULL,1)`,
        [handover.insertId, instrument.insertId, salePrice, `${SEED_TAG} Đã giao khách.`],
      );
      await db.query(
        `INSERT INTO DispatchOrders
          (OutboundOrderId,Status,PaymentStatus,DepositAmount,Revision,CreatedAt,UpdatedAt,
           DispatchedAt,DeliveredAt,ReturnedAt,ReturnReceivingRecordId)
         VALUES (?,'Delivered','Paid',0,1,?,?,?,?,NULL,NULL)`,
        [outbound.insertId, createdAt, deliveredAt, dispatchedAt, deliveredAt],
      );

      void outboundItem;
    }

    await db.commit();
    console.log(JSON.stringify({ orders: ORDER_COUNT, seedTag: SEED_TAG }));
  } catch (error) {
    await db.rollback();
    throw error;
  } finally {
    await db.end();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
