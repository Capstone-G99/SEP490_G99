
### Brands: GET /api/v1/brands (list)
- Request: GET /api/v1/brands
- Status: 200
- Body BrandId: 1
- Body: [{"brandId":1,"brandCode":"YAMAHA","brandName":"Yamaha Test","description":"Smoke test","isActive":true,"createdAt":"2026-09-26T10:05:04.267086","updatedAt":"2026-09-26T10:05:04.267111"}]

### Brands: POST /api/v1/brands (create)
- Request: POST /api/v1/brands
- Status: 409 (ERROR)
- Body: {"error":{"code":"BRAND_ERROR","message":"Thương hiệu với tên này đã tồn tại"}}

### Brands: GET /api/v1/brands/{id}
- Request: GET /api/v1/brands/1
- Status: 200
- Body BrandId: 1
- Body: {"modelCount":0,"instrumentCount":0,"brandId":1,"brandCode":"YAMAHA","brandName":"Yamaha Test","description":"Smoke test","isActive":true,"createdAt":"2026-09-26T10:05:04.267086","updatedAt":"2026-09-26T10:05:04.267111"}

### Brands: PUT /api/v1/brands/{id}
- Request: PUT /api/v1/brands/1
- Status: 200
- Body BrandId: 1
- Body: {"brandId":1,"brandCode":"BRD-TEST-001","brandName":"Yamaha Test (Updated)","description":"Updated description","isActive":true,"createdAt":"2026-09-26T10:05:04.267086","updatedAt":"2026-09-26T10:12:41.1052982Z"}

### InstrumentTypes: GET list
- Request: GET /api/v1/instrument-types
- Status: 200
- Body: []

### InstrumentTypes: POST create
- Request: POST /api/v1/instrument-types
- Status: 201
- Body InstrumentTypeId: 1
- Body: {"instrumentTypeId":1,"typeCode":"TYPE-TEST-001","typeName":"Grand Piano Test","description":"Test type","isActive":true,"createdAt":"2026-09-26T10:12:41.2084776Z","updatedAt":"2026-09-26T10:12:41.2085127Z"}

### InstrumentTypes: GET by id
- Request: GET /api/v1/instrument-types/1
- Status: 200
- Body InstrumentTypeId: 1
- Body: {"modelCount":0,"instrumentCount":0,"instrumentTypeId":1,"typeCode":"TYPE-TEST-001","typeName":"Grand Piano Test","description":"Test type","isActive":true,"createdAt":"2026-09-26T10:12:41.208477","updatedAt":"2026-09-26T10:12:41.208512"}

### InstrumentTypes: PUT update
- Request: PUT /api/v1/instrument-types/1
- Status: 200
- Body InstrumentTypeId: 1
- Body: {"instrumentTypeId":1,"typeCode":"TYPE-TEST-001","typeName":"Grand Piano Test (Updated)","description":"Updated","isActive":true,"createdAt":"2026-09-26T10:12:41.208477","updatedAt":"2026-09-26T10:12:41.3102499Z"}

### InstrumentModels: GET list
- Request: GET /api/v1/instrument-models
- Status: 200
- Body: []

### InstrumentModels: POST create
- Request: POST /api/v1/instrument-models
- Status: 201
- Body BrandId: 1
- Body InstrumentTypeId: 1
- Body ModelId: 1
- Body: {"modelId":1,"brandId":1,"instrumentTypeId":1,"modelName":"C7X Test Model","description":"Test model","isActive":true,"createdAt":"2026-09-26T10:12:41.3647385Z","updatedAt":"2026-09-26T10:12:41.3647625Z"}

