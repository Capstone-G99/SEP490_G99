namespace PianoBeauty.Domain;

/// <summary>
/// Workflow statuses of a <see cref="Entities.ReceivingRecord"/> (FE6.1 / UC-56 … UC-59).
///
/// The receiving flow now spans the physical movement of the instruments:
/// <list type="bullet">
///   <item><see cref="Draft"/> — the Business Owner is still recording the arrival.</item>
///   <item><see cref="Inspecting"/> — the arrival is being counted / inspected.</item>
///   <item><see cref="InTransitToWarehouse"/> — a warehouse-placement task has been created
///   and assigned; the instruments are physically moving to their target cells and
///   are NOT yet part of the warehouse inventory.</item>
///   <item><see cref="PendingPlacement"/> — the Business Owner already confirmed the
///   actual received quantity and the instruments have NOT entered the warehouse yet;
///   the record waits for the Business Owner to finish the manual arrangement
///   (assigning a target cell for every instrument) and to send the placement request.</item>
///   <item><see cref="AwaitingWarehouseConfirmation"/> — the assigned staff member
///   completed the placement and the instruments have been materialised into the
///   inventory; the Business Owner still has to confirm the receipt.</item>
///   <item><see cref="Completed"/> — the Business Owner confirmed the receipt.</item>
/// </list>
/// </summary>
public static class ReceivingRecordStatus
{
    public const string Draft = "Draft";
    public const string Inspecting = "Inspecting";
    public const string Inspected = "Inspected";
    public const string AwaitingManager = "AwaitingManager";

    /// <summary>
    /// Đã xác nhận đủ số lượng thực tế — chờ Business Owner xếp kho thủ công
    /// rồi gửi yêu cầu xếp kho. Đàn CHƯA vào kho.
    /// </summary>
    public const string PendingPlacement = "PendingPlacement";

    /// <summary>Phiếu xếp kho đã được giao — đàn đang chuyển vào kho.</summary>
    public const string InTransitToWarehouse = "InTransitToWarehouse";

    /// <summary>Đàn đã vào kho — chờ Business Owner xác nhận nhập kho thành công.</summary>
    public const string AwaitingWarehouseConfirmation = "AwaitingWarehouseConfirmation";

    public const string Completed = "Completed";
    public const string Discrepancy = "Discrepancy";
    public const string WaitingSupplemental = "WaitingSupplemental";
    public const string Cancelled = "Cancelled";

    /// <summary>
    /// True when the record waits for the Business Owner to arrange the
    /// instruments manually and to send the warehouse-placement request.
    /// </summary>
    public static bool IsPendingPlacement(string? status)
    {
        return string.Equals(status, PendingPlacement, StringComparison.Ordinal);
    }

    /// <summary>
    /// True when the record is waiting for the physical movement of the
    /// instruments into their target cells (UC-58A).
    /// </summary>
    public static bool IsInTransit(string? status)
    {
        return string.Equals(status, InTransitToWarehouse, StringComparison.Ordinal);
    }

    /// <summary>
    /// True when the instruments have been materialised into the inventory but
    /// the Business Owner has not confirmed the receipt yet.
    /// </summary>
    public static bool IsAwaitingWarehouseConfirmation(string? status)
    {
        return string.Equals(status, AwaitingWarehouseConfirmation, StringComparison.Ordinal);
    }

    /// <summary>
    /// True when the record has left the editable stage: either the instruments
    /// are on the move or they already sit in the warehouse.
    /// </summary>
    public static bool IsLockedForLineEdits(string? status)
    {
        return IsInTransit(status) || IsAwaitingWarehouseConfirmation(status);
    }
}
