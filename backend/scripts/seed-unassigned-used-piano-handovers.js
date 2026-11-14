const mysql = require("mysql2/promise");

const SEED_TAG = "[TEST-USED-OUTBOUND-20]";
const ORDER_COUNT = 20;
const ITEM_COUNTS = [3, 4, 5];

async function main() {
  const connection = await mysql.createConnection({
    host: process.env.PIANO_DB_HOST || "localhost",
    port: Number(process.env.PIANO_DB_PORT || 3306),
    user: process.env.PIANO_DB_USER,
    password: process.env.PIANO_DB_PASSWORD,
    database: process.env.PIANO_DB_NAME || "pianobeauty",
  });

  try {
    await connection.beginTransaction();

    const [[existing]] = await connection.query(
      "SELECT COUNT(*) AS count FROM OrderHandovers WHERE Notes LIKE ?",
      [`${SEED_TAG}%`],
    );
    if (Number(existing.count) > 0) {
      throw new Error(`Seed ${SEED_TAG} already exists (${existing.count} orders).`);
    }

    const [[saleUser]] = await connection.query(
      `SELECT u.UserId
         FROM Users u
         JOIN Roles r ON r.RoleId = u.RoleId
        WHERE r.RoleCode = 'SALE_STAFF' AND u.IsActive = 1
        ORDER BY u.UserId
        LIMIT 1`,
    );
    if (!saleUser) throw new Error("No active SALE_STAFF user found.");

    const [models] = await connection.query(
      `SELECT m.ModelId, m.InstrumentTypeId
         FROM InstrumentModels m
        ORDER BY m.ModelId
        LIMIT 12`,
    );
    if (models.length === 0) throw new Error("No instrument models found.");

    const [locations] = await connection.query(
      `SELECT LocationId
         FROM WarehouseLocations
        WHERE IsActive = 1 AND LocationType = 'INSTRUMENT'
        ORDER BY LocationId
        LIMIT 20`,
    );
    if (locations.length === 0) throw new Error("No active instrument locations found.");

    let instrumentSequence = 1;
    let totalItems = 0;
    const now = new Date();

    for (let orderIndex = 1; orderIndex <= ORDER_COUNT; orderIndex += 1) {
      const itemCount = ITEM_COUNTS[(orderIndex - 1) % ITEM_COUNTS.length];
      totalItems += itemCount;
      const suffix = String(orderIndex).padStart(2, "0");
      const handoverCode = `TEST-CU-20261101-${suffix}`;
      const outboundCode = `PXK-${handoverCode}`;
      const createdAt = new Date(now.getTime() - (ORDER_COUNT - orderIndex + 1) * 86400000);
      const expectedDeliveryDate = new Date(now.getTime() + (orderIndex + 7) * 86400000);

      const [outboundResult] = await connection.query(
        `INSERT INTO OutboundOrders
          (OrderCode, OutboundDate, Status, WorkflowData, CreatedBy, CreatedAt, UpdatedAt,
           AssignedTo, DeliveredAt, IsBusinessCompleted, IsLiquidation, Revision, SalesChannel)
         VALUES (?, ?, 'PendingReview', ?, ?, ?, ?, NULL, NULL, 0, 0, 0, 'Retail')`,
        [outboundCode, expectedDeliveryDate, `${SEED_TAG} Chờ phân công KTV kiểm tra đàn cũ.`, saleUser.UserId, createdAt, createdAt],
      );

      const [handoverResult] = await connection.query(
        `INSERT INTO OrderHandovers
          (HandoverCode, SaleStaffId, CustomerName, CustomerPhone, DeliveryAddress,
           SalesChannel, ExpectedDeliveryDate, Status, Notes, OutboundOrderId, CreatedAt, UpdatedAt)
         VALUES (?, ?, ?, ?, ?, 'Retail', ?, 'WAITING_PICKING', ?, ?, ?, ?)`,
        [
          handoverCode,
          saleUser.UserId,
          `Khách test đàn cũ ${suffix}`,
          `090900${String(orderIndex).padStart(4, "0")}`,
          `${orderIndex} Đường Test, TP. Hồ Chí Minh`,
          expectedDeliveryDate,
          `${SEED_TAG} Đơn có ${itemCount} đàn cũ, chưa assign KTV kiểm tra.`,
          outboundResult.insertId,
          createdAt,
          createdAt,
        ],
      );

      for (let itemIndex = 1; itemIndex <= itemCount; itemIndex += 1) {
        const model = models[(instrumentSequence - 1) % models.length];
        const location = locations[(instrumentSequence - 1) % locations.length];
        const serial = String(instrumentSequence).padStart(3, "0");
        const purchasePrice = 18000000 + instrumentSequence * 125000;
        const salePrice = Math.round(purchasePrice * 1.35);

        const [instrumentResult] = await connection.query(
          `INSERT INTO Instruments
            (InventoryNumber, BatchId, InstrumentTypeId, ModelId, SerialNumber, Color, Size,
             \`Condition\`, PurchasePrice, CurrentCostPrice, Status, LocationId, Notes,
             CreatedAt, UpdatedAt, Origin, \`Year\`, InstrumentPriceVersionId,
             IsSurplus, IsUnrepairableReported, ReceivedAt, CostBasisAdjustment)
           VALUES (?, NULL, ?, ?, ?, ?, NULL, 'Used', ?, ?, 'Reserved', ?, ?,
                   ?, ?, 'Japan', ?, NULL, 0, 0, ?, 0)`,
          [
            `TEST-CU-${serial}`,
            model.InstrumentTypeId,
            model.ModelId,
            `CU-TEST-2026-${serial}`,
            ["Đen", "Nâu", "Trắng"][(instrumentSequence - 1) % 3],
            purchasePrice,
            purchasePrice,
            location.LocationId,
            `${SEED_TAG} Đàn cũ dùng cho đơn ${handoverCode}; chờ KTV kiểm tra.`,
            createdAt,
            createdAt,
            1990 + (instrumentSequence % 25),
            createdAt,
          ],
        );

        await connection.query(
          `INSERT INTO OutboundOrderItems
            (OutboundOrderId, InstrumentId, FromLocationId, InventoryTransactionId, Notes,
             Status, ReplacedByItemId, CostPrice, SalePrice, WasIssued, IssuedCondition, RepairOrderId)
           VALUES (?, ?, ?, NULL, ?, NULL, NULL, ?, ?, 0, NULL, NULL)`,
          [outboundResult.insertId, instrumentResult.insertId, location.LocationId, `${SEED_TAG} Chưa kiểm tra`, purchasePrice, salePrice],
        );

        await connection.query(
          `INSERT INTO OrderHandoverItems
            (OrderHandoverId, InstrumentId, SalePrice, Notes, AccessoryId, Quantity)
           VALUES (?, ?, ?, ?, NULL, 1)`,
          [handoverResult.insertId, instrumentResult.insertId, salePrice, `${SEED_TAG} Đàn cũ chờ kiểm tra`],
        );

        instrumentSequence += 1;
      }
    }

    await connection.commit();
    console.log(JSON.stringify({ orders: ORDER_COUNT, instruments: totalItems, seedTag: SEED_TAG }));
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