### InstrumentModels: GET by id
- Request: GET /api/v1/instrument-models/1
- Status: 200
- Body BrandId: 1
- Body InstrumentTypeId: 1
- Body ModelId: 1
- Body: {"brand":{"brandId":1,"brandName":"Yamaha Test (Updated)"},"instrumentType":{"instrumentTypeId":1,"typeName":"Grand Piano Test (Updated)"},"instrumentCount":0,"modelId":1,"brandId":1,"instrumentTypeId":1,"modelName":"C7X Test Model","description":"Test model","isActive":true,"createdAt":"2026-09-26T10:12:41.364738","updatedAt":"2026-09-26T10:12:41.364762"}

### InstrumentModels: PUT update
- Request: PUT /api/v1/instrument-models/1
- Status: 200
- Body BrandId: 1
- Body InstrumentTypeId: 1
- Body ModelId: 1
- Body: {"modelId":1,"brandId":1,"instrumentTypeId":1,"modelName":"C7X Updated","description":"Updated","isActive":true,"createdAt":"2026-09-26T10:12:41.364738","updatedAt":"2026-09-26T10:12:41.4390716Z"}

### Suppliers: GET list
- Request: GET /api/v1/suppliers
- Status: 200
- Body: []

### Suppliers: POST create
- Request: POST /api/v1/suppliers
- Status: 201
- Body SupplierId: 1
- Body: {"supplierId":1,"supplierCode":"SUP-TEST-001","supplierName":"Piano Distributor Test","phone":"0901234567","email":"supplier@test.com","address":"123 Test St","status":"Active","createdAt":"2026-09-26T10:12:41.4949484Z","updatedAt":"2026-09-26T10:12:41.4949719Z"}

### Suppliers: GET by id
- Request: GET /api/v1/suppliers/1
- Status: 200
- Body SupplierId: 1
- Body: {"batchCount":0,"instrumentCount":0,"supplierId":1,"supplierCode":"SUP-TEST-001","supplierName":"Piano Distributor Test","phone":"0901234567","email":"supplier@test.com","address":"123 Test St","status":"Active","createdAt":"2026-09-26T10:12:41.494948","updatedAt":"2026-09-26T10:12:41.494971"}

### Suppliers: PUT update
- Request: PUT /api/v1/suppliers/1
- Status: 200
- Body SupplierId: 1
- Body: {"supplierId":1,"supplierCode":"SUP-TEST-001","supplierName":"Piano Distributor (Updated)","phone":"0909999999","email":"updated@test.com","address":"456 Updated St","status":"Active","createdAt":"2026-09-26T10:12:41.494948","updatedAt":"2026-09-26T10:12:41.5764495Z"}

### Warehouses: GET list
- Request: GET /api/v1/warehouses
- Status: 200
- Body: []

### Warehouses: POST create
- Request: POST /api/v1/warehouses
- Status: 201
- Body WarehouseId: 1
- Body: {"warehouseId":1,"warehouseCode":"WH-TEST-001","warehouseName":"Test Warehouse","address":"100 Warehouse Ave","status":"Active","createdAt":"2026-09-26T10:12:41.6311265Z","updatedAt":"2026-09-26T10:12:41.631148Z"}

### Warehouses: GET by id
- Request: GET /api/v1/warehouses/1
- Status: 200
- Body WarehouseId: 1
- Body: {"locationCount":0,"instrumentCount":0,"locations":[],"warehouseId":1,"warehouseCode":"WH-TEST-001","warehouseName":"Test Warehouse","address":"100 Warehouse Ave","status":"Active","createdAt":"2026-09-26T10:12:41.631126","updatedAt":"2026-09-26T10:12:41.631148"}

### Warehouses: PUT update
- Request: PUT /api/v1/warehouses/1
- Status: 200
- Body WarehouseId: 1
- Body: {"warehouseId":1,"warehouseCode":"WH-TEST-001","warehouseName":"Test Warehouse","address":"200 Updated Ave","status":"Active","createdAt":"2026-09-26T10:12:41.631126","updatedAt":"2026-09-26T10:12:41.7039382Z"}

### WarehouseLocations: GET list
- Request: GET /api/v1/warehouse-locations
- Status: 200
- Body: []

