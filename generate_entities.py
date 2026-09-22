import os

domain_path = r'backend/PianoBeauty.Domain/Entities'
config_path = r'backend/PianoBeauty.Infrastructure/Persistence/Configurations'
db_context_path = r'backend/PianoBeauty.Infrastructure/Persistence'

os.makedirs(domain_path, exist_ok=True)
os.makedirs(config_path, exist_ok=True)
os.makedirs(db_context_path, exist_ok=True)

entities = {
    'User': '''using System;

namespace PianoBeauty.Domain.Entities
{
    public class User
    {
        public long UserId { get; set; }
        public string Username { get; set; } = null!;
        public string? Email { get; set; }
        public string PasswordHash { get; set; } = null!;
        public string FullName { get; set; } = null!;
        public string? Phone { get; set; }
        public long RoleId { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        public Role Role { get; set; } = null!;
    }
}''',
    'Role': '''namespace PianoBeauty.Domain.Entities
{
    public class Role
    {
        public long RoleId { get; set; }
        public string RoleCode { get; set; } = null!;
        public string RoleName { get; set; } = null!;
        public string? Description { get; set; }
    }
}''',
    'Permission': '''namespace PianoBeauty.Domain.Entities
{
    public class Permission
    {
        public long PermissionId { get; set; }
        public string PermissionCode { get; set; } = null!;
        public string PermissionName { get; set; } = null!;
        public string? Description { get; set; }
    }
}''',
    'InstrumentType': '''using System;

namespace PianoBeauty.Domain.Entities
{
    public class InstrumentType
    {
        public long InstrumentTypeId { get; set; }
        public string? TypeCode { get; set; }
        public string TypeName { get; set; } = null!;
        public string? Description { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }
}''',
    'Brand': '''using System;

namespace PianoBeauty.Domain.Entities
{
    public class Brand
    {
        public long BrandId { get; set; }
        public string? BrandCode { get; set; }
        public string BrandName { get; set; } = null!;
        public string? Description { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }
}''',
    'InstrumentModel': '''using System;

namespace PianoBeauty.Domain.Entities
{
    public class InstrumentModel
    {
        public long ModelId { get; set; }
        public long BrandId { get; set; }
        public long InstrumentTypeId { get; set; }
        public string ModelName { get; set; } = null!;
        public string? Description { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        public Brand Brand { get; set; } = null!;
        public InstrumentType InstrumentType { get; set; } = null!;
    }
}''',
    'Supplier': '''using System;

namespace PianoBeauty.Domain.Entities
{
    public class Supplier
    {
        public long SupplierId { get; set; }
        public string? SupplierCode { get; set; }
        public string SupplierName { get; set; } = null!;
        public string? Phone { get; set; }
        public string? Email { get; set; }
        public string? Address { get; set; }
        public string Status { get; set; } = null!;
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }
}''',
    'Batch': '''using System;
using System.Collections.Generic;

namespace PianoBeauty.Domain.Entities
{
    public class Batch
    {
        public long BatchId { get; set; }
        public string BatchCode { get; set; } = null!;
        public string? Source { get; set; }
        public long? SupplierId { get; set; }
        public DateTime? ReceivedDate { get; set; }
        public string? Notes { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        public Supplier? Supplier { get; set; }
        public ICollection<Instrument> Instruments { get; set; } = new List<Instrument>();
    }
}''',
    'Instrument': '''using System;

namespace PianoBeauty.Domain.Entities
{
    public class Instrument
    {
        public long InstrumentId { get; set; }
        public string InventoryNumber { get; set; } = null!;
        public long? BatchId { get; set; }
        public long InstrumentTypeId { get; set; }
        public long ModelId { get; set; }
        public string? SerialNumber { get; set; }
        public string? Color { get; set; }
        public string? Size { get; set; }
        public string Condition { get; set; } = null!;
        public decimal PurchasePrice { get; set; }
        public decimal CurrentCostPrice { get; set; }
        public string Status { get; set; } = null!;
        public long? WarehouseId { get; set; }
        public long? LocationId { get; set; }
        public string? Notes { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        public Batch? Batch { get; set; }
        public InstrumentType InstrumentType { get; set; } = null!;
        public InstrumentModel Model { get; set; } = null!;
        public Warehouse? Warehouse { get; set; }
        public WarehouseLocation? Location { get; set; }
    }
}''',
    'Warehouse': '''using System;

namespace PianoBeauty.Domain.Entities
{
    public class Warehouse
    {
        public long WarehouseId { get; set; }
        public string WarehouseCode { get; set; } = null!;
        public string WarehouseName { get; set; } = null!;
        public string? Address { get; set; }
        public string Status { get; set; } = null!;
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }
}''',
    'WarehouseLocation': '''namespace PianoBeauty.Domain.Entities
{
    public class WarehouseLocation
    {
        public long LocationId { get; set; }
        public long WarehouseId { get; set; }
        public string LocationCode { get; set; } = null!;
        public string? LocationName { get; set; }
        public string? Description { get; set; }
        public bool IsActive { get; set; }

        public Warehouse Warehouse { get; set; } = null!;
    }
}''',
    'InventoryTransaction': '''using System;

namespace PianoBeauty.Domain.Entities
{
    public class InventoryTransaction
    {
        public long InventoryTransactionId { get; set; }
        public long InstrumentId { get; set; }
        public string TransactionType { get; set; } = null!;
        public long? FromWarehouseId { get; set; }
        public long? FromLocationId { get; set; }
        public long? ToWarehouseId { get; set; }
        public long? ToLocationId { get; set; }
        public string? ReferenceType { get; set; }
        public long? ReferenceId { get; set; }
        public long PerformedBy { get; set; }
        public DateTime TransactionDate { get; set; }
        public string? Notes { get; set; }

        public Instrument Instrument { get; set; } = null!;
        public Warehouse? FromWarehouse { get; set; }
        public WarehouseLocation? FromLocation { get; set; }
        public Warehouse? ToWarehouse { get; set; }
        public WarehouseLocation? ToLocation { get; set; }
        public User PerformedByUser { get; set; } = null!;
    }
}''',
    'Inspection': '''using System;

namespace PianoBeauty.Domain.Entities
{
    public class Inspection
    {
        public long InspectionId { get; set; }
        public long InstrumentId { get; set; }
        public long InspectorId { get; set; }
        public string InspectionType { get; set; } = null!;
        public string Result { get; set; } = null!;
        public DateTime InspectionDate { get; set; }
        public string? Notes { get; set; }
        public DateTime CreatedAt { get; set; }

        public Instrument Instrument { get; set; } = null!;
        public User Inspector { get; set; } = null!;
    }
}''',
    'InspectionItem': '''namespace PianoBeauty.Domain.Entities
{
    public class InspectionItem
    {
        public long InspectionItemId { get; set; }
        public long InspectionId { get; set; }
        public string Criterion { get; set; } = null!;
        public string Result { get; set; } = null!;
        public string? Notes { get; set; }

        public Inspection Inspection { get; set; } = null!;
    }
}''',
    'RepairOrder': '''using System;

namespace PianoBeauty.Domain.Entities
{
    public class RepairOrder
    {
        public long RepairOrderId { get; set; }
        public long InstrumentId { get; set; }
        public long TechnicianId { get; set; }
        public string Status { get; set; } = null!;
        public DateTime? StartDate { get; set; }
        public DateTime? CompletionDate { get; set; }
        public string? Notes { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        public Instrument Instrument { get; set; } = null!;
        public User Technician { get; set; } = null!;
    }
}''',
    'RepairDetail': '''using System;

namespace PianoBeauty.Domain.Entities
{
    public class RepairDetail
    {
        public long RepairDetailId { get; set; }
        public long RepairOrderId { get; set; }
        public string? RepairType { get; set; }
        public string Description { get; set; } = null!;
        public string Status { get; set; } = null!;
        public string? Notes { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        public RepairOrder RepairOrder { get; set; } = null!;
    }
}''',
    'RepairPart': '''using System;

namespace PianoBeauty.Domain.Entities
{
    public class RepairPart
    {
        public long RepairPartId { get; set; }
        public long RepairDetailId { get; set; }
        public string PartName { get; set; } = null!;
        public decimal Quantity { get; set; }
        public decimal UnitCost { get; set; }
        public decimal TotalCost { get; set; }
        public string? Notes { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        public RepairDetail RepairDetail { get; set; } = null!;
    }
}'''
}

for name, content in entities.items():
    with open(os.path.join(domain_path, f"{name}.cs"), 'w', encoding='utf-8') as f:
        f.write(content)

