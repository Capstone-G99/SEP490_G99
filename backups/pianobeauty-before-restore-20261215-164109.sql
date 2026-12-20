-- MySQL dump 10.13  Distrib 8.0.46, for Win64 (x86_64)
--
-- Host: localhost    Database: pianobeauty
-- ------------------------------------------------------
-- Server version	8.0.46

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `__efmigrationshistory`
--

DROP TABLE IF EXISTS `__efmigrationshistory`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `__efmigrationshistory` (
  `MigrationId` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ProductVersion` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  PRIMARY KEY (`MigrationId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `__efmigrationshistory`
--

LOCK TABLES `__efmigrationshistory` WRITE;
/*!40000 ALTER TABLE `__efmigrationshistory` DISABLE KEYS */;
INSERT INTO `__efmigrationshistory` VALUES ('20260924162042_InitialCreate','8.0.0'),('20260927030000_AddUserLoginSecurity','8.0.0'),('20260927093337_AddRolePermissions','8.0.0'),('20261004052400_AddReceivingSchema','8.0.10'),('20261005023047_AddStockAdjustmentSchema','8.0.10'),('20261006191204_AddResetPasswordRequested','8.0.10'),('20261007044508_UpdateReceivingWorkflow','8.0.10'),('20261007173908_AddInstrumentStockThresholds','8.0.10'),('20261007190111_AddPurchaseRecommendations','8.0.10'),('20261007193300_AddPurchaseProposals','8.0.10'),('20261007194926_AllowManualPurchaseProposalItems','8.0.10'),('20261008080128_RemoveStockThresholdsAndRecommendations','8.0.10'),('20261008084122_ImplementInboundWorkflow','8.0.10'),('20261008085809_BackfillPurchaseProposalWorkflow','8.0.10'),('20261008091751_AddInstrumentNameToPurchaseFlow','8.0.10'),('20261008150732_AddReceivingQuantityEntries','8.0.10'),('20261008160211_AllowUnexpectedReceivingItems','8.0.10'),('20261008231503_AddReceivingEntryStorageLocation','8.0.10'),('20261009030544_AddSparePartTable','8.0.10'),('20261009030811_AddMinStockThresholdToSparePart','8.0.10'),('20261009031758_AddYearAndOriginToInstrument','8.0.10'),('20261009034320_FixLocationId','8.0.10'),('20261009043412_AddPurchasePriceToProposalItem','8.0.10'),('20261009044326_AddConditionToProposalItem','8.0.10'),('20261009075729_AddPurchaseProposalSparePartItem','8.0.10'),('20261009090000_NormalizePurchaseOrderStatuses','8.0.10'),('20261009090526_AddSparePartNoteTable','8.0.10'),('20261009102627_AddBatchItemSparePartId','8.0.10'),('20261009102902_AddReceivingBatchItemsToDto','8.0.10'),('20261009112402_AddBatchItemIsSparePart','8.0.10'),('20261010051931_AddOutboundOrders','8.0.10'),('20261010062638_AddOutboundOrderAssignment','8.0.10'),('20261010072015_AddLocationIdToSparePart','8.0.10'),('20261010102820_AddStatusAndNotesToOutboundOrderItem','8.0.10'),('20261012090000_AddReceivingRepairAssessment','8.0.10'),('20261012093000_AddWarehouseLocationHierarchy','8.0.10'),('20261013083204_AddReplacedByItemIdToOutboundOrderItem','8.0.10'),('20261013090000_AddReceivingTechnicianAssessment','8.0.10'),('20261013145141_SyncCurrentBackendSchema','8.0.10'),('20261014012551_AddSecurePasswordResetWorkflow','8.0.10'),('20261014020827_CreatePasswordResetRequests','8.0.10'),('20261014085630_RemoveTypeCodeAndBrandCode','8.0.10'),('20261014121139_AddRoleSoftDelete','8.0.10'),('20261014131922_AddPermissionModules','8.0.10'),('20261014132104_AddBusinessInventoryAndAccounting','8.0.10'),('20261014133216_TrackActualRepairMaterialUsage','8.0.10'),('20261014142919_AuditAndRepairMaterialHandover','8.0.10'),('20261014155203_PreserveHistoricalInstrumentCostBasis','8.0.10'),('20261015010128_AddPermissionModuleNavigation','8.0.10'),('20261015010331_BackfillCustomModuleNavigation','8.0.10'),('20261015014738_RemovePermissionModuleNavigationFields','8.0.10'),('20261015040332_AddInstrumentSellingPriceGroups','8.0.10'),('20261015041428_UseModelLevelInstrumentSellingPrices','8.0.10'),('20261015042356_PriceInstrumentsByBrandModelCondition','8.0.10'),('20261015092924_AddDispatchOrderDeliveryWorkflow','8.0.10'),('20261016004734_RepairWarehouseLocationColumns','8.0.10'),('20261016005831_RepairWarehouseLocationSchema','8.0.10'),('20261024015452_AddSalesContractsAndCommercialInvoices','8.0.10'),('20261029130908_AddRepairOrderLinkToOutboundOrderItems','8.0.10'),('20261029150000_AddSparePartPurchaseReceipts','8.0.10'),('20261030110000_AddInventoryAuditStockApplications','8.0.10'),('20261101111130_SyncMissingOrderHandoverSchema','8.0.10'),('20261101114312_SyncMergedOutboundWorkflowSchema','8.0.10'),('20261104081708_AddWarehousePlacementTasks','8.0.10'),('20261105021815_AddReceivingInvoiceLink','8.0.10'),('20261107163059_AddInventoryAuditTasks','8.0.10'),('20261108010000_AddWarehouseFloorPlan','8.0.10'),('20261112100000_AddRepairAssignments','8.0.10'),('20261112110000_AddRepairAssignmentUnassignedAt','8.0.10'),('20261114090000_AddOperationalStates','8.0.10'),('20261114111353_RemoveRedundantInstrumentColumns','8.0.10'),('20261114120730_BackfillReceivingRecordLogistics','8.0.10'),('20261114121114_RemoveSparePartLotBatchItemId','8.0.10'),('20261114153659_RemovePurchasePlanningAndOrders','8.0.10'),('20261115000100_DropSelectedDatabaseTablesOnly','8.0.10'),('20261115000200_RestoreInstrumentSellingPriceGroups','8.0.10'),('20261115000300_DropOrderHandoverTablesOnly','8.0.10'),('20261117153000_DropLegacyInspections','8.0.10'),('20261118100458_SynchronizeFinalDatabaseSchema','8.0.10'),('20261119041931_ConfigureInstrumentSellingPrices','8.0.10'),('20261119104154_AddOutboundOrderPaymentDetails','8.0.10'),('20261122090000_RestoreReceivingInspections','8.0.10'),('20261122090100_RemoveLegacyBatchReferences','8.0.10'),('20261122090200_RemoveObsoletePurchasePlanningModel','8.0.10'),('20261125090000_AddPermissionGroupCode','8.0.10'),('20261125093000_AddSalesContractPermissions','8.0.10'),('20261125100000_ConsolidateSystemRoles','8.0.10'),('20261126170000_AssignSalesContractPermissions','8.0.10'),('20261203140000_AddInstrumentWarrantyExpirationDate','8.0.10'),('20261210044218_UnifyRepairPartIssues','8.0.10');
/*!40000 ALTER TABLE `__efmigrationshistory` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `accessories`
--

DROP TABLE IF EXISTS `accessories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `accessories` (
  `AccessoryId` bigint NOT NULL AUTO_INCREMENT,
  `AccessoryCode` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `AccessoryName` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Category` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Brand` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Unit` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `StockQuantity` int NOT NULL,
  `PurchasePrice` decimal(18,2) NOT NULL,
  `UnitPrice` decimal(18,2) NOT NULL,
  `LocationId` bigint DEFAULT NULL,
  `Notes` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`AccessoryId`),
  UNIQUE KEY `IX_accessories_AccessoryCode` (`AccessoryCode`),
  KEY `IX_accessories_LocationId` (`LocationId`),
  CONSTRAINT `FK_accessories_WarehouseLocations_LocationId` FOREIGN KEY (`LocationId`) REFERENCES `warehouselocations` (`LocationId`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=29 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `accessories`
--

LOCK TABLES `accessories` WRITE;
/*!40000 ALTER TABLE `accessories` DISABLE KEYS */;
/*!40000 ALTER TABLE `accessories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `brands`
--

DROP TABLE IF EXISTS `brands`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `brands` (
  `BrandId` bigint NOT NULL AUTO_INCREMENT,
  `BrandName` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Description` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `IsActive` tinyint(1) NOT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`BrandId`),
  UNIQUE KEY `IX_Brands_BrandName` (`BrandName`)
) ENGINE=InnoDB AUTO_INCREMENT=17 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `brands`
--

LOCK TABLES `brands` WRITE;
/*!40000 ALTER TABLE `brands` DISABLE KEYS */;
/*!40000 ALTER TABLE `brands` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `businessauditentries`
--

DROP TABLE IF EXISTS `businessauditentries`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `businessauditentries` (
  `BusinessAuditEntryId` bigint NOT NULL AUTO_INCREMENT,
  `EntityType` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `EntityId` bigint NOT NULL,
  `Action` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `BeforeValue` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `AfterValue` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `PerformedBy` bigint NOT NULL,
  `OccurredAt` datetime(6) NOT NULL,
  PRIMARY KEY (`BusinessAuditEntryId`),
  KEY `IX_BusinessAuditEntries_EntityType_EntityId_OccurredAt` (`EntityType`,`EntityId`,`OccurredAt`)
) ENGINE=InnoDB AUTO_INCREMENT=740 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `businessauditentries`
--

LOCK TABLES `businessauditentries` WRITE;
/*!40000 ALTER TABLE `businessauditentries` DISABLE KEYS */;
/*!40000 ALTER TABLE `businessauditentries` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `commercial_invoices`
--

DROP TABLE IF EXISTS `commercial_invoices`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `commercial_invoices` (
  `invoice_id` bigint NOT NULL AUTO_INCREMENT,
  `invoice_no` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `contract_no` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `contract_id` bigint DEFAULT NULL,
  `invoice_date` datetime(6) DEFAULT NULL,
  `seller_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `seller_address` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `buyer_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `buyer_address` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `port_of_loading` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `port_of_discharge` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `total_units` int NOT NULL,
  `total_amount` decimal(18,2) NOT NULL,
  `currency` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `reconciliation_status` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `reconciliation_summary` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `status` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `items_json` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `payment_note_json` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `compensation_note` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `compensation_status` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `exchange_rate` decimal(18,4) DEFAULT NULL,
  `final_total_amount` decimal(18,2) DEFAULT NULL,
  `receiving_code` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `receiving_record_id` bigint DEFAULT NULL,
  `receiving_record_json` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `shortage_deducted_amount` decimal(18,2) DEFAULT NULL,
  `shortage_resolution` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  PRIMARY KEY (`invoice_id`)
) ENGINE=InnoDB AUTO_INCREMENT=45 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `commercial_invoices`
--

LOCK TABLES `commercial_invoices` WRITE;
/*!40000 ALTER TABLE `commercial_invoices` DISABLE KEYS */;
/*!40000 ALTER TABLE `commercial_invoices` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `customerreturns`
--

DROP TABLE IF EXISTS `customerreturns`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `customerreturns` (
  `CustomerReturnId` bigint NOT NULL AUTO_INCREMENT,
  `OutboundOrderItemId` bigint NOT NULL,
  `RequestKey` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Reason` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Status` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `LocationId` bigint DEFAULT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `ReceivedAt` datetime(6) DEFAULT NULL,
  `CreatedBy` bigint NOT NULL,
  `ReceivedBy` bigint DEFAULT NULL,
  PRIMARY KEY (`CustomerReturnId`),
  UNIQUE KEY `IX_CustomerReturns_OutboundOrderItemId` (`OutboundOrderItemId`),
  UNIQUE KEY `IX_CustomerReturns_RequestKey` (`RequestKey`),
  KEY `IX_CustomerReturns_LocationId` (`LocationId`),
  CONSTRAINT `FK_CustomerReturns_OutboundOrderItems_OutboundOrderItemId` FOREIGN KEY (`OutboundOrderItemId`) REFERENCES `outboundorderitems` (`OutboundOrderItemId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_CustomerReturns_WarehouseLocations_LocationId` FOREIGN KEY (`LocationId`) REFERENCES `warehouselocations` (`LocationId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=38 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `customerreturns`
--

LOCK TABLES `customerreturns` WRITE;
/*!40000 ALTER TABLE `customerreturns` DISABLE KEYS */;
/*!40000 ALTER TABLE `customerreturns` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `dispatchorders`
--

DROP TABLE IF EXISTS `dispatchorders`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `dispatchorders` (
  `DispatchOrderId` bigint NOT NULL AUTO_INCREMENT,
  `OutboundOrderId` bigint NOT NULL,
  `Status` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `PaymentStatus` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `DepositAmount` decimal(18,2) NOT NULL,
  `Revision` int NOT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  `DispatchedAt` datetime(6) DEFAULT NULL,
  `DeliveredAt` datetime(6) DEFAULT NULL,
  `ReturnedAt` datetime(6) DEFAULT NULL,
  `ReturnReceivingRecordId` bigint DEFAULT NULL,
  PRIMARY KEY (`DispatchOrderId`),
  UNIQUE KEY `IX_DispatchOrders_OutboundOrderId` (`OutboundOrderId`),
  UNIQUE KEY `IX_DispatchOrders_ReturnReceivingRecordId` (`ReturnReceivingRecordId`),
  CONSTRAINT `FK_DispatchOrders_OutboundOrders_OutboundOrderId` FOREIGN KEY (`OutboundOrderId`) REFERENCES `outboundorders` (`OutboundOrderId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_DispatchOrders_ReceivingRecords_ReturnReceivingRecordId` FOREIGN KEY (`ReturnReceivingRecordId`) REFERENCES `receivingrecords` (`ReceivingRecordId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=63 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `dispatchorders`
--

LOCK TABLES `dispatchorders` WRITE;
/*!40000 ALTER TABLE `dispatchorders` DISABLE KEYS */;
/*!40000 ALTER TABLE `dispatchorders` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `instrumentassessments`
--

DROP TABLE IF EXISTS `instrumentassessments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `instrumentassessments` (
  `InstrumentAssessmentId` bigint NOT NULL AUTO_INCREMENT,
  `InstrumentId` bigint NOT NULL,
  `RepairOrderId` bigint DEFAULT NULL,
  `IsUnrepairable` tinyint(1) NOT NULL,
  `EstimatedCost` decimal(18,2) NOT NULL,
  `Reason` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Status` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ReportedBy` bigint NOT NULL,
  `ReviewedBy` bigint DEFAULT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `ReviewedAt` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`InstrumentAssessmentId`),
  KEY `IX_InstrumentAssessments_InstrumentId` (`InstrumentId`),
  KEY `IX_InstrumentAssessments_RepairOrderId` (`RepairOrderId`),
  CONSTRAINT `FK_InstrumentAssessments_Instruments_InstrumentId` FOREIGN KEY (`InstrumentId`) REFERENCES `instruments` (`InstrumentId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_InstrumentAssessments_RepairOrders_RepairOrderId` FOREIGN KEY (`RepairOrderId`) REFERENCES `repairorders` (`RepairOrderId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=30 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `instrumentassessments`
--

LOCK TABLES `instrumentassessments` WRITE;
/*!40000 ALTER TABLE `instrumentassessments` DISABLE KEYS */;
/*!40000 ALTER TABLE `instrumentassessments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `instrumentmodels`
--

DROP TABLE IF EXISTS `instrumentmodels`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `instrumentmodels` (
  `ModelId` bigint NOT NULL AUTO_INCREMENT,
  `BrandId` bigint NOT NULL,
  `InstrumentTypeId` bigint NOT NULL,
  `ModelName` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Description` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `IsActive` tinyint(1) NOT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`ModelId`),
  UNIQUE KEY `IX_InstrumentModels_BrandId_ModelName` (`BrandId`,`ModelName`),
  KEY `IX_InstrumentModels_BrandId` (`BrandId`),
  KEY `IX_InstrumentModels_InstrumentTypeId` (`InstrumentTypeId`),
  CONSTRAINT `FK_InstrumentModels_Brands_BrandId` FOREIGN KEY (`BrandId`) REFERENCES `brands` (`BrandId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_InstrumentModels_InstrumentTypes_InstrumentTypeId` FOREIGN KEY (`InstrumentTypeId`) REFERENCES `instrumenttypes` (`InstrumentTypeId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=135 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `instrumentmodels`
--

LOCK TABLES `instrumentmodels` WRITE;
/*!40000 ALTER TABLE `instrumentmodels` DISABLE KEYS */;
/*!40000 ALTER TABLE `instrumentmodels` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `instruments`
--

DROP TABLE IF EXISTS `instruments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `instruments` (
  `InstrumentId` bigint NOT NULL AUTO_INCREMENT,
  `InventoryNumber` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `InstrumentTypeId` bigint NOT NULL,
  `ModelId` bigint NOT NULL,
  `SerialNumber` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Condition` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `PurchasePrice` decimal(18,2) NOT NULL,
  `CurrentCostPrice` decimal(18,2) NOT NULL,
  `Status` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `LocationId` bigint DEFAULT NULL,
  `Notes` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  `Origin` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `Year` int DEFAULT NULL,
  `InstrumentPriceVersionId` bigint DEFAULT NULL,
  `IsSurplus` tinyint(1) NOT NULL DEFAULT '0',
  `IsUnrepairableReported` tinyint(1) NOT NULL DEFAULT '0',
  `ReceivedAt` datetime(6) DEFAULT NULL,
  `CostBasisAdjustment` decimal(28,2) NOT NULL DEFAULT '0.00',
  `WarrantyExpirationDate` date DEFAULT NULL,
  PRIMARY KEY (`InstrumentId`),
  UNIQUE KEY `IX_Instruments_InventoryNumber` (`InventoryNumber`),
  KEY `IX_Instruments_Condition` (`Condition`),
  KEY `IX_Instruments_InstrumentTypeId` (`InstrumentTypeId`),
  KEY `IX_Instruments_LocationId` (`LocationId`),
  KEY `IX_Instruments_ModelId` (`ModelId`),
  KEY `IX_Instruments_SerialNumber` (`SerialNumber`),
  KEY `IX_Instruments_Status` (`Status`),
  CONSTRAINT `FK_Instruments_InstrumentModels_ModelId` FOREIGN KEY (`ModelId`) REFERENCES `instrumentmodels` (`ModelId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_Instruments_InstrumentTypes_InstrumentTypeId` FOREIGN KEY (`InstrumentTypeId`) REFERENCES `instrumenttypes` (`InstrumentTypeId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_Instruments_WarehouseLocations_LocationId` FOREIGN KEY (`LocationId`) REFERENCES `warehouselocations` (`LocationId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=1352 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `instruments`
--

LOCK TABLES `instruments` WRITE;
/*!40000 ALTER TABLE `instruments` DISABLE KEYS */;
/*!40000 ALTER TABLE `instruments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `instrumentsellingpricegroups`
--

DROP TABLE IF EXISTS `instrumentsellingpricegroups`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `instrumentsellingpricegroups` (
  `InstrumentSellingPriceGroupId` bigint NOT NULL AUTO_INCREMENT,
  `ModelId` bigint NOT NULL,
  `Condition` varchar(50) NOT NULL,
  `SellingPrice` decimal(18,2) NOT NULL,
  `Revision` int NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  `ConfiguredBy` bigint NOT NULL,
  PRIMARY KEY (`InstrumentSellingPriceGroupId`),
  UNIQUE KEY `IX_InstrumentSellingPriceGroups_ModelId_Condition` (`ModelId`,`Condition`),
  KEY `IX_InstrumentSellingPriceGroups_ConfiguredBy` (`ConfiguredBy`),
  CONSTRAINT `FK_InstrumentSellingPriceGroups_InstrumentModels_ModelId` FOREIGN KEY (`ModelId`) REFERENCES `instrumentmodels` (`ModelId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_InstrumentSellingPriceGroups_Users_ConfiguredBy` FOREIGN KEY (`ConfiguredBy`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=46 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `instrumentsellingpricegroups`
--

LOCK TABLES `instrumentsellingpricegroups` WRITE;
/*!40000 ALTER TABLE `instrumentsellingpricegroups` DISABLE KEYS */;
/*!40000 ALTER TABLE `instrumentsellingpricegroups` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `instrumentsellingpriceoverrides`
--

DROP TABLE IF EXISTS `instrumentsellingpriceoverrides`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `instrumentsellingpriceoverrides` (
  `InstrumentId` bigint NOT NULL,
  `SellingPrice` decimal(18,2) NOT NULL,
  `Revision` int NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  `ConfiguredBy` bigint NOT NULL,
  PRIMARY KEY (`InstrumentId`),
  KEY `IX_InstrumentSellingPriceOverrides_ConfiguredBy` (`ConfiguredBy`),
  CONSTRAINT `FK_InstrumentSellingPriceOverrides_Instruments_InstrumentId` FOREIGN KEY (`InstrumentId`) REFERENCES `instruments` (`InstrumentId`) ON DELETE CASCADE,
  CONSTRAINT `FK_InstrumentSellingPriceOverrides_Users_ConfiguredBy` FOREIGN KEY (`ConfiguredBy`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `instrumentsellingpriceoverrides`
--

LOCK TABLES `instrumentsellingpriceoverrides` WRITE;
/*!40000 ALTER TABLE `instrumentsellingpriceoverrides` DISABLE KEYS */;
/*!40000 ALTER TABLE `instrumentsellingpriceoverrides` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `instrumenttypes`
--

DROP TABLE IF EXISTS `instrumenttypes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `instrumenttypes` (
  `InstrumentTypeId` bigint NOT NULL AUTO_INCREMENT,
  `TypeName` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Description` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `IsActive` tinyint(1) NOT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`InstrumentTypeId`),
  UNIQUE KEY `IX_InstrumentTypes_TypeName` (`TypeName`)
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `instrumenttypes`
--

LOCK TABLES `instrumenttypes` WRITE;
/*!40000 ALTER TABLE `instrumenttypes` DISABLE KEYS */;
/*!40000 ALTER TABLE `instrumenttypes` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `inventory_audit_stock_applications`
--

DROP TABLE IF EXISTS `inventory_audit_stock_applications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `inventory_audit_stock_applications` (
  `report_id` varchar(80) NOT NULL,
  `task_id` varchar(80) NOT NULL,
  `applied_by` bigint NOT NULL,
  `applied_at` datetime(6) NOT NULL,
  `changes_json` longtext NOT NULL,
  PRIMARY KEY (`report_id`),
  KEY `ix_audit_stock_task` (`task_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `inventory_audit_stock_applications`
--

LOCK TABLES `inventory_audit_stock_applications` WRITE;
/*!40000 ALTER TABLE `inventory_audit_stock_applications` DISABLE KEYS */;
/*!40000 ALTER TABLE `inventory_audit_stock_applications` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `inventory_audit_tasks`
--

DROP TABLE IF EXISTS `inventory_audit_tasks`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `inventory_audit_tasks` (
  `task_id` varchar(100) NOT NULL,
  `title` varchar(255) NOT NULL,
  `staff_id` bigint NOT NULL,
  `created_by_id` bigint NOT NULL,
  `status` varchar(32) NOT NULL,
  `deadline` datetime(6) NOT NULL,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `task_json` longtext NOT NULL,
  `reports_json` longtext NOT NULL,
  PRIMARY KEY (`task_id`),
  KEY `ix_audit_task_staff_status` (`staff_id`,`status`),
  KEY `ix_audit_task_creator` (`created_by_id`),
  CONSTRAINT `FK_inventory_audit_tasks_Users_created_by_id` FOREIGN KEY (`created_by_id`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_inventory_audit_tasks_Users_staff_id` FOREIGN KEY (`staff_id`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `inventory_audit_tasks`
--

LOCK TABLES `inventory_audit_tasks` WRITE;
/*!40000 ALTER TABLE `inventory_audit_tasks` DISABLE KEYS */;
/*!40000 ALTER TABLE `inventory_audit_tasks` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `inventorytransactions`
--

DROP TABLE IF EXISTS `inventorytransactions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `inventorytransactions` (
  `InventoryTransactionId` bigint NOT NULL AUTO_INCREMENT,
  `InstrumentId` bigint NOT NULL,
  `TransactionType` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `FromLocationId` bigint DEFAULT NULL,
  `ToLocationId` bigint DEFAULT NULL,
  `ReferenceType` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `ReferenceId` bigint DEFAULT NULL,
  `PerformedBy` bigint NOT NULL,
  `TransactionDate` datetime(6) NOT NULL,
  `Notes` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  PRIMARY KEY (`InventoryTransactionId`),
  KEY `IX_InventoryTransactions_FromLocationId` (`FromLocationId`),
  KEY `IX_InventoryTransactions_InstrumentId` (`InstrumentId`),
  KEY `IX_InventoryTransactions_PerformedBy` (`PerformedBy`),
  KEY `IX_InventoryTransactions_ToLocationId` (`ToLocationId`),
  KEY `IX_InventoryTransactions_TransactionDate` (`TransactionDate`),
  KEY `IX_InventoryTransactions_TransactionType` (`TransactionType`),
  CONSTRAINT `FK_InventoryTransactions_Instruments_InstrumentId` FOREIGN KEY (`InstrumentId`) REFERENCES `instruments` (`InstrumentId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_InventoryTransactions_Users_PerformedBy` FOREIGN KEY (`PerformedBy`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_InventoryTransactions_WarehouseLocations_FromLocationId` FOREIGN KEY (`FromLocationId`) REFERENCES `warehouselocations` (`LocationId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_InventoryTransactions_WarehouseLocations_ToLocationId` FOREIGN KEY (`ToLocationId`) REFERENCES `warehouselocations` (`LocationId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=977 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `inventorytransactions`
--

LOCK TABLES `inventorytransactions` WRITE;
/*!40000 ALTER TABLE `inventorytransactions` DISABLE KEYS */;
/*!40000 ALTER TABLE `inventorytransactions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `operational_states`
--

DROP TABLE IF EXISTS `operational_states`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `operational_states` (
  `state_key` varchar(80) NOT NULL,
  `payload_json` longtext NOT NULL,
  `revision` bigint NOT NULL DEFAULT '0',
  `updated_at` datetime(6) NOT NULL,
  PRIMARY KEY (`state_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `operational_states`
--

LOCK TABLES `operational_states` WRITE;
/*!40000 ALTER TABLE `operational_states` DISABLE KEYS */;
/*!40000 ALTER TABLE `operational_states` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `outboundorderitems`
--

DROP TABLE IF EXISTS `outboundorderitems`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `outboundorderitems` (
  `OutboundOrderItemId` bigint NOT NULL AUTO_INCREMENT,
  `OutboundOrderId` bigint NOT NULL,
  `InstrumentId` bigint NOT NULL,
  `FromLocationId` bigint NOT NULL,
  `InventoryTransactionId` bigint DEFAULT NULL,
  `Notes` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Status` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `ReplacedByItemId` bigint DEFAULT NULL,
  `CostPrice` decimal(18,2) DEFAULT NULL,
  `SalePrice` decimal(18,2) DEFAULT NULL,
  `WasIssued` tinyint(1) NOT NULL DEFAULT '0',
  `IssuedCondition` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `RepairOrderId` bigint DEFAULT NULL,
  PRIMARY KEY (`OutboundOrderItemId`),
  UNIQUE KEY `IX_OutboundOrderItems_OutboundOrderId_InstrumentId` (`OutboundOrderId`,`InstrumentId`),
  KEY `IX_OutboundOrderItems_InstrumentId` (`InstrumentId`),
  KEY `IX_OutboundOrderItems_InventoryTransactionId` (`InventoryTransactionId`),
  KEY `IX_OutboundOrderItems_ReplacedByItemId` (`ReplacedByItemId`),
  KEY `IX_OutboundOrderItems_RepairOrderId` (`RepairOrderId`),
  CONSTRAINT `FK_OutboundOrderItems_Instruments_InstrumentId` FOREIGN KEY (`InstrumentId`) REFERENCES `instruments` (`InstrumentId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_OutboundOrderItems_InventoryTransactions_InventoryTransactio~` FOREIGN KEY (`InventoryTransactionId`) REFERENCES `inventorytransactions` (`InventoryTransactionId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_OutboundOrderItems_OutboundOrderItems_ReplacedByItemId` FOREIGN KEY (`ReplacedByItemId`) REFERENCES `outboundorderitems` (`OutboundOrderItemId`) ON DELETE SET NULL,
  CONSTRAINT `FK_OutboundOrderItems_OutboundOrders_OutboundOrderId` FOREIGN KEY (`OutboundOrderId`) REFERENCES `outboundorders` (`OutboundOrderId`) ON DELETE CASCADE,
  CONSTRAINT `FK_OutboundOrderItems_RepairOrders_RepairOrderId` FOREIGN KEY (`RepairOrderId`) REFERENCES `repairorders` (`RepairOrderId`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=430 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `outboundorderitems`
--

LOCK TABLES `outboundorderitems` WRITE;
/*!40000 ALTER TABLE `outboundorderitems` DISABLE KEYS */;
/*!40000 ALTER TABLE `outboundorderitems` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `outboundorderpaymentdetails`
--

DROP TABLE IF EXISTS `outboundorderpaymentdetails`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `outboundorderpaymentdetails` (
  `OutboundOrderId` bigint NOT NULL,
  `CustomerBankAccountNumber` varchar(100) DEFAULT NULL,
  `CustomerBankName` varchar(255) DEFAULT NULL,
  `PaymentMethod` varchar(20) NOT NULL,
  `TaxRate` decimal(5,2) NOT NULL,
  `DiscountRate` decimal(5,2) DEFAULT NULL,
  PRIMARY KEY (`OutboundOrderId`),
  CONSTRAINT `FK_OutboundOrderPaymentDetails_OutboundOrders_OutboundOrderId` FOREIGN KEY (`OutboundOrderId`) REFERENCES `outboundorders` (`OutboundOrderId`) ON DELETE CASCADE,
  CONSTRAINT `CK_OutboundPayment_DiscountRate` CHECK (((`DiscountRate` is null) or ((`DiscountRate` >= 0) and (`DiscountRate` <= 100)))),
  CONSTRAINT `CK_OutboundPayment_Method` CHECK ((`PaymentMethod` in (_utf8mb4'Cash',_utf8mb4'BankTransfer'))),
  CONSTRAINT `CK_OutboundPayment_TaxRate` CHECK (((`TaxRate` >= 0) and (`TaxRate` <= 100)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `outboundorderpaymentdetails`
--

LOCK TABLES `outboundorderpaymentdetails` WRITE;
/*!40000 ALTER TABLE `outboundorderpaymentdetails` DISABLE KEYS */;
/*!40000 ALTER TABLE `outboundorderpaymentdetails` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `outboundorders`
--

DROP TABLE IF EXISTS `outboundorders`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `outboundorders` (
  `OutboundOrderId` bigint NOT NULL AUTO_INCREMENT,
  `OrderCode` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `OutboundDate` datetime(6) NOT NULL,
  `Status` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `CreatedBy` bigint NOT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  `AssignedTo` bigint DEFAULT NULL,
  `DeliveredAt` datetime(6) DEFAULT NULL,
  `IsBusinessCompleted` tinyint(1) NOT NULL DEFAULT '0',
  `IsLiquidation` tinyint(1) NOT NULL DEFAULT '0',
  `Revision` int NOT NULL DEFAULT '0',
  `SalesChannel` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT '',
  `WorkflowData` longtext,
  PRIMARY KEY (`OutboundOrderId`),
  UNIQUE KEY `IX_OutboundOrders_OrderCode` (`OrderCode`),
  KEY `IX_OutboundOrders_CreatedBy` (`CreatedBy`),
  KEY `IX_OutboundOrders_OutboundDate` (`OutboundDate`),
  KEY `IX_OutboundOrders_AssignedTo` (`AssignedTo`),
  CONSTRAINT `FK_OutboundOrders_Users_AssignedTo` FOREIGN KEY (`AssignedTo`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_OutboundOrders_Users_CreatedBy` FOREIGN KEY (`CreatedBy`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=206 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `outboundorders`
--

LOCK TABLES `outboundorders` WRITE;
/*!40000 ALTER TABLE `outboundorders` DISABLE KEYS */;
/*!40000 ALTER TABLE `outboundorders` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `passwordresetrequests`
--

DROP TABLE IF EXISTS `passwordresetrequests`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `passwordresetrequests` (
  `PasswordResetRequestId` bigint NOT NULL AUTO_INCREMENT,
  `UserId` bigint NOT NULL,
  `Status` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `RequestedAt` datetime(6) NOT NULL,
  `ProcessedAt` datetime(6) DEFAULT NULL,
  `ProcessedByUserId` bigint DEFAULT NULL,
  `RejectionReason` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `TokenHash` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `TokenExpiresAt` datetime(6) DEFAULT NULL,
  `TokenUsedAt` datetime(6) DEFAULT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`PasswordResetRequestId`),
  UNIQUE KEY `IX_PasswordResetRequests_TokenHash` (`TokenHash`),
  KEY `IX_PasswordResetRequests_ProcessedByUserId` (`ProcessedByUserId`),
  KEY `IX_PasswordResetRequests_Status_RequestedAt` (`Status`,`RequestedAt`),
  KEY `IX_PasswordResetRequests_UserId` (`UserId`),
  CONSTRAINT `FK_PasswordResetRequests_Users_ProcessedByUserId` FOREIGN KEY (`ProcessedByUserId`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_PasswordResetRequests_Users_UserId` FOREIGN KEY (`UserId`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `passwordresetrequests`
--

LOCK TABLES `passwordresetrequests` WRITE;
/*!40000 ALTER TABLE `passwordresetrequests` DISABLE KEYS */;
/*!40000 ALTER TABLE `passwordresetrequests` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `permissiongroups`
--

DROP TABLE IF EXISTS `permissiongroups`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `permissiongroups` (
  `PermissionGroupId` bigint NOT NULL AUTO_INCREMENT,
  `GroupCode` varchar(50) NOT NULL,
  `GroupName` varchar(100) NOT NULL,
  `Description` varchar(300) DEFAULT NULL,
  PRIMARY KEY (`PermissionGroupId`),
  UNIQUE KEY `IX_PermissionGroups_GroupCode` (`GroupCode`)
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `permissiongroups`
--

LOCK TABLES `permissiongroups` WRITE;
/*!40000 ALTER TABLE `permissiongroups` DISABLE KEYS */;
/*!40000 ALTER TABLE `permissiongroups` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `permissionmodules`
--

DROP TABLE IF EXISTS `permissionmodules`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `permissionmodules` (
  `PermissionModuleId` bigint NOT NULL AUTO_INCREMENT,
  `ModuleCode` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ModuleName` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Description` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `DisplayOrder` int NOT NULL,
  `IsActive` tinyint(1) NOT NULL,
  PRIMARY KEY (`PermissionModuleId`),
  UNIQUE KEY `IX_PermissionModules_ModuleCode` (`ModuleCode`),
  UNIQUE KEY `IX_PermissionModules_ModuleName` (`ModuleName`)
) ENGINE=InnoDB AUTO_INCREMENT=19 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `permissionmodules`
--

LOCK TABLES `permissionmodules` WRITE;
/*!40000 ALTER TABLE `permissionmodules` DISABLE KEYS */;
/*!40000 ALTER TABLE `permissionmodules` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `permissions`
--

DROP TABLE IF EXISTS `permissions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `permissions` (
  `PermissionId` bigint NOT NULL AUTO_INCREMENT,
  `PermissionCode` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `PermissionName` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Description` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `PermissionModuleId` bigint DEFAULT NULL,
  `GroupCode` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  PRIMARY KEY (`PermissionId`),
  UNIQUE KEY `IX_Permissions_PermissionCode` (`PermissionCode`),
  KEY `IX_Permissions_PermissionModuleId` (`PermissionModuleId`),
  KEY `IX_Permissions_GroupCode` (`GroupCode`),
  CONSTRAINT `FK_Permissions_PermissionGroups_GroupCode` FOREIGN KEY (`GroupCode`) REFERENCES `permissiongroups` (`GroupCode`) ON DELETE SET NULL,
  CONSTRAINT `FK_Permissions_PermissionModules_PermissionModuleId` FOREIGN KEY (`PermissionModuleId`) REFERENCES `permissionmodules` (`PermissionModuleId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=103 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `permissions`
--

LOCK TABLES `permissions` WRITE;
/*!40000 ALTER TABLE `permissions` DISABLE KEYS */;
/*!40000 ALTER TABLE `permissions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `receivinginspections`
--

DROP TABLE IF EXISTS `receivinginspections`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `receivinginspections` (
  `ReceivingInspectionId` bigint NOT NULL AUTO_INCREMENT,
  `ReceivingRecordId` bigint NOT NULL,
  `InspectorId` bigint NOT NULL,
  `Result` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `InspectionDate` datetime(6) NOT NULL,
  `DiscrepancySummary` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Notes` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`ReceivingInspectionId`),
  KEY `IX_ReceivingInspections_InspectionDate` (`InspectionDate`),
  KEY `IX_ReceivingInspections_InspectorId` (`InspectorId`),
  KEY `IX_ReceivingInspections_ReceivingRecordId` (`ReceivingRecordId`),
  CONSTRAINT `FK_ReceivingInspections_ReceivingRecords_ReceivingRecordId` FOREIGN KEY (`ReceivingRecordId`) REFERENCES `receivingrecords` (`ReceivingRecordId`) ON DELETE CASCADE,
  CONSTRAINT `FK_ReceivingInspections_Users_InspectorId` FOREIGN KEY (`InspectorId`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=52 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `receivinginspections`
--

LOCK TABLES `receivinginspections` WRITE;
/*!40000 ALTER TABLE `receivinginspections` DISABLE KEYS */;
/*!40000 ALTER TABLE `receivinginspections` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `receivinginstruments`
--

DROP TABLE IF EXISTS `receivinginstruments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `receivinginstruments` (
  `ReceivingInstrumentId` bigint NOT NULL AUTO_INCREMENT,
  `ReceivingRecordId` bigint NOT NULL,
  `InstrumentTypeId` bigint NOT NULL,
  `ModelId` bigint NOT NULL,
  `SerialNumber` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Color` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Size` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Condition` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `PurchasePrice` decimal(18,2) NOT NULL,
  `CurrentCostPrice` decimal(18,2) NOT NULL,
  `InspectionResult` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `DiscrepancyReason` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Notes` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `MaterialisedInstrumentId` bigint DEFAULT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  `LocationId` bigint DEFAULT NULL,
  `Origin` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `Year` int DEFAULT NULL,
  `RepairAssessmentStatus` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `RepairAssessmentNotes` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `RepairAssessedBy` bigint DEFAULT NULL,
  `RepairAssessedAt` datetime(6) DEFAULT NULL,
  `IsRepairable` tinyint(1) DEFAULT NULL,
  PRIMARY KEY (`ReceivingInstrumentId`),
  KEY `IX_ReceivingInstruments_InstrumentTypeId` (`InstrumentTypeId`),
  KEY `IX_ReceivingInstruments_MaterialisedInstrumentId` (`MaterialisedInstrumentId`),
  KEY `IX_ReceivingInstruments_ModelId` (`ModelId`),
  KEY `IX_ReceivingInstruments_ReceivingRecordId` (`ReceivingRecordId`),
  KEY `IX_ReceivingInstruments_ReceivingRecordId_SerialNumber` (`ReceivingRecordId`,`SerialNumber`),
  KEY `IX_ReceivingInstruments_RepairAssessedBy` (`RepairAssessedBy`),
  KEY `IX_ReceivingInstruments_LocationId` (`LocationId`),
  CONSTRAINT `FK_ReceivingInstruments_InstrumentModels_ModelId` FOREIGN KEY (`ModelId`) REFERENCES `instrumentmodels` (`ModelId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_ReceivingInstruments_Instruments_MaterialisedInstrumentId` FOREIGN KEY (`MaterialisedInstrumentId`) REFERENCES `instruments` (`InstrumentId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_ReceivingInstruments_InstrumentTypes_InstrumentTypeId` FOREIGN KEY (`InstrumentTypeId`) REFERENCES `instrumenttypes` (`InstrumentTypeId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_ReceivingInstruments_ReceivingRecords_ReceivingRecordId` FOREIGN KEY (`ReceivingRecordId`) REFERENCES `receivingrecords` (`ReceivingRecordId`) ON DELETE CASCADE,
  CONSTRAINT `FK_ReceivingInstruments_Users_RepairAssessedBy` FOREIGN KEY (`RepairAssessedBy`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_ReceivingInstruments_WarehouseLocations_LocationId` FOREIGN KEY (`LocationId`) REFERENCES `warehouselocations` (`LocationId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=1011 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `receivinginstruments`
--

LOCK TABLES `receivinginstruments` WRITE;
/*!40000 ALTER TABLE `receivinginstruments` DISABLE KEYS */;
/*!40000 ALTER TABLE `receivinginstruments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `receivingquantityentries`
--

DROP TABLE IF EXISTS `receivingquantityentries`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `receivingquantityentries` (
  `ReceivingQuantityEntryId` bigint NOT NULL AUTO_INCREMENT,
  `ReceivingRecordId` bigint NOT NULL,
  `InstrumentTypeId` bigint NOT NULL,
  `ModelId` bigint NOT NULL,
  `ContainerName` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Quantity` int NOT NULL,
  `Notes` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `ReceivedAt` datetime(6) NOT NULL,
  `CreatedBy` bigint NOT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `InstrumentName` varchar(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT '',
  `LocationId` bigint DEFAULT NULL,
  `PurchaseUnitPrice` decimal(18,2) DEFAULT NULL,
  `BatchItemId` bigint DEFAULT NULL,
  PRIMARY KEY (`ReceivingQuantityEntryId`),
  KEY `IX_ReceivingQuantityEntries_CreatedBy` (`CreatedBy`),
  KEY `IX_ReceivingQuantityEntries_InstrumentTypeId` (`InstrumentTypeId`),
  KEY `IX_ReceivingQuantityEntries_ModelId` (`ModelId`),
  KEY `IX_ReceivingQuantityEntries_ReceivingRecordId` (`ReceivingRecordId`),
  KEY `IX_ReceivingQuantityEntries_LocationId` (`LocationId`),
  CONSTRAINT `FK_ReceivingQuantityEntries_InstrumentModels_ModelId` FOREIGN KEY (`ModelId`) REFERENCES `instrumentmodels` (`ModelId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_ReceivingQuantityEntries_InstrumentTypes_InstrumentTypeId` FOREIGN KEY (`InstrumentTypeId`) REFERENCES `instrumenttypes` (`InstrumentTypeId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_ReceivingQuantityEntries_ReceivingRecords_ReceivingRecordId` FOREIGN KEY (`ReceivingRecordId`) REFERENCES `receivingrecords` (`ReceivingRecordId`) ON DELETE CASCADE,
  CONSTRAINT `FK_ReceivingQuantityEntries_Users_CreatedBy` FOREIGN KEY (`CreatedBy`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_ReceivingQuantityEntries_WarehouseLocations_LocationId` FOREIGN KEY (`LocationId`) REFERENCES `warehouselocations` (`LocationId`) ON DELETE RESTRICT,
  CONSTRAINT `CK_ReceivingQuantityEntries_Quantity` CHECK ((`Quantity` > 0))
) ENGINE=InnoDB AUTO_INCREMENT=252 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `receivingquantityentries`
--

LOCK TABLES `receivingquantityentries` WRITE;
/*!40000 ALTER TABLE `receivingquantityentries` DISABLE KEYS */;
/*!40000 ALTER TABLE `receivingquantityentries` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `receivingrecords`
--

DROP TABLE IF EXISTS `receivingrecords`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `receivingrecords` (
  `ReceivingRecordId` bigint NOT NULL AUTO_INCREMENT,
  `ReceivingCode` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `SupplierId` bigint DEFAULT NULL,
  `Notes` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Status` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `CreatedBy` bigint NOT NULL,
  `ReceivedDate` datetime(6) NOT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  `CifTotal` decimal(65,30) DEFAULT NULL,
  `ContainerName` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `PortOfDischarge` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `PortOfLoading` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `RepairTechnicianId` bigint DEFAULT NULL,
  `AssignedTechnicianId` bigint DEFAULT NULL,
  `ContractNo` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `InvoiceNo` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `BatchId` bigint DEFAULT NULL,
  PRIMARY KEY (`ReceivingRecordId`),
  UNIQUE KEY `IX_ReceivingRecords_ReceivingCode` (`ReceivingCode`),
  KEY `IX_ReceivingRecords_CreatedBy` (`CreatedBy`),
  KEY `IX_ReceivingRecords_ReceivedDate` (`ReceivedDate`),
  KEY `IX_ReceivingRecords_Status` (`Status`),
  KEY `IX_ReceivingRecords_SupplierId` (`SupplierId`),
  KEY `IX_ReceivingRecords_RepairTechnicianId` (`RepairTechnicianId`),
  KEY `IX_ReceivingRecords_AssignedTechnicianId` (`AssignedTechnicianId`),
  KEY `IX_ReceivingRecords_InvoiceNo` (`InvoiceNo`),
  CONSTRAINT `FK_ReceivingRecords_Suppliers_SupplierId` FOREIGN KEY (`SupplierId`) REFERENCES `suppliers` (`SupplierId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_ReceivingRecords_Users_AssignedTechnicianId` FOREIGN KEY (`AssignedTechnicianId`) REFERENCES `users` (`UserId`) ON DELETE SET NULL,
  CONSTRAINT `FK_ReceivingRecords_Users_CreatedBy` FOREIGN KEY (`CreatedBy`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_ReceivingRecords_Users_RepairTechnicianId` FOREIGN KEY (`RepairTechnicianId`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=118 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `receivingrecords`
--

LOCK TABLES `receivingrecords` WRITE;
/*!40000 ALTER TABLE `receivingrecords` DISABLE KEYS */;
/*!40000 ALTER TABLE `receivingrecords` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `repairassignmentitems`
--

DROP TABLE IF EXISTS `repairassignmentitems`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `repairassignmentitems` (
  `RepairOrderId` bigint NOT NULL,
  `RepairAssignmentId` bigint NOT NULL,
  PRIMARY KEY (`RepairOrderId`),
  KEY `ix_repair_assignment` (`RepairAssignmentId`),
  CONSTRAINT `FK_repair_assignment_item_assignment` FOREIGN KEY (`RepairAssignmentId`) REFERENCES `repairassignments` (`RepairAssignmentId`) ON DELETE CASCADE,
  CONSTRAINT `FK_repair_assignment_item_order` FOREIGN KEY (`RepairOrderId`) REFERENCES `repairorders` (`RepairOrderId`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `repairassignmentitems`
--

LOCK TABLES `repairassignmentitems` WRITE;
/*!40000 ALTER TABLE `repairassignmentitems` DISABLE KEYS */;
/*!40000 ALTER TABLE `repairassignmentitems` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `repairassignments`
--

DROP TABLE IF EXISTS `repairassignments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `repairassignments` (
  `RepairAssignmentId` bigint NOT NULL AUTO_INCREMENT,
  `Deadline` datetime(6) NOT NULL,
  `OverdueReason` varchar(1000) DEFAULT NULL,
  `OverdueRequestedAt` datetime(6) DEFAULT NULL,
  `OverdueRequestedBy` bigint DEFAULT NULL,
  `UnassignedAt` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`RepairAssignmentId`)
) ENGINE=InnoDB AUTO_INCREMENT=45 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `repairassignments`
--

LOCK TABLES `repairassignments` WRITE;
/*!40000 ALTER TABLE `repairassignments` DISABLE KEYS */;
/*!40000 ALTER TABLE `repairassignments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `repairdetails`
--

DROP TABLE IF EXISTS `repairdetails`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `repairdetails` (
  `RepairDetailId` bigint NOT NULL AUTO_INCREMENT,
  `RepairOrderId` bigint NOT NULL,
  `RepairType` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Description` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Status` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Notes` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`RepairDetailId`),
  KEY `IX_RepairDetails_RepairOrderId` (`RepairOrderId`),
  CONSTRAINT `FK_RepairDetails_RepairOrders_RepairOrderId` FOREIGN KEY (`RepairOrderId`) REFERENCES `repairorders` (`RepairOrderId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=256 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `repairdetails`
--

LOCK TABLES `repairdetails` WRITE;
/*!40000 ALTER TABLE `repairdetails` DISABLE KEYS */;
/*!40000 ALTER TABLE `repairdetails` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `repairorders`
--

DROP TABLE IF EXISTS `repairorders`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `repairorders` (
  `RepairOrderId` bigint NOT NULL AUTO_INCREMENT,
  `InstrumentId` bigint NOT NULL,
  `TechnicianId` bigint NOT NULL,
  `Status` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `StartDate` datetime(6) DEFAULT NULL,
  `CompletionDate` datetime(6) DEFAULT NULL,
  `Notes` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  `IsMaterialsIssued` tinyint(1) NOT NULL DEFAULT '0',
  `MaterialsIssuedAt` datetime(6) DEFAULT NULL,
  `MaterialsIssuedBy` bigint DEFAULT NULL,
  PRIMARY KEY (`RepairOrderId`),
  KEY `IX_RepairOrders_InstrumentId` (`InstrumentId`),
  KEY `IX_RepairOrders_Status` (`Status`),
  KEY `IX_RepairOrders_TechnicianId` (`TechnicianId`),
  CONSTRAINT `FK_RepairOrders_Instruments_InstrumentId` FOREIGN KEY (`InstrumentId`) REFERENCES `instruments` (`InstrumentId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_RepairOrders_Users_TechnicianId` FOREIGN KEY (`TechnicianId`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=306 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `repairorders`
--

LOCK TABLES `repairorders` WRITE;
/*!40000 ALTER TABLE `repairorders` DISABLE KEYS */;
/*!40000 ALTER TABLE `repairorders` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `repairparts`
--

DROP TABLE IF EXISTS `repairparts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `repairparts` (
  `RepairPartId` bigint NOT NULL AUTO_INCREMENT,
  `RepairDetailId` bigint NOT NULL,
  `PartName` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Quantity` decimal(18,3) NOT NULL,
  `UnitCost` decimal(18,2) NOT NULL,
  `TotalCost` decimal(18,2) NOT NULL,
  `Notes` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  `SparePartId` bigint DEFAULT NULL,
  PRIMARY KEY (`RepairPartId`),
  KEY `IX_RepairParts_RepairDetailId` (`RepairDetailId`),
  KEY `IX_RepairParts_SparePartId` (`SparePartId`),
  CONSTRAINT `FK_RepairParts_RepairDetails_RepairDetailId` FOREIGN KEY (`RepairDetailId`) REFERENCES `repairdetails` (`RepairDetailId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_RepairParts_SpareParts_SparePartId` FOREIGN KEY (`SparePartId`) REFERENCES `spareparts` (`SparePartId`)
) ENGINE=InnoDB AUTO_INCREMENT=84 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `repairparts`
--

LOCK TABLES `repairparts` WRITE;
/*!40000 ALTER TABLE `repairparts` DISABLE KEYS */;
/*!40000 ALTER TABLE `repairparts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `rolepermissions`
--

DROP TABLE IF EXISTS `rolepermissions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `rolepermissions` (
  `RoleId` bigint NOT NULL,
  `PermissionId` bigint NOT NULL,
  PRIMARY KEY (`RoleId`,`PermissionId`),
  KEY `IX_RolePermissions_PermissionId` (`PermissionId`),
  CONSTRAINT `FK_RolePermissions_Permissions_PermissionId` FOREIGN KEY (`PermissionId`) REFERENCES `permissions` (`PermissionId`) ON DELETE CASCADE,
  CONSTRAINT `FK_RolePermissions_Roles_RoleId` FOREIGN KEY (`RoleId`) REFERENCES `roles` (`RoleId`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `rolepermissions`
--

LOCK TABLES `rolepermissions` WRITE;
/*!40000 ALTER TABLE `rolepermissions` DISABLE KEYS */;
/*!40000 ALTER TABLE `rolepermissions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `roles`
--

DROP TABLE IF EXISTS `roles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `roles` (
  `RoleId` bigint NOT NULL AUTO_INCREMENT,
  `RoleCode` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `RoleName` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Description` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `IsActive` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`RoleId`),
  UNIQUE KEY `IX_Roles_RoleCode` (`RoleCode`),
  UNIQUE KEY `IX_Roles_RoleName` (`RoleName`)
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `roles`
--

LOCK TABLES `roles` WRITE;
/*!40000 ALTER TABLE `roles` DISABLE KEYS */;
/*!40000 ALTER TABLE `roles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sales_contract_original_pdfs`
--

DROP TABLE IF EXISTS `sales_contract_original_pdfs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sales_contract_original_pdfs` (
  `contract_id` bigint NOT NULL,
  `file_name` varchar(255) NOT NULL,
  `content_type` varchar(100) NOT NULL,
  `content` longblob NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  PRIMARY KEY (`contract_id`),
  CONSTRAINT `fk_sales_contract_original_pdf_contract` FOREIGN KEY (`contract_id`) REFERENCES `sales_contracts` (`contract_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sales_contract_original_pdfs`
--

LOCK TABLES `sales_contract_original_pdfs` WRITE;
/*!40000 ALTER TABLE `sales_contract_original_pdfs` DISABLE KEYS */;
/*!40000 ALTER TABLE `sales_contract_original_pdfs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sales_contracts`
--

DROP TABLE IF EXISTS `sales_contracts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sales_contracts` (
  `contract_id` bigint NOT NULL AUTO_INCREMENT,
  `contract_no` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `contract_date` datetime(6) DEFAULT NULL,
  `seller_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `seller_address` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `seller_phone` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `seller_fax` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `buyer_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `buyer_address` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `buyer_phone` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `buyer_tax_code` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `port_of_loading` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `port_of_discharge` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `terms_of_payment` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `date_of_shipment` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `total_units` int NOT NULL,
  `total_amount` decimal(18,2) NOT NULL,
  `currency` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `container_info` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `status` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `shortage_notes` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `bank_details` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `items_json` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  PRIMARY KEY (`contract_id`)
) ENGINE=InnoDB AUTO_INCREMENT=48 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sales_contracts`
--

LOCK TABLES `sales_contracts` WRITE;
/*!40000 ALTER TABLE `sales_contracts` DISABLE KEYS */;
/*!40000 ALTER TABLE `sales_contracts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `spare_part_purchase_receipts`
--

DROP TABLE IF EXISTS `spare_part_purchase_receipts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `spare_part_purchase_receipts` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `request_id` varchar(80) NOT NULL,
  `request_hash` varchar(64) NOT NULL,
  `receipt_code` varchar(80) NOT NULL,
  `source_name` varchar(255) NOT NULL,
  `order_reference` varchar(255) DEFAULT NULL,
  `received_at` datetime(6) NOT NULL,
  `created_at` datetime(6) NOT NULL,
  `created_by` bigint NOT NULL,
  `shipping_cost` decimal(18,2) NOT NULL,
  `goods_total` decimal(18,2) NOT NULL,
  `total_cost` decimal(18,2) NOT NULL,
  `details_json` longtext NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `ux_part_purchase_request` (`request_id`),
  UNIQUE KEY `ux_part_purchase_code` (`receipt_code`)
) ENGINE=InnoDB AUTO_INCREMENT=35 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `spare_part_purchase_receipts`
--

LOCK TABLES `spare_part_purchase_receipts` WRITE;
/*!40000 ALTER TABLE `spare_part_purchase_receipts` DISABLE KEYS */;
/*!40000 ALTER TABLE `spare_part_purchase_receipts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sparepartissueallocations`
--

DROP TABLE IF EXISTS `sparepartissueallocations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sparepartissueallocations` (
  `SparePartIssueAllocationId` bigint NOT NULL AUTO_INCREMENT,
  `RepairPartId` bigint DEFAULT NULL,
  `SparePartLotId` bigint DEFAULT NULL,
  `Quantity` int NOT NULL,
  `UnitCost` decimal(18,2) NOT NULL,
  `ReturnedQuantity` int NOT NULL DEFAULT '0',
  `Revision` int NOT NULL DEFAULT '0',
  `UsedQuantity` int DEFAULT NULL,
  `AllocationSource` varchar(12) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'Workshop',
  `LocationId` bigint DEFAULT NULL,
  `SparePartIssueItemId` bigint DEFAULT NULL,
  PRIMARY KEY (`SparePartIssueAllocationId`),
  KEY `IX_SparePartIssueAllocations_RepairPartId` (`RepairPartId`),
  KEY `IX_SparePartIssueAllocations_SparePartLotId` (`SparePartLotId`),
  KEY `IX_SparePartIssueAllocations_SparePartIssueItemId` (`SparePartIssueItemId`),
  CONSTRAINT `FK_SparePartIssueAllocations_RepairParts_RepairPartId` FOREIGN KEY (`RepairPartId`) REFERENCES `repairparts` (`RepairPartId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_SparePartIssueAllocations_SparePartIssueItems_SparePartIssue~` FOREIGN KEY (`SparePartIssueItemId`) REFERENCES `sparepartissueitems` (`SparePartIssueItemId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_SparePartIssueAllocations_SparePartLots_SparePartLotId` FOREIGN KEY (`SparePartLotId`) REFERENCES `sparepartlots` (`SparePartLotId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=81 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sparepartissueallocations`
--

LOCK TABLES `sparepartissueallocations` WRITE;
/*!40000 ALTER TABLE `sparepartissueallocations` DISABLE KEYS */;
/*!40000 ALTER TABLE `sparepartissueallocations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sparepartissueitems`
--

DROP TABLE IF EXISTS `sparepartissueitems`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sparepartissueitems` (
  `SparePartIssueItemId` bigint NOT NULL AUTO_INCREMENT,
  `SparePartIssueId` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `SparePartId` bigint NOT NULL,
  `RepairPartId` bigint DEFAULT NULL,
  `RequestedQuantity` decimal(18,2) NOT NULL,
  `IssuedQuantity` int NOT NULL,
  PRIMARY KEY (`SparePartIssueItemId`),
  UNIQUE KEY `IX_SparePartIssueItems_RepairPartId` (`RepairPartId`),
  KEY `IX_SparePartIssueItems_SparePartId` (`SparePartId`),
  KEY `IX_SparePartIssueItems_SparePartIssueId` (`SparePartIssueId`),
  CONSTRAINT `FK_SparePartIssueItems_RepairParts_RepairPartId` FOREIGN KEY (`RepairPartId`) REFERENCES `repairparts` (`RepairPartId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_SparePartIssueItems_SparePartIssues_SparePartIssueId` FOREIGN KEY (`SparePartIssueId`) REFERENCES `sparepartissues` (`SparePartIssueId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_SparePartIssueItems_SpareParts_SparePartId` FOREIGN KEY (`SparePartId`) REFERENCES `spareparts` (`SparePartId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=43 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sparepartissueitems`
--

LOCK TABLES `sparepartissueitems` WRITE;
/*!40000 ALTER TABLE `sparepartissueitems` DISABLE KEYS */;
/*!40000 ALTER TABLE `sparepartissueitems` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sparepartissues`
--

DROP TABLE IF EXISTS `sparepartissues`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sparepartissues` (
  `SparePartIssueId` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `SlipCode` varchar(55) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Source` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Status` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `RepairDetailId` bigint DEFAULT NULL,
  `DispatchOrderId` bigint DEFAULT NULL,
  `WarrantyRepairTicketId` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `CreatedByUserId` bigint DEFAULT NULL,
  `IssuedByUserId` bigint DEFAULT NULL,
  `TechnicianId` bigint DEFAULT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `IssuedAt` datetime(6) DEFAULT NULL,
  `Revision` int NOT NULL,
  PRIMARY KEY (`SparePartIssueId`),
  UNIQUE KEY `IX_SparePartIssues_SlipCode` (`SlipCode`),
  UNIQUE KEY `IX_SparePartIssues_RepairDetailId` (`RepairDetailId`),
  UNIQUE KEY `IX_SparePartIssues_WarrantyRepairTicketId` (`WarrantyRepairTicketId`),
  KEY `IX_SparePartIssues_CreatedByUserId` (`CreatedByUserId`),
  KEY `IX_SparePartIssues_DispatchOrderId` (`DispatchOrderId`),
  KEY `IX_SparePartIssues_IssuedByUserId` (`IssuedByUserId`),
  KEY `IX_SparePartIssues_TechnicianId` (`TechnicianId`),
  CONSTRAINT `FK_SparePartIssues_DispatchOrders_DispatchOrderId` FOREIGN KEY (`DispatchOrderId`) REFERENCES `dispatchorders` (`DispatchOrderId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_SparePartIssues_RepairDetails_RepairDetailId` FOREIGN KEY (`RepairDetailId`) REFERENCES `repairdetails` (`RepairDetailId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_SparePartIssues_Users_CreatedByUserId` FOREIGN KEY (`CreatedByUserId`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_SparePartIssues_Users_IssuedByUserId` FOREIGN KEY (`IssuedByUserId`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_SparePartIssues_Users_TechnicianId` FOREIGN KEY (`TechnicianId`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_SparePartIssues_WarrantyRepairTickets_WarrantyRepairTicketId` FOREIGN KEY (`WarrantyRepairTicketId`) REFERENCES `warrantyrepairtickets` (`WarrantyRepairTicketId`) ON DELETE RESTRICT,
  CONSTRAINT `CK_SparePartIssues_Source` CHECK ((((`Source` = _utf8mb4'Workshop') and (`RepairDetailId` is not null) and (`DispatchOrderId` is null) and (`WarrantyRepairTicketId` is null)) or ((`Source` = _utf8mb4'OnSite') and (`RepairDetailId` is null) and (`DispatchOrderId` is not null) and (`WarrantyRepairTicketId` is null)) or ((`Source` = _utf8mb4'Warranty') and (`RepairDetailId` is null) and (`DispatchOrderId` is null) and (`WarrantyRepairTicketId` is not null))))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sparepartissues`
--

LOCK TABLES `sparepartissues` WRITE;
/*!40000 ALTER TABLE `sparepartissues` DISABLE KEYS */;
/*!40000 ALTER TABLE `sparepartissues` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sparepartlots`
--

DROP TABLE IF EXISTS `sparepartlots`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sparepartlots` (
  `SparePartLotId` bigint NOT NULL AUTO_INCREMENT,
  `SparePartId` bigint NOT NULL,
  `ReceivingQuantityEntryId` bigint DEFAULT NULL,
  `ContainerName` varchar(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `UnitCost` decimal(18,2) NOT NULL,
  `ReceivedQuantity` int NOT NULL,
  `RemainingQuantity` int NOT NULL,
  `LocationId` bigint DEFAULT NULL,
  `ReceivedAt` datetime(6) NOT NULL,
  `Revision` int NOT NULL,
  PRIMARY KEY (`SparePartLotId`),
  KEY `IX_SparePartLots_LocationId` (`LocationId`),
  KEY `IX_SparePartLots_ReceivingQuantityEntryId` (`ReceivingQuantityEntryId`),
  KEY `IX_SparePartLots_SparePartId_UnitCost` (`SparePartId`,`UnitCost`),
  CONSTRAINT `FK_SparePartLots_ReceivingQuantityEntries_ReceivingQuantityEntr~` FOREIGN KEY (`ReceivingQuantityEntryId`) REFERENCES `receivingquantityentries` (`ReceivingQuantityEntryId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_SparePartLots_SpareParts_SparePartId` FOREIGN KEY (`SparePartId`) REFERENCES `spareparts` (`SparePartId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_SparePartLots_WarehouseLocations_LocationId` FOREIGN KEY (`LocationId`) REFERENCES `warehouselocations` (`LocationId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=136 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sparepartlots`
--

LOCK TABLES `sparepartlots` WRITE;
/*!40000 ALTER TABLE `sparepartlots` DISABLE KEYS */;
/*!40000 ALTER TABLE `sparepartlots` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sparepartnoteitems`
--

DROP TABLE IF EXISTS `sparepartnoteitems`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sparepartnoteitems` (
  `SparePartNoteItemId` bigint NOT NULL AUTO_INCREMENT,
  `SparePartNoteId` bigint NOT NULL,
  `SparePartId` bigint NOT NULL,
  `PartNameSnapshot` varchar(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `UnitSnapshot` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `RecommendedQuantity` int NOT NULL,
  `EstimatedUnitPrice` decimal(18,2) NOT NULL,
  `Note` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  PRIMARY KEY (`SparePartNoteItemId`),
  KEY `IX_SparePartNoteItems_SparePartId` (`SparePartId`),
  KEY `IX_SparePartNoteItems_SparePartNoteId` (`SparePartNoteId`),
  CONSTRAINT `FK_SparePartNoteItems_SparePartNotes_SparePartNoteId` FOREIGN KEY (`SparePartNoteId`) REFERENCES `sparepartnotes` (`SparePartNoteId`) ON DELETE CASCADE,
  CONSTRAINT `FK_SparePartNoteItems_SpareParts_SparePartId` FOREIGN KEY (`SparePartId`) REFERENCES `spareparts` (`SparePartId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sparepartnoteitems`
--

LOCK TABLES `sparepartnoteitems` WRITE;
/*!40000 ALTER TABLE `sparepartnoteitems` DISABLE KEYS */;
/*!40000 ALTER TABLE `sparepartnoteitems` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sparepartnotes`
--

DROP TABLE IF EXISTS `sparepartnotes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sparepartnotes` (
  `SparePartNoteId` bigint NOT NULL AUTO_INCREMENT,
  `Title` varchar(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Description` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `PreferredSupplierId` bigint DEFAULT NULL,
  `Status` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'Draft',
  `CreatedBy` bigint NOT NULL,
  `ConvertedToProposalId` bigint DEFAULT NULL,
  `ConvertedAt` datetime(6) DEFAULT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`SparePartNoteId`),
  KEY `IX_SparePartNotes_ConvertedToProposalId` (`ConvertedToProposalId`),
  KEY `IX_SparePartNotes_CreatedBy` (`CreatedBy`),
  KEY `IX_SparePartNotes_PreferredSupplierId` (`PreferredSupplierId`),
  KEY `IX_SparePartNotes_Status` (`Status`),
  CONSTRAINT `FK_SparePartNotes_Suppliers_PreferredSupplierId` FOREIGN KEY (`PreferredSupplierId`) REFERENCES `suppliers` (`SupplierId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_SparePartNotes_Users_CreatedBy` FOREIGN KEY (`CreatedBy`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sparepartnotes`
--

LOCK TABLES `sparepartnotes` WRITE;
/*!40000 ALTER TABLE `sparepartnotes` DISABLE KEYS */;
/*!40000 ALTER TABLE `sparepartnotes` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `spareparts`
--

DROP TABLE IF EXISTS `spareparts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `spareparts` (
  `SparePartId` bigint NOT NULL AUTO_INCREMENT,
  `PartCode` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `PartName` varchar(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Description` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `Category` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Unit` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `StockQuantity` int NOT NULL,
  `UnitPrice` decimal(65,30) NOT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  `MinStockThreshold` int NOT NULL DEFAULT '0',
  `LocationId` bigint DEFAULT NULL,
  PRIMARY KEY (`SparePartId`),
  KEY `IX_SpareParts_LocationId` (`LocationId`),
  CONSTRAINT `FK_SpareParts_WarehouseLocations_LocationId` FOREIGN KEY (`LocationId`) REFERENCES `warehouselocations` (`LocationId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=103 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `spareparts`
--

LOCK TABLES `spareparts` WRITE;
/*!40000 ALTER TABLE `spareparts` DISABLE KEYS */;
/*!40000 ALTER TABLE `spareparts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `suppliers`
--

DROP TABLE IF EXISTS `suppliers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `suppliers` (
  `SupplierId` bigint NOT NULL AUTO_INCREMENT,
  `SupplierCode` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `SupplierName` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Phone` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Address` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Status` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`SupplierId`),
  UNIQUE KEY `IX_Suppliers_SupplierCode` (`SupplierCode`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `suppliers`
--

LOCK TABLES `suppliers` WRITE;
/*!40000 ALTER TABLE `suppliers` DISABLE KEYS */;
/*!40000 ALTER TABLE `suppliers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `UserId` bigint NOT NULL AUTO_INCREMENT,
  `Username` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `PasswordHash` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `FullName` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Phone` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `RoleId` bigint NOT NULL,
  `IsActive` tinyint(1) NOT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  `FailedLoginAttempts` int NOT NULL DEFAULT '0',
  `LockedUntil` datetime(6) DEFAULT NULL,
  `ResetPasswordRequested` tinyint(1) NOT NULL DEFAULT '0',
  `ResetPasswordApprovedAt` datetime(6) DEFAULT NULL,
  `ResetPasswordApprovedByUserId` bigint DEFAULT NULL,
  `ResetPasswordRejectedAt` datetime(6) DEFAULT NULL,
  `ResetPasswordRequestedAt` datetime(6) DEFAULT NULL,
  `ResetPasswordTokenExpiresAt` datetime(6) DEFAULT NULL,
  `ResetPasswordTokenHash` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `ResetPasswordTokenUsedAt` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`UserId`),
  UNIQUE KEY `IX_Users_Username` (`Username`),
  UNIQUE KEY `IX_Users_Email` (`Email`),
  KEY `IX_Users_RoleId` (`RoleId`),
  KEY `IX_Users_ResetPasswordTokenHash` (`ResetPasswordTokenHash`),
  CONSTRAINT `FK_Users_Roles_RoleId` FOREIGN KEY (`RoleId`) REFERENCES `roles` (`RoleId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `warehouse_floor_plans`
--

DROP TABLE IF EXISTS `warehouse_floor_plans`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `warehouse_floor_plans` (
  `id` int NOT NULL,
  `revision` varchar(32) NOT NULL,
  `document_json` longtext NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `warehouse_floor_plans`
--

LOCK TABLES `warehouse_floor_plans` WRITE;
/*!40000 ALTER TABLE `warehouse_floor_plans` DISABLE KEYS */;
/*!40000 ALTER TABLE `warehouse_floor_plans` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `warehouse_placement_task_items`
--

DROP TABLE IF EXISTS `warehouse_placement_task_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `warehouse_placement_task_items` (
  `warehouse_placement_task_item_id` bigint NOT NULL AUTO_INCREMENT,
  `warehouse_placement_task_id` bigint NOT NULL,
  `receiving_instrument_id` bigint NOT NULL,
  `target_location_id` bigint NOT NULL,
  `status` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `completed_by_user_id` bigint DEFAULT NULL,
  `completed_at` datetime(6) DEFAULT NULL,
  `note` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  PRIMARY KEY (`warehouse_placement_task_item_id`),
  KEY `IX_warehouse_placement_task_items_completed_by_user_id` (`completed_by_user_id`),
  KEY `IX_warehouse_placement_task_items_receiving_instrument_id` (`receiving_instrument_id`),
  KEY `IX_warehouse_placement_task_items_target_location_id` (`target_location_id`),
  KEY `IX_warehouse_placement_task_items_warehouse_placement_task_id` (`warehouse_placement_task_id`),
  CONSTRAINT `FK_warehouse_placement_task_items_ReceivingInstruments_receivin~` FOREIGN KEY (`receiving_instrument_id`) REFERENCES `receivinginstruments` (`ReceivingInstrumentId`) ON DELETE CASCADE,
  CONSTRAINT `FK_warehouse_placement_task_items_Users_completed_by_user_id` FOREIGN KEY (`completed_by_user_id`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_warehouse_placement_task_items_warehouse_placement_tasks_war~` FOREIGN KEY (`warehouse_placement_task_id`) REFERENCES `warehouse_placement_tasks` (`warehouse_placement_task_id`) ON DELETE CASCADE,
  CONSTRAINT `FK_warehouse_placement_task_items_WarehouseLocations_target_loc~` FOREIGN KEY (`target_location_id`) REFERENCES `warehouselocations` (`LocationId`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `warehouse_placement_task_items`
--

LOCK TABLES `warehouse_placement_task_items` WRITE;
/*!40000 ALTER TABLE `warehouse_placement_task_items` DISABLE KEYS */;
/*!40000 ALTER TABLE `warehouse_placement_task_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `warehouse_placement_tasks`
--

DROP TABLE IF EXISTS `warehouse_placement_tasks`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `warehouse_placement_tasks` (
  `warehouse_placement_task_id` bigint NOT NULL AUTO_INCREMENT,
  `task_code` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `receiving_record_id` bigint NOT NULL,
  `assigned_to_user_id` bigint NOT NULL,
  `created_by_user_id` bigint NOT NULL,
  `status` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `notes` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `started_at` datetime(6) DEFAULT NULL,
  `completed_at` datetime(6) DEFAULT NULL,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  PRIMARY KEY (`warehouse_placement_task_id`),
  UNIQUE KEY `IX_warehouse_placement_tasks_task_code` (`task_code`),
  KEY `IX_warehouse_placement_tasks_assigned_to_user_id` (`assigned_to_user_id`),
  KEY `IX_warehouse_placement_tasks_created_by_user_id` (`created_by_user_id`),
  KEY `IX_warehouse_placement_tasks_receiving_record_id` (`receiving_record_id`),
  KEY `IX_warehouse_placement_tasks_status` (`status`),
  CONSTRAINT `FK_warehouse_placement_tasks_ReceivingRecords_receiving_record_~` FOREIGN KEY (`receiving_record_id`) REFERENCES `receivingrecords` (`ReceivingRecordId`) ON DELETE CASCADE,
  CONSTRAINT `FK_warehouse_placement_tasks_Users_assigned_to_user_id` FOREIGN KEY (`assigned_to_user_id`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_warehouse_placement_tasks_Users_created_by_user_id` FOREIGN KEY (`created_by_user_id`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `warehouse_placement_tasks`
--

LOCK TABLES `warehouse_placement_tasks` WRITE;
/*!40000 ALTER TABLE `warehouse_placement_tasks` DISABLE KEYS */;
/*!40000 ALTER TABLE `warehouse_placement_tasks` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `warehouselocations`
--

DROP TABLE IF EXISTS `warehouselocations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `warehouselocations` (
  `LocationId` bigint NOT NULL AUTO_INCREMENT,
  `LocationCode` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `LocationName` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Description` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `IsActive` tinyint(1) NOT NULL,
  `LocationType` varchar(30) NOT NULL DEFAULT 'INSTRUMENT',
  `Zone` varchar(100) DEFAULT NULL,
  `Aisle` varchar(50) DEFAULT NULL,
  `Rack` varchar(50) DEFAULT NULL,
  `BinCode` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `QuantityBox` int DEFAULT NULL,
  PRIMARY KEY (`LocationId`),
  UNIQUE KEY `IX_WarehouseLocations_LocationCode` (`LocationCode`),
  UNIQUE KEY `IX_WarehouseLocations_WarehouseId_StorageType_ZoneCode_AisleCode` (`LocationType`,`Zone`,`Aisle`,`Rack`,`BinCode`)
) ENGINE=InnoDB AUTO_INCREMENT=1084 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `warehouselocations`
--

LOCK TABLES `warehouselocations` WRITE;
/*!40000 ALTER TABLE `warehouselocations` DISABLE KEYS */;
/*!40000 ALTER TABLE `warehouselocations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `warrantyrepairtickets`
--

DROP TABLE IF EXISTS `warrantyrepairtickets`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `warrantyrepairtickets` (
  `WarrantyRepairTicketId` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `TicketCode` varchar(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `OutboundOrderItemId` bigint NOT NULL,
  `RequestedByUserId` bigint NOT NULL,
  `TechnicianId` bigint NOT NULL,
  `IssueDescription` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Status` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Result` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `RequestedAt` datetime(6) NOT NULL,
  `ReportedAt` datetime(6) DEFAULT NULL,
  `Revision` int NOT NULL,
  PRIMARY KEY (`WarrantyRepairTicketId`),
  UNIQUE KEY `IX_WarrantyRepairTickets_TicketCode` (`TicketCode`),
  KEY `IX_WarrantyRepairTickets_OutboundOrderItemId_Status` (`OutboundOrderItemId`,`Status`),
  KEY `IX_WarrantyRepairTickets_RequestedByUserId` (`RequestedByUserId`),
  KEY `IX_WarrantyRepairTickets_TechnicianId` (`TechnicianId`),
  CONSTRAINT `FK_WarrantyRepairTickets_OutboundOrderItems_OutboundOrderItemId` FOREIGN KEY (`OutboundOrderItemId`) REFERENCES `outboundorderitems` (`OutboundOrderItemId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_WarrantyRepairTickets_Users_RequestedByUserId` FOREIGN KEY (`RequestedByUserId`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_WarrantyRepairTickets_Users_TechnicianId` FOREIGN KEY (`TechnicianId`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `warrantyrepairtickets`
--

LOCK TABLES `warrantyrepairtickets` WRITE;
/*!40000 ALTER TABLE `warrantyrepairtickets` DISABLE KEYS */;
/*!40000 ALTER TABLE `warrantyrepairtickets` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping events for database 'pianobeauty'
--

--
-- Dumping routines for database 'pianobeauty'
--
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-15 16:41:10