### WarehouseLocations: POST create
- Request: POST /api/v1/warehouse-locations
- Status: 201
- Body WarehouseId: 1
- Body LocationId: 1
- Body: {"locationId":1,"warehouseId":1,"locationCode":"LOC-A1-TEST","locationName":"Aisle A1","description":"Test location","isActive":true}

### WarehouseLocations: GET by id
- Request: GET /api/v1/warehouse-locations/1
- Status: 200
- Body WarehouseId: 1
- Body LocationId: 1
- Body: {"warehouse":{"warehouseId":1,"warehouseName":"Test Warehouse"},"instrumentCount":0,"locationId":1,"warehouseId":1,"locationCode":"LOC-A1-TEST","locationName":"Aisle A1","description":"Test location","isActive":true}

### WarehouseLocations: PUT update
- Request: PUT /api/v1/warehouse-locations/1
- Status: 200
- Body WarehouseId: 1
- Body LocationId: 1
- Body: {"locationId":1,"warehouseId":1,"locationCode":"LOC-A1-TEST","locationName":"Aisle A1 (Updated)","description":"Updated","isActive":true}

### Batches: GET list
- Request: GET /api/v1/batches
- Status: 200
- Body: []

### Batches: POST create
- Request: POST /api/v1/batches
- Status: 201
- Body SupplierId: 1
- Body BatchId: 1
- Body: {"batchId":1,"batchCode":"BATCH-TEST-001","source":"Import Test","supplierId":1,"receivedDate":"2026-09-26T10:00:00Z","notes":"Test batch","createdAt":"2026-09-26T10:12:41.9047666Z","updatedAt":"2026-09-26T10:12:41.9047953Z"}

### Batches: GET by id
- Request: GET /api/v1/batches/1
- Status: 200
- Body SupplierId: 1
- Body BatchId: 1
- Body: {"supplier":{"supplierId":1,"supplierName":"Piano Distributor (Updated)"},"instrumentCount":0,"instruments":[],"batchId":1,"batchCode":"BATCH-TEST-001","source":"Import Test","supplierId":1,"receivedDate":"2026-09-26T10:00:00","notes":"Test batch","createdAt":"2026-09-26T10:12:41.904766","updatedAt":"2026-09-26T10:12:41.904795"}

### Batches: PUT update
- Request: PUT /api/v1/batches/1
- Status: 200
- Body SupplierId: 1
- Body BatchId: 1
- Body: {"batchId":1,"batchCode":"BATCH-TEST-001","source":"Import Test (Updated)","supplierId":1,"receivedDate":"2026-09-27T10:00:00Z","notes":"Updated","createdAt":"2026-09-26T10:12:41.904766","updatedAt":"2026-09-26T10:12:42.0167627Z"}

### Instruments: GET list
- Request: GET /api/v1/instruments
- Status: 200
- Body: {"items":[],"total":0,"page":1,"pageSize":20,"totalPages":0,"hasPreviousPage":false,"hasNextPage":false}

### Instruments: POST create
- Request: POST /api/v1/instruments
- Status: 201
- Body InstrumentTypeId: 1
- Body ModelId: 1
- Body WarehouseId: 1
- Body LocationId: 1
- Body BatchId: 1
- Body InstrumentId: 1
- Body: {"instrumentId":1,"inventoryNumber":"INV-TEST-001","batchId":1,"instrumentTypeId":1,"modelId":1,"serialNumber":"SN-TEST-001","color":"Black","size":"L","condition":"New","purchasePrice":5000,"currentCostPrice":5000,"status":"Available","warehouseId":1,"locationId":1,"notes":"Test instrument","createdAt":"2026-09-26T10:12:42.1095919Z","updatedAt":"2026-09-26T10:12:42.1096121Z"}

