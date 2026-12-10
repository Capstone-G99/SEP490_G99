SET NAMES utf8mb4;
DROP TABLE SparePartIssueAllocations;
DROP TABLE SparePartIssueItems;
DROP TABLE SparePartIssues;
DROP TABLE WarrantyRepairTickets;

CREATE TABLE RepairMaterialAllocations (
    RepairMaterialAllocationId BIGINT NOT NULL AUTO_INCREMENT,
    RepairPartId BIGINT NOT NULL,
    SparePartLotId BIGINT NOT NULL,
    Quantity INT NOT NULL, UsedQuantity INT NULL, ReturnedQuantity INT NOT NULL, Revision INT NOT NULL,
    UnitCost DECIMAL(18,2) NOT NULL,
    PRIMARY KEY (RepairMaterialAllocationId),
    KEY IX_RepairMaterialAllocations_RepairPartId (RepairPartId),
    KEY IX_RepairMaterialAllocations_SparePartLotId (SparePartLotId),
    CONSTRAINT FK_RepairMaterialAllocations_RepairParts_RepairPartId FOREIGN KEY (RepairPartId) REFERENCES RepairParts (RepairPartId),
    CONSTRAINT FK_RepairMaterialAllocations_SparePartLots_SparePartLotId FOREIGN KEY (SparePartLotId) REFERENCES SparePartLots (SparePartLotId)
) ENGINE=InnoDB;
INSERT INTO RepairMaterialAllocations
    (RepairPartId, SparePartLotId, Quantity, UsedQuantity, ReturnedQuantity, Revision, UnitCost)
VALUES (1,11,2,1,1,0,20000);
UPDATE RepairOrders SET IsMaterialsIssued=1, MaterialsIssuedBy=4, MaterialsIssuedAt=UTC_TIMESTAMP() WHERE RepairOrderId=1;
UPDATE OutboundOrders SET WorkflowData=CONCAT(WorkflowData, CHAR(10), '[ON_SITE_REPAIR:',
    JSON_OBJECT('status','Approved','staffId',4,'issuedByUserId',4,'issuedAt','2026-12-10T03:00:00Z',
      'repairResult','Repaired','stockIssued',true,'sparePartsReturned',true,'pickingSlipCode','XK-LK-DSP-2',
      'issuedParts',JSON_ARRAY(JSON_OBJECT('sparePartId',11,'quantity',3,'allocations',
        JSON_ARRAY(JSON_OBJECT('lotId',11,'quantity',3,'unitCost',20000)))),
      'parts',JSON_ARRAY(JSON_OBJECT('sparePartId',11,'usedQuantity',1,'surplusQuantity',2))), ':ON_SITE_REPAIR]')
WHERE OrderCode='E2E-ONSITE';
UPDATE OutboundOrders SET WorkflowData=CONCAT(WorkflowData, CHAR(10), '[WARRANTY:',
    JSON_OBJECT('requests',JSON_ARRAY(JSON_OBJECT('id','01234567890abcdef01234567890abcd','instrumentId',174,
        'technicianId',4,'requestedByUserId',5,'requestedAt','2026-12-10T03:01:00Z','reportedAt','2026-12-10T03:02:00Z',
        'issueDescription','Legacy warranty','status','Completed','result','Repaired',
        'parts',JSON_ARRAY(JSON_OBJECT('sparePartId',11,'quantity',2,'allocations',
          JSON_ARRAY(JSON_OBJECT('lotId',11,'quantity',2,'unitCost',20000))))))), ':WARRANTY]')
WHERE OrderCode='E2E-WARRANTY';
INSERT INTO SparePartNotes (Title, Description, Status, CreatedBy, CreatedAt, UpdatedAt)
VALUES ('XK-LK-DSP-2','Phiếu xuất linh kiện sửa chữa tận nơi cho đơn E2E-ONSITE (DSP-1)','Converted',4,UTC_TIMESTAMP(),UTC_TIMESTAMP()),
       ('Đề xuất mua E2E','Dữ liệu đề xuất mua độc lập','Draft',3,UTC_TIMESTAMP(),UTC_TIMESTAMP());
SET @legacy_note=(SELECT SparePartNoteId FROM SparePartNotes WHERE Title='XK-LK-DSP-2');
INSERT INTO SparePartNoteItems (SparePartNoteId, SparePartId, PartNameSnapshot, UnitSnapshot, RecommendedQuantity, EstimatedUnitPrice)
VALUES (@legacy_note,11,'Linh kiện kiểm thử phiếu xuất','Cái',3,20000);

CREATE TABLE IF NOT EXISTS __EFMigrationsHistory (MigrationId VARCHAR(150) NOT NULL PRIMARY KEY, ProductVersion VARCHAR(32) NOT NULL);
INSERT INTO __EFMigrationsHistory VALUES ('20261203140000_AddInstrumentWarrantyExpirationDate','8.0.10');
