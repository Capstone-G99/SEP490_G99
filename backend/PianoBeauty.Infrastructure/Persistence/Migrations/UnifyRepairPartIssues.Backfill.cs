using Microsoft.EntityFrameworkCore.Migrations;

namespace PianoBeauty.Infrastructure.Persistence.Migrations;

public partial class UnifyRepairPartIssues
{
    private static string Section(string tag) =>
        $"CASE WHEN LOCATE('[{tag}:', o.WorkflowData) > 0 THEN " +
        $"SUBSTRING_INDEX(SUBSTRING_INDEX(o.WorkflowData, '[{tag}:', -1), ':{tag}]', 1) END";

    private static void Backfill(MigrationBuilder migration)
    {
        migration.Sql("""
            SET @repair_workflow_ddl = CASE
                WHEN EXISTS (SELECT 1 FROM information_schema.COLUMNS
                    WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = 'outboundorders' AND COLUMN_NAME = 'WorkflowData')
                    THEN 'SELECT 1'
                WHEN EXISTS (SELECT 1 FROM information_schema.COLUMNS
                    WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = 'outboundorders' AND COLUMN_NAME = 'Remarks')
                    THEN 'ALTER TABLE OutboundOrders CHANGE COLUMN Remarks WorkflowData LONGTEXT NULL'
                ELSE 'ALTER TABLE OutboundOrders ADD COLUMN WorkflowData LONGTEXT NULL' END;
            PREPARE repair_workflow_stmt FROM @repair_workflow_ddl;
            EXECUTE repair_workflow_stmt;
            DEALLOCATE PREPARE repair_workflow_stmt;
            """);
        migration.Sql("""
            INSERT INTO SparePartIssues
                (SparePartIssueId, SlipCode, Source, Status, RepairDetailId, IssuedByUserId, TechnicianId, CreatedAt, IssuedAt, Revision)
            SELECT LOWER(REPLACE(UUID(), '-', '')),
                CONCAT('XK-LK-', d.RepairOrderId, IF(d.RoundNo = 1, '', CONCAT('.', d.RoundNo))),
                'Workshop', CASE WHEN totals.Allocated > 0 AND o.Status IN ('CANCELLED','REJECTED') THEN 'Cancelled'
                    WHEN totals.Allocated > 0 AND o.Status = 'COMPLETED' THEN 'Closed'
                    WHEN totals.Allocated > 0 THEN 'Issued' ELSE 'PendingIssue' END,
                d.RepairDetailId, IF(totals.Allocated > 0, o.MaterialsIssuedBy, NULL), o.TechnicianId, d.CreatedAt,
                IF(totals.Allocated > 0, COALESCE(o.MaterialsIssuedAt, d.UpdatedAt), NULL), 0
            FROM (SELECT rd.*, ROW_NUMBER() OVER (PARTITION BY rd.RepairOrderId ORDER BY rd.RepairDetailId) RoundNo
                FROM RepairDetails rd) d
            JOIN RepairOrders o ON o.RepairOrderId = d.RepairOrderId
            JOIN (
                SELECT r.RepairDetailId, COUNT(a.SparePartIssueAllocationId) Allocated
                FROM RepairParts r LEFT JOIN SparePartIssueAllocations a ON a.RepairPartId = r.RepairPartId
                WHERE r.SparePartId IS NOT NULL GROUP BY r.RepairDetailId
            ) totals ON totals.RepairDetailId = d.RepairDetailId
            WHERE totals.Allocated > 0 OR (d.Status = 'APPROVED' AND o.Status = 'APPROVED');
            """);
        migration.Sql("""
            INSERT INTO SparePartIssueItems (SparePartIssueId, SparePartId, RepairPartId, RequestedQuantity, IssuedQuantity)
            SELECT i.SparePartIssueId, p.SparePartId, p.RepairPartId, p.Quantity, COALESCE(SUM(a.Quantity),0)
            FROM SparePartIssues i JOIN RepairParts p ON p.RepairDetailId = i.RepairDetailId
            LEFT JOIN SparePartIssueAllocations a ON a.RepairPartId = p.RepairPartId
            WHERE i.Source = 'Workshop' AND p.SparePartId IS NOT NULL
            GROUP BY i.SparePartIssueId, p.SparePartId, p.RepairPartId, p.Quantity;
            """);
        migration.Sql("""
            UPDATE SparePartIssueAllocations a
            JOIN SparePartIssueItems i ON i.RepairPartId = a.RepairPartId
            JOIN SparePartLots l ON l.SparePartLotId = a.SparePartLotId
            SET a.AllocationSource = 'Workshop', a.SparePartIssueItemId = i.SparePartIssueItemId, a.LocationId = l.LocationId;
            """);

        migration.Sql($"""
            CREATE TEMPORARY TABLE legacy_warranty AS
            SELECT o.OutboundOrderId, w.*
            FROM OutboundOrders o
            CROSS JOIN JSON_TABLE(
                IF(JSON_VALID({Section("WARRANTY")}), {Section("WARRANTY")}, JSON_OBJECT()),
                '$.requests[*]' COLUMNS(
                    TicketId VARCHAR(32) PATH '$.id', InstrumentId BIGINT PATH '$.instrumentId',
                    RequestedBy BIGINT PATH '$.requestedByUserId', TechnicianId BIGINT PATH '$.technicianId',
                    IssueDescription VARCHAR(2000) PATH '$.issueDescription', Status VARCHAR(20) PATH '$.status',
                    Result VARCHAR(20) PATH '$.result', RequestedAt VARCHAR(40) PATH '$.requestedAt',
                    ReportedAt VARCHAR(40) PATH '$.reportedAt', Parts JSON PATH '$.parts')) w;
            """);
        migration.Sql("""
            INSERT INTO WarrantyRepairTickets
                (WarrantyRepairTicketId, TicketCode, OutboundOrderItemId, RequestedByUserId, TechnicianId,
                 IssueDescription, Status, Result, RequestedAt, ReportedAt, Revision)
            SELECT w.TicketId, CONCAT('BH-', w.TicketId), i.OutboundOrderItemId, w.RequestedBy, w.TechnicianId,
                w.IssueDescription, w.Status, w.Result, LEFT(REPLACE(w.RequestedAt,'T',' '),19),
                LEFT(REPLACE(w.ReportedAt,'T',' '),19), 0
            FROM legacy_warranty w
            JOIN OutboundOrderItems i ON i.OutboundOrderItemId = (
                SELECT oi.OutboundOrderItemId FROM OutboundOrderItems oi WHERE oi.OutboundOrderId = w.OutboundOrderId
                    AND oi.InstrumentId = w.InstrumentId
                ORDER BY (oi.ReplacedByItemId IS NULL) DESC, oi.WasIssued DESC, oi.OutboundOrderItemId DESC LIMIT 1)
            JOIN Users requester ON requester.UserId = w.RequestedBy
            JOIN Users technician ON technician.UserId = w.TechnicianId
            WHERE w.TicketId IS NOT NULL AND w.Status IN ('Assigned','Completed');
            """);
        migration.Sql("""
            INSERT INTO SparePartIssues (SparePartIssueId, SlipCode, Source, Status, WarrantyRepairTicketId,
                CreatedByUserId, IssuedByUserId, TechnicianId, CreatedAt, IssuedAt, Revision)
            SELECT LOWER(REPLACE(UUID(), '-', '')), CONCAT('XK-', t.TicketCode), 'Warranty', 'Closed', t.WarrantyRepairTicketId,
                t.TechnicianId, t.TechnicianId, t.TechnicianId, COALESCE(t.ReportedAt,t.RequestedAt), t.ReportedAt, 0
            FROM legacy_warranty w JOIN WarrantyRepairTickets t ON t.WarrantyRepairTicketId = w.TicketId
            WHERE JSON_LENGTH(w.Parts) > 0;
            """);
        migration.Sql("""
            INSERT INTO SparePartIssueItems (SparePartIssueId, SparePartId, RequestedQuantity, IssuedQuantity)
            SELECT si.SparePartIssueId, p.PartId, p.Qty, p.Qty
            FROM legacy_warranty w JOIN SparePartIssues si ON si.WarrantyRepairTicketId = w.TicketId
            CROSS JOIN JSON_TABLE(w.Parts, '$[*]' COLUMNS(PartId BIGINT PATH '$.sparePartId', Qty INT PATH '$.quantity')) p
            JOIN SpareParts sp ON sp.SparePartId = p.PartId WHERE p.Qty > 0;
            """);
        migration.Sql("""
            INSERT INTO SparePartIssueAllocations (SparePartIssueItemId, SparePartLotId, LocationId,
                Quantity, UsedQuantity, ReturnedQuantity, UnitCost, Revision, AllocationSource)
            SELECT item.SparePartIssueItemId, lot.SparePartLotId, lot.LocationId, alloc.Qty, alloc.Qty, 0, alloc.Cost, 0, 'Issue'
            FROM legacy_warranty w JOIN SparePartIssues si ON si.WarrantyRepairTicketId = w.TicketId
            CROSS JOIN JSON_TABLE(w.Parts, '$[*]' COLUMNS(PartId BIGINT PATH '$.sparePartId', Allocations JSON PATH '$.allocations')) p
            JOIN SparePartIssueItems item ON item.SparePartIssueId = si.SparePartIssueId AND item.SparePartId = p.PartId
            CROSS JOIN JSON_TABLE(p.Allocations, '$[*]' COLUMNS(LotId BIGINT PATH '$.lotId', Qty INT PATH '$.quantity', Cost DECIMAL(18,2) PATH '$.unitCost')) alloc
            LEFT JOIN SparePartLots lot ON lot.SparePartLotId = alloc.LotId WHERE alloc.Qty > 0;
            """);
        migration.Sql("DROP TEMPORARY TABLE legacy_warranty;");

        migration.Sql($"""
            CREATE TEMPORARY TABLE legacy_onsite AS
            SELECT ranked.DispatchOrderId, ranked.SlipCode, ranked.Repair FROM (
                SELECT data.*, ROW_NUMBER() OVER (PARTITION BY data.SlipCode ORDER BY data.SortOrder DESC) AS rn
                FROM (
                    SELECT d.DispatchOrderId,
                        COALESCE(NULLIF(r.SlipCode,''),CONCAT('XK-LK-DSP-', o.OutboundOrderId)) AS SlipCode,
                        r.Repair, r.SortOrder
                    FROM OutboundOrders o JOIN DispatchOrders d ON d.OutboundOrderId = o.OutboundOrderId
                    CROSS JOIN JSON_TABLE(
                        JSON_MERGE_PRESERVE(
                            IF(JSON_VALID({Section("ON_SITE_REPAIR_HISTORY")}),
                                COALESCE(JSON_EXTRACT({Section("ON_SITE_REPAIR_HISTORY")}, '$.requests'),JSON_ARRAY()),JSON_ARRAY()),
                            IF(JSON_VALID({Section("ON_SITE_REPAIR")}),
                                JSON_ARRAY(CAST({Section("ON_SITE_REPAIR")} AS JSON)),JSON_ARRAY())),
                        '$[*]' COLUMNS (SortOrder FOR ORDINALITY, SlipCode VARCHAR(55) PATH '$.pickingSlipCode',
                            Repair JSON PATH '$', IssuedParts JSON PATH '$.issuedParts')) r
                    WHERE JSON_LENGTH(r.IssuedParts) > 0 AND JSON_UNQUOTE(JSON_EXTRACT(r.Repair,'$.stockIssued')) = 'true'
                ) data
            ) ranked WHERE ranked.rn = 1;
            """);
        migration.Sql("""
            INSERT INTO SparePartIssues (SparePartIssueId, SlipCode, Source, Status, DispatchOrderId,
                CreatedByUserId, IssuedByUserId, TechnicianId, CreatedAt, IssuedAt, Revision)
            SELECT LOWER(REPLACE(UUID(), '-', '')), r.SlipCode, 'OnSite',
                IF(meta.Status = 'Approved' AND meta.PartsReturned = 'true', 'Closed','Issued'),
                r.DispatchOrderId, issuer.UserId, issuer.UserId, tech.UserId,
                COALESCE(LEFT(REPLACE(meta.IssuedAt,'T',' '),19), note.CreatedAt,d.UpdatedAt),
                COALESCE(LEFT(REPLACE(meta.IssuedAt,'T',' '),19), note.CreatedAt,d.UpdatedAt), 0
            FROM legacy_onsite r JOIN DispatchOrders d ON d.DispatchOrderId = r.DispatchOrderId
            CROSS JOIN JSON_TABLE(r.Repair, '$' COLUMNS(
                IssuedAt VARCHAR(40) PATH '$.issuedAt', IssuedBy BIGINT PATH '$.issuedByUserId',
                Technician BIGINT PATH '$.staffId', Status VARCHAR(20) PATH '$.status', PartsReturned VARCHAR(5) PATH '$.sparePartsReturned')) meta
            LEFT JOIN SparePartNotes note ON note.SparePartNoteId = (
                SELECT MIN(n.SparePartNoteId) FROM SparePartNotes n WHERE n.Title = r.SlipCode AND n.Status = 'Converted')
            LEFT JOIN Users issuer ON issuer.UserId = COALESCE(meta.IssuedBy,note.CreatedBy)
            LEFT JOIN Users tech ON tech.UserId = meta.Technician;
            """);
        migration.Sql("""
            INSERT INTO SparePartIssueItems (SparePartIssueId, SparePartId, RequestedQuantity, IssuedQuantity)
            SELECT i.SparePartIssueId, p.PartId, p.Qty, p.Qty
            FROM legacy_onsite r JOIN SparePartIssues i ON i.Source = 'OnSite' AND i.SlipCode = r.SlipCode
            CROSS JOIN JSON_TABLE(r.Repair, '$.issuedParts[*]' COLUMNS(PartId BIGINT PATH '$.sparePartId', Qty INT PATH '$.quantity')) p
            JOIN SpareParts sp ON sp.SparePartId = p.PartId WHERE p.Qty > 0;
            """);
        migration.Sql("""
            INSERT INTO SparePartIssueAllocations (SparePartIssueItemId, SparePartLotId, LocationId,
                Quantity, UsedQuantity, ReturnedQuantity, UnitCost, Revision, AllocationSource)
            SELECT data.ItemId, data.LotId, data.LocationId, data.Qty, data.Used,
                IF(data.HasReturned = 'true' AND data.Used IS NOT NULL, data.Qty - data.Used, 0), data.UnitCost, 0, 'Issue'
            FROM (
                SELECT item.SparePartIssueItemId ItemId, lot.SparePartLotId LotId, COALESCE(a.LocationId,lot.LocationId) LocationId,
                    a.Qty, a.UnitCost, JSON_UNQUOTE(JSON_EXTRACT(r.Repair,'$.sparePartsReturned')) HasReturned,
                    IF(u.Used IS NULL, NULL, LEAST(a.Qty, GREATEST(0, u.Used - COALESCE(
                        SUM(a.Qty) OVER (PARTITION BY item.SparePartIssueItemId ORDER BY a.N
                            ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0)))) Used
                FROM legacy_onsite r JOIN SparePartIssues i ON i.Source = 'OnSite' AND i.SlipCode = r.SlipCode
                CROSS JOIN JSON_TABLE(r.Repair, '$.issuedParts[*]' COLUMNS(PartId BIGINT PATH '$.sparePartId', Allocations JSON PATH '$.allocations')) p
                JOIN SparePartIssueItems item ON item.SparePartIssueId = i.SparePartIssueId AND item.SparePartId = p.PartId
                CROSS JOIN JSON_TABLE(p.Allocations, '$[*]' COLUMNS(N FOR ORDINALITY, LotId BIGINT PATH '$.lotId',
                    LocationId BIGINT PATH '$.locationId', Qty INT PATH '$.quantity', UnitCost DECIMAL(18,2) PATH '$.unitCost')) a
                LEFT JOIN JSON_TABLE(r.Repair, '$.parts[*]' COLUMNS(PartId BIGINT PATH '$.sparePartId', Used INT PATH '$.usedQuantity')) u
                    ON u.PartId = p.PartId
                LEFT JOIN SparePartLots lot ON lot.SparePartLotId = a.LotId WHERE a.Qty > 0
                ORDER BY item.SparePartIssueItemId, a.N
            ) data;
            """);
        migration.Sql("""
            DELETE ni FROM SparePartNoteItems ni
            JOIN SparePartNotes n ON n.SparePartNoteId = ni.SparePartNoteId
            JOIN SparePartIssues i ON i.Source = 'OnSite' AND i.SlipCode = n.Title
            WHERE n.Status = 'Converted' AND n.Description LIKE 'Phiếu xuất linh kiện sửa chữa tận nơi cho đơn %';
            """);
        migration.Sql("""
            DELETE n FROM SparePartNotes n JOIN SparePartIssues i ON i.Source = 'OnSite' AND i.SlipCode = n.Title
            WHERE n.Status = 'Converted' AND n.Description LIKE 'Phiếu xuất linh kiện sửa chữa tận nơi cho đơn %';
            """);
        migration.Sql("DROP TEMPORARY TABLE legacy_onsite;");
    }
}