### Instruments: GET by id
- Request: GET /api/v1/instruments/1
- Status: 200
- Body InstrumentTypeId: 1
- Body ModelId: 1
- Body WarehouseId: 1
- Body LocationId: 1
- Body BatchId: 1
- Body InstrumentId: 1
- Body: {"instrumentType":{"instrumentTypeId":1,"typeName":"Grand Piano Test (Updated)"},"model":{"modelId":1,"modelName":"C7X Updated","brand":{"brandId":1,"brandName":"Yamaha Test (Updated)"}},"batch":{"batchId":1,"batchCode":"BATCH-TEST-001"},"warehouse":{"warehouseId":1,"warehouseName":"Test Warehouse"},"location":{"locationId":1,"locationCode":"LOC-A1-TEST"},"instrumentId":1,"inventoryNumber":"INV-TEST-001","batchId":1,"instrumentTypeId":1,"modelId":1,"serialNumber":"SN-TEST-001","color":"Black","size":"L","condition":"New","purchasePrice":5000.00,"currentCostPrice":5000.00,"status":"Available","warehouseId":1,"locationId":1,"notes":"Test instrument","createdAt":"2026-09-26T10:12:42.109591","updatedAt":"2026-09-26T10:12:42.109612"}

### Instruments: PUT update
- Request: PUT /api/v1/instruments/1
- Status: 200
- Body InstrumentTypeId: 1
- Body ModelId: 1
- Body WarehouseId: 1
- Body LocationId: 1
- Body BatchId: 1
- Body InstrumentId: 1
- Body: {"instrumentId":1,"inventoryNumber":"INV-TEST-001","batchId":1,"instrumentTypeId":1,"modelId":1,"serialNumber":"SN-TEST-001-UPD","color":"Brown","size":"XL","condition":"Used","purchasePrice":4500,"currentCostPrice":4500,"status":"Available","warehouseId":1,"locationId":1,"notes":"Updated","createdAt":"2026-09-26T10:12:42.109591","updatedAt":"2026-09-26T10:12:42.2250467Z"}

### Instruments: PATCH status
- Request: PATCH /api/v1/instruments/1/status
- Status: 400 (ERROR)
- Body: {"error":{"code":"INSTRUMENT_ERROR","message":"Trạng thái không hợp lệ"}}

### Negative: GET non-existent brand (expect 404)
- Request: GET /api/v1/brands/999999
- Status: 404 (ERROR)
- Body: {"error":{"code":"BRAND_ERROR","message":"Không tìm thấy thương hiệu"}}

### Negative: POST brand with empty name (expect 400)
- Request: POST /api/v1/brands
- Status: 400 (ERROR)
- Body: {"error":{"code":"BRAND_ERROR","message":"Tên thương hiệu không được để trống"}}

### Negative: POST instrument missing required fields (expect 400)
- Request: POST /api/v1/instruments
- Status: 400 (ERROR)
- Body: {"type":"https://tools.ietf.org/html/rfc9110#section-15.5.1","title":"One or more validation errors occurred.","status":400,"errors":{"Condition":["The Condition field is required."]},"traceId":"00-0a88a89bc14f0670b8d6648da83e79bc-0b09a9e3879748b1-00"}

### Instruments: DELETE
- Request: DELETE /api/v1/instruments/1
- Status: 204

### Batches: DELETE
- Request: DELETE /api/v1/batches/1
- Status: 409 (ERROR)
- Body: {"error":{"code":"BATCH_ERROR","message":"Không thể xóa lô hàng đã có nhạc cụ"}}

### WarehouseLocations: DELETE
- Request: DELETE /api/v1/warehouse-locations/1
- Status: 204

### Warehouses: DELETE
- Request: DELETE /api/v1/warehouses/1
- Status: 204

### Suppliers: DELETE
- Request: DELETE /api/v1/suppliers/1
- Status: 204

### InstrumentModels: DELETE
- Request: DELETE /api/v1/instrument-models/1
- Status: 204

### InstrumentTypes: DELETE
- Request: DELETE /api/v1/instrument-types/1
- Status: 204

### Brands: DELETE
- Request: DELETE /api/v1/brands/1
- Status: 204

