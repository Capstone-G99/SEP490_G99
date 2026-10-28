-- MySQL dump 10.13  Distrib 8.0.46, for Win64 (x86_64)
--
-- Host: localhost    Database: PianoBeautyDb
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
INSERT INTO `__efmigrationshistory` VALUES ('20260924162042_InitialCreate','8.0.0'),('20260927030000_AddUserLoginSecurity','8.0.0'),('20260927093337_AddRolePermissions','8.0.0'),('20261004052400_AddReceivingSchema','8.0.10'),('20261005023047_AddStockAdjustmentSchema','8.0.10'),('20261006191204_AddResetPasswordRequested','8.0.10'),('20261007044508_UpdateReceivingWorkflow','8.0.10'),('20261007173908_AddInstrumentStockThresholds','8.0.10'),('20261007190111_AddPurchaseRecommendations','8.0.10'),('20261007193300_AddPurchaseProposals','8.0.10'),('20261007194926_AllowManualPurchaseProposalItems','8.0.10'),('20261008080128_RemoveStockThresholdsAndRecommendations','8.0.10'),('20261008084122_ImplementInboundWorkflow','8.0.10'),('20261008085809_BackfillPurchaseProposalWorkflow','8.0.10'),('20261008091751_AddInstrumentNameToPurchaseFlow','8.0.10'),('20261008150732_AddReceivingQuantityEntries','8.0.10'),('20261008160211_AllowUnexpectedReceivingItems','8.0.10'),('20261008231503_AddReceivingEntryStorageLocation','8.0.10'),('20261009030544_AddSparePartTable','8.0.10'),('20261009030811_AddMinStockThresholdToSparePart','8.0.10'),('20261009031758_AddYearAndOriginToInstrument','8.0.10'),('20261009034320_FixLocationId','8.0.10'),('20261009043412_AddPurchasePriceToProposalItem','8.0.10'),('20261009044326_AddConditionToProposalItem','8.0.10'),('20261009075729_AddPurchaseProposalSparePartItem','8.0.10'),('20261009090000_NormalizePurchaseOrderStatuses','8.0.10'),('20261009090526_AddSparePartNoteTable','8.0.10'),('20261009102627_AddBatchItemSparePartId','8.0.10'),('20261009102902_AddReceivingBatchItemsToDto','8.0.10'),('20261009112402_AddBatchItemIsSparePart','8.0.10'),('20261010051931_AddOutboundOrders','8.0.10'),('20261010062638_AddOutboundOrderAssignment','8.0.10'),('20261010072015_AddLocationIdToSparePart','8.0.10'),('20261010102820_AddStatusAndNotesToOutboundOrderItem','8.0.10'),('20261013145141_SyncCurrentBackendSchema','8.0.10'),('20261014012551_AddSecurePasswordResetWorkflow','8.0.10'),('20261014020827_CreatePasswordResetRequests','8.0.10'),('20261014085630_RemoveTypeCodeAndBrandCode','8.0.10'),('20261014132104_AddBusinessInventoryAndAccounting','8.0.10'),('20261014133216_TrackActualRepairMaterialUsage','8.0.10'),('20261014142919_AuditAndRepairMaterialHandover','8.0.10'),('20261014155203_PreserveHistoricalInstrumentCostBasis','8.0.10'),('20261015040332_AddInstrumentSellingPriceGroups','8.0.10'),('20261015041428_UseModelLevelInstrumentSellingPrices','8.0.10'),('20261015042356_PriceInstrumentsByBrandModelCondition','8.0.10'),('20261015092924_AddDispatchOrderDeliveryWorkflow','8.0.10');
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
  `AccessoryCode` varchar(100) NOT NULL,
  `AccessoryName` varchar(255) NOT NULL,
  `Category` varchar(100) DEFAULT NULL,
  `Brand` varchar(100) DEFAULT NULL,
  `Unit` varchar(50) NOT NULL DEFAULT 'Cái',
  `StockQuantity` int NOT NULL DEFAULT '0',
  `PurchasePrice` decimal(18,2) NOT NULL DEFAULT '0.00',
  `UnitPrice` decimal(18,2) NOT NULL DEFAULT '0.00',
  `LocationId` bigint DEFAULT NULL,
  `Notes` text,
  `CreatedAt` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `UpdatedAt` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`AccessoryId`),
  UNIQUE KEY `IX_accessories_AccessoryCode` (`AccessoryCode`),
  KEY `IX_accessories_LocationId` (`LocationId`),
  CONSTRAINT `FK_accessories_warehouselocations_LocationId` FOREIGN KEY (`LocationId`) REFERENCES `warehouselocations` (`LocationId`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `accessories`
--

LOCK TABLES `accessories` WRITE;
/*!40000 ALTER TABLE `accessories` DISABLE KEYS */;
/*!40000 ALTER TABLE `accessories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `batches`
--

DROP TABLE IF EXISTS `batches`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `batches` (
  `BatchId` bigint NOT NULL AUTO_INCREMENT,
  `BatchCode` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Source` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `SupplierId` bigint DEFAULT NULL,
  `ReceivedDate` datetime(6) DEFAULT NULL,
  `Notes` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  `ExpectedShipDate` datetime(6) DEFAULT NULL,
  `OrderDate` datetime(6) DEFAULT NULL,
  `PaymentMethod` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `Status` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `TotalQuantity` int NOT NULL DEFAULT '0',
  `ParentBatchId` bigint DEFAULT NULL,
  `PurchaseProposalId` bigint DEFAULT NULL,
  PRIMARY KEY (`BatchId`),
  UNIQUE KEY `IX_Batches_BatchCode` (`BatchCode`),
  UNIQUE KEY `IX_Batches_PurchaseProposalId` (`PurchaseProposalId`),
  KEY `IX_Batches_SupplierId` (`SupplierId`),
  KEY `IX_Batches_ParentBatchId` (`ParentBatchId`),
  CONSTRAINT `FK_Batches_Batches_ParentBatchId` FOREIGN KEY (`ParentBatchId`) REFERENCES `batches` (`BatchId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_Batches_PurchaseProposals_PurchaseProposalId` FOREIGN KEY (`PurchaseProposalId`) REFERENCES `purchaseproposals` (`PurchaseProposalId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_Batches_Suppliers_SupplierId` FOREIGN KEY (`SupplierId`) REFERENCES `suppliers` (`SupplierId`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `batches`
--

LOCK TABLES `batches` WRITE;
/*!40000 ALTER TABLE `batches` DISABLE KEYS */;
/*!40000 ALTER TABLE `batches` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `batchitems`
--

DROP TABLE IF EXISTS `batchitems`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `batchitems` (
  `BatchItemId` bigint NOT NULL AUTO_INCREMENT,
  `BatchId` bigint NOT NULL,
  `Condition` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `InstrumentTypeId` bigint NOT NULL,
  `ModelId` bigint NOT NULL,
  `SerialNumber` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `Quantity` int NOT NULL,
  `Year` int DEFAULT NULL,
  `Origin` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `ProposedPurchasePrice` decimal(65,30) NOT NULL,
  `InstrumentName` varchar(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `SparePartId` bigint DEFAULT NULL,
  `IsSparePart` tinyint(1) NOT NULL DEFAULT '0',
  `PackageQuantity` int DEFAULT NULL,
  `QuantityPerPackage` int DEFAULT NULL,
  PRIMARY KEY (`BatchItemId`),
  KEY `IX_BatchItems_BatchId` (`BatchId`),
  KEY `IX_BatchItems_InstrumentTypeId` (`InstrumentTypeId`),
  KEY `IX_BatchItems_ModelId` (`ModelId`),
  KEY `IX_BatchItems_SparePartId` (`SparePartId`),
  CONSTRAINT `FK_BatchItems_Batches_BatchId` FOREIGN KEY (`BatchId`) REFERENCES `batches` (`BatchId`) ON DELETE CASCADE,
  CONSTRAINT `FK_BatchItems_InstrumentModels_ModelId` FOREIGN KEY (`ModelId`) REFERENCES `instrumentmodels` (`ModelId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_BatchItems_InstrumentTypes_InstrumentTypeId` FOREIGN KEY (`InstrumentTypeId`) REFERENCES `instrumenttypes` (`InstrumentTypeId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_BatchItems_SpareParts_SparePartId` FOREIGN KEY (`SparePartId`) REFERENCES `spareparts` (`SparePartId`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `batchitems`
--

LOCK TABLES `batchitems` WRITE;
/*!40000 ALTER TABLE `batchitems` DISABLE KEYS */;
/*!40000 ALTER TABLE `batchitems` ENABLE KEYS */;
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
) ENGINE=InnoDB AUTO_INCREMENT=19 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `brands`
--

LOCK TABLES `brands` WRITE;
/*!40000 ALTER TABLE `brands` DISABLE KEYS */;
INSERT INTO `brands` VALUES (9,'DIAPASON',NULL,1,'2026-10-26 15:33:38.809496','2026-10-26 15:33:38.809558'),(10,'Yamaha','Thương hiệu Yamaha',1,'2026-10-26 15:40:30.934372','2026-10-26 15:40:30.934372'),(11,'Kawai','Thương hiệu Kawai',1,'2026-10-26 15:40:30.951656','2026-10-26 15:40:30.951656'),(12,'Steinway & Sons','Thương hiệu Steinway & Sons',1,'2026-10-26 15:40:30.965618','2026-10-26 15:40:30.965618'),(13,'Roland','Thương hiệu Roland',1,'2026-10-26 15:40:30.983194','2026-10-26 15:40:30.983194'),(14,'Casio','Thương hiệu Casio',1,'2026-10-26 15:40:30.998417','2026-10-26 15:40:30.998418'),(15,'ETERNA','Thương hiệu ETERNA',1,'2026-10-26 15:44:37.778624','2026-10-26 15:44:37.778624'),(16,'GERSHWIN','Thương hiệu GERSHWIN',1,'2026-10-26 15:44:37.859085','2026-10-26 15:44:37.859085'),(17,'GORS & KALLMANN','Thương hiệu GORS & KALLMANN',1,'2026-10-26 15:44:37.926638','2026-10-26 15:44:37.926638'),(18,'KAISER','Thương hiệu KAISER',1,'2026-10-26 15:44:38.007165','2026-10-26 15:44:38.007165');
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
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `businessauditentries`
--

LOCK TABLES `businessauditentries` WRITE;
/*!40000 ALTER TABLE `businessauditentries` DISABLE KEYS */;
INSERT INTO `businessauditentries` VALUES (1,'InstrumentSellingPriceGroup',1,'SellingPrice','','85000000',1,'2026-10-27 02:53:07.870069'),(2,'DispatchOrder',1,'Update','PendingDispatch; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0',1,'2026-10-27 08:35:49.887168'),(3,'DispatchOrder',1,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0',1,'2026-10-27 08:58:53.765532'),(4,'DispatchOrder',1,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0',1,'2026-10-27 09:59:41.566481'),(5,'DispatchOrder',1,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0',1,'2026-10-27 10:00:56.151356'),(6,'DispatchOrder',1,'Update','Delivering; Unpaid; deposit=0.00','Delivered; Unpaid; deposit=0',1,'2026-10-27 10:01:55.216714'),(7,'DispatchOrder',1,'Update','Delivered; Unpaid; deposit=0.00','Delivered; Paid; deposit=0.00',1,'2026-10-27 10:02:11.551247');
/*!40000 ALTER TABLE `businessauditentries` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `cashentries`
--

DROP TABLE IF EXISTS `cashentries`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `cashentries` (
  `CashEntryId` bigint NOT NULL AUTO_INCREMENT,
  `RequestKey` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `MoneySourceId` bigint NOT NULL,
  `Direction` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Category` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `SalesChannel` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Amount` decimal(18,2) NOT NULL,
  `OccurredAt` datetime(6) NOT NULL,
  `OutboundOrderId` bigint DEFAULT NULL,
  `PayrollEntryId` bigint DEFAULT NULL,
  `Notes` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `CreatedBy` bigint NOT NULL,
  PRIMARY KEY (`CashEntryId`),
  UNIQUE KEY `IX_CashEntries_RequestKey` (`RequestKey`),
  KEY `IX_CashEntries_MoneySourceId` (`MoneySourceId`),
  KEY `IX_CashEntries_OutboundOrderId` (`OutboundOrderId`),
  KEY `IX_CashEntries_PayrollEntryId` (`PayrollEntryId`),
  CONSTRAINT `FK_CashEntries_MoneySources_MoneySourceId` FOREIGN KEY (`MoneySourceId`) REFERENCES `moneysources` (`MoneySourceId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_CashEntries_OutboundOrders_OutboundOrderId` FOREIGN KEY (`OutboundOrderId`) REFERENCES `outboundorders` (`OutboundOrderId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_CashEntries_PayrollEntries_PayrollEntryId` FOREIGN KEY (`PayrollEntryId`) REFERENCES `payrollentries` (`PayrollEntryId`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `cashentries`
--

LOCK TABLES `cashentries` WRITE;
/*!40000 ALTER TABLE `cashentries` DISABLE KEYS */;
/*!40000 ALTER TABLE `cashentries` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `commercial_invoices`
--

DROP TABLE IF EXISTS `commercial_invoices`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `commercial_invoices` (
  `invoice_id` bigint NOT NULL AUTO_INCREMENT,
  `invoice_no` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `contract_no` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `contract_id` bigint DEFAULT NULL,
  `invoice_date` date DEFAULT NULL,
  `seller_name` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `seller_address` text COLLATE utf8mb4_unicode_ci,
  `buyer_name` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `buyer_address` text COLLATE utf8mb4_unicode_ci,
  `port_of_loading` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `port_of_discharge` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `total_units` int NOT NULL DEFAULT '0',
  `total_amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `currency` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'JPY',
  `reconciliation_status` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `reconciliation_summary` text COLLATE utf8mb4_unicode_ci,
  `status` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Confirmed',
  `items_json` longtext COLLATE utf8mb4_unicode_ci,
  `payment_note_json` longtext COLLATE utf8mb4_unicode_ci,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `final_total_amount` decimal(18,2) DEFAULT NULL,
  `shortage_resolution` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `shortage_deducted_amount` decimal(18,2) DEFAULT '0.00',
  `exchange_rate` decimal(18,4) DEFAULT '165.0000',
  `receiving_record_id` bigint DEFAULT NULL,
  `receiving_code` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `compensation_status` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `compensation_note` text COLLATE utf8mb4_unicode_ci,
  `receiving_record_json` longtext COLLATE utf8mb4_unicode_ci,
  PRIMARY KEY (`invoice_id`),
  KEY `idx_invoices_no` (`invoice_no`),
  KEY `idx_invoices_contract_no` (`contract_no`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `commercial_invoices`
--

LOCK TABLES `commercial_invoices` WRITE;
/*!40000 ALTER TABLE `commercial_invoices` DISABLE KEYS */;
INSERT INTO `commercial_invoices` VALUES (1,'EP-260707','EP-260707',1,'2026-06-26','EPCO INC.','1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN','SUNRISE IMPORT EXPORT TRADING DEVELOPMENT LIMITED COMPANY','Lot GH 17, Tan Vien Resettlement Area, An Thang Commune, An Lao District, Hai Phong City, Vietnam','YOKOHAMA DATE OF SHIPMENT','CAT LAI',98,1700000.00,'JPY','DISCREPANCY','{\"status\":\"MATCHED\",\"statusText\":\"Trùng khớp thông tin (Có 2 sản phẩm thiếu số Serial)\",\"matchedCount\":97,\"missingInfoCount\":2,\"shortageCount\":0,\"excessCount\":0,\"mismatchCount\":0,\"priceMismatchCount\":0,\"contractUnits\":98,\"invoiceUnits\":98,\"unitsDiff\":0,\"contractAmount\":1700000,\"invoiceAmount\":1700000,\"amountDiff\":0,\"currency\":\"JPY\"}','Completed','[{\"no\":1,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"DIAPASON\",\"modelNo\":\"132SW\",\"serialNo\":\"90892\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":7000},{\"no\":2,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"ETERNA\",\"modelNo\":\"10\",\"serialNo\":\"28426\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":7000},{\"no\":3,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"GERSHWIN\",\"modelNo\":\"No800\",\"serialNo\":\"25570\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":7000},{\"no\":4,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"GORS & KALLMANN\",\"modelNo\":\"GK1300\",\"serialNo\":\"42202\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":7000},{\"no\":5,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAISER\",\"modelNo\":\"K1A\",\"serialNo\":\"834803\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":7000},{\"no\":6,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"BL31\",\"serialNo\":\"K934246\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":13000},{\"no\":7,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"BL51\",\"serialNo\":\"628385\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":15000},{\"no\":8,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"BL61\",\"serialNo\":\"K640919\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":15000},{\"no\":9,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"KU1B\",\"serialNo\":\"421937\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":9000},{\"no\":10,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"US63H\",\"serialNo\":\"1877719\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":47000},{\"no\":11,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U1E\",\"serialNo\":\"715714\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":16000},{\"no\":12,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U1E\",\"serialNo\":\"635133\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":16000},{\"no\":13,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U1H\",\"serialNo\":\"2320645\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":27000},{\"no\":14,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U1H\",\"serialNo\":\"2242213\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":27000},{\"no\":15,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U1H\",\"serialNo\":\"1636156\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":24000},{\"no\":16,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U3E\",\"serialNo\":\"932042\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":18000},{\"no\":17,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U3E\",\"serialNo\":\"1001261\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":18000},{\"no\":18,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U3H\",\"serialNo\":\"2326486\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":46000},{\"no\":19,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U3H\",\"serialNo\":\"2204585\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":46000},{\"no\":20,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U3H\",\"serialNo\":\"2636366\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":46000},{\"no\":21,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U5AS\",\"serialNo\":\"5395273\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":40000},{\"no\":22,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"UX\",\"serialNo\":\"2549221\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":44000},{\"no\":23,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"UX3\",\"serialNo\":\"3747124\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":90000},{\"no\":24,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"UX3\",\"serialNo\":\"3753744\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":90000},{\"no\":25,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"W106B\",\"serialNo\":\"3398778\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":49000},{\"no\":26,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"W106B\",\"serialNo\":\"3399624\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":44000},{\"no\":27,\"usedInstrument\":\"DIGITAL GRAND PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"DGP1\",\"serialNo\":\"1067\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":12000},{\"no\":28,\"usedInstrument\":\"DIGITAL GRAND PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"DGP1\",\"serialNo\":\"1383\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":12000},{\"no\":29,\"usedInstrument\":\"DIGITAL GRAND PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"DGP7\",\"serialNo\":\"1167\",\"quantity\":1,\"year\":2004,\"origin\":\"JPN\",\"price\":21000},{\"no\":30,\"usedInstrument\":\"DIGITAL UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CA9800GP\",\"serialNo\":\"E167707\",\"quantity\":1,\"year\":2017,\"origin\":\"IND\",\"price\":31000},{\"no\":31,\"usedInstrument\":\"DIGITAL UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"LX706GPSR\",\"serialNo\":\"Z9N3356\",\"quantity\":1,\"year\":2022,\"origin\":\"MYS\",\"price\":36000},{\"no\":32,\"usedInstrument\":\"DIGITAL UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"DUP1\",\"serialNo\":\"10852\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":11000},{\"no\":33,\"usedInstrument\":\"DIGITAL UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"DUP5\",\"serialNo\":\"25776\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":12000},{\"no\":34,\"usedInstrument\":\"DIGITAL UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"NU1\",\"serialNo\":\"JZSY01074\",\"quantity\":1,\"year\":2012,\"origin\":\"CHN\",\"price\":35000},{\"no\":35,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"EL900\",\"serialNo\":\"9355\",\"quantity\":1,\"year\":1998,\"origin\":\"JPN\",\"price\":9000},{\"no\":36,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELB01\",\"serialNo\":\"JCPO01127\",\"quantity\":1,\"year\":2009,\"origin\":\"IND\",\"price\":4000},{\"no\":37,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01\",\"serialNo\":\"JALM01701384\",\"quantity\":1,\"year\":2005,\"origin\":\"JPN\",\"price\":15000},{\"no\":38,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01\",\"serialNo\":\"JAQX01099\",\"quantity\":1,\"year\":2010,\"origin\":\"JPN\",\"price\":15000},{\"no\":39,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01\",\"serialNo\":\"JALM01769\",\"quantity\":1,\"year\":2005,\"origin\":\"JPN\",\"price\":15000},{\"no\":40,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01\",\"serialNo\":\"JALN01233\",\"quantity\":1,\"year\":2006,\"origin\":\"JPN\",\"price\":15000},{\"no\":41,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01\",\"serialNo\":\"JALN01220\",\"quantity\":1,\"year\":2005,\"origin\":\"JPN\",\"price\":15000},{\"no\":42,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01\",\"serialNo\":\"JAQO01019\",\"quantity\":1,\"year\":2010,\"origin\":\"JPN\",\"price\":15000},{\"no\":43,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01C\",\"serialNo\":\"JAKH01239\",\"quantity\":1,\"year\":2004,\"origin\":\"JPN\",\"price\":26000},{\"no\":44,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01C\",\"serialNo\":\"JAKI01319\",\"quantity\":1,\"year\":2004,\"origin\":\"JPN\",\"price\":26000},{\"no\":45,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01U\",\"serialNo\":\"JASY01081\",\"quantity\":1,\"year\":2012,\"origin\":\"JPN\",\"price\":15000},{\"no\":46,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"AP420\",\"serialNo\":\"\",\"quantity\":1,\"year\":2012,\"origin\":\"CHN\",\"price\":7000},{\"no\":47,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"AP450BN\",\"serialNo\":\"920BDC137014624\",\"quantity\":1,\"year\":2013,\"origin\":\"CHN\",\"price\":7000},{\"no\":48,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"AP470WE\",\"serialNo\":\"943CDC122002681BED\",\"quantity\":1,\"year\":2022,\"origin\":\"CHN\",\"price\":9000},{\"no\":49,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"AP60\",\"serialNo\":\"8453\",\"quantity\":1,\"year\":2000,\"origin\":\"JPN\",\"price\":5000},{\"no\":50,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX135BK\",\"serialNo\":\"916ADC123025373\",\"quantity\":1,\"year\":2012,\"origin\":\"CHN\",\"price\":4000},{\"no\":51,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX2000GP\",\"serialNo\":\"941DDC124053662CEF\",\"quantity\":1,\"year\":2022,\"origin\":\"CHN\",\"price\":8000},{\"no\":52,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX350\",\"serialNo\":\"921ADC168042642\",\"quantity\":1,\"year\":2016,\"origin\":\"CHN\",\"price\":4000},{\"no\":53,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX500L\",\"serialNo\":\"不明\",\"quantity\":1,\"year\":2003,\"origin\":\"CHN\",\"price\":4000},{\"no\":54,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX720\",\"serialNo\":\"8023499R\",\"quantity\":1,\"year\":2007,\"origin\":\"CHN\",\"price\":5000},{\"no\":55,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX730BK\",\"serialNo\":\"902ADC116072917\",\"quantity\":1,\"year\":2011,\"origin\":\"CHN\",\"price\":6000},{\"no\":56,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX750BK\",\"serialNo\":\"\",\"quantity\":1,\"year\":2013,\"origin\":\"CHN\",\"price\":6000},{\"no\":57,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CN24R\",\"serialNo\":\"E107019\",\"quantity\":1,\"year\":2014,\"origin\":\"IND\",\"price\":8000},{\"no\":58,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KORG\",\"modelNo\":\"C40\",\"serialNo\":\"213\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":4000},{\"no\":59,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KORG\",\"modelNo\":\"C6000\",\"serialNo\":\"3025\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":5000},{\"no\":60,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KORG\",\"modelNo\":\"LP180\",\"serialNo\":\"10499\",\"quantity\":1,\"year\":2015,\"origin\":\"CHN\",\"price\":5000},{\"no\":61,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"F120WH\",\"serialNo\":\"Z3B0847\",\"quantity\":1,\"year\":2011,\"origin\":\"IND\",\"price\":12000},{\"no\":62,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP205MH\",\"serialNo\":\"ZX11542\",\"quantity\":1,\"year\":2008,\"origin\":\"JPN\",\"price\":10000},{\"no\":63,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP245D\",\"serialNo\":\"ZL 52413\",\"quantity\":1,\"year\":1998,\"origin\":\"JPN\",\"price\":6000},{\"no\":64,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP2880\",\"serialNo\":\"ZG90959\",\"quantity\":1,\"year\":1994,\"origin\":\"JPN\",\"price\":6000},{\"no\":65,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP305GP\",\"serialNo\":\"ZZ51729\",\"quantity\":1,\"year\":2010,\"origin\":\"JPN\",\"price\":16000},{\"no\":66,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP506\",\"serialNo\":\"Z7D0286\",\"quantity\":1,\"year\":2013,\"origin\":\"JPN\",\"price\":20000},{\"no\":67,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP508\",\"serialNo\":\"Z3E0958\",\"quantity\":1,\"year\":2014,\"origin\":\"JPN\",\"price\":22000},{\"no\":68,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP605GP\",\"serialNo\":\"Z0J4020\",\"quantity\":1,\"year\":2018,\"origin\":\"IND\",\"price\":26000},{\"no\":69,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP704LA\",\"serialNo\":\"Z0N5352\",\"quantity\":1,\"year\":2021,\"origin\":\"MYS\",\"price\":30000},{\"no\":70,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"KR570\",\"serialNo\":\"ZJ03770\",\"quantity\":1,\"year\":1996,\"origin\":\"JPN\",\"price\":7000},{\"no\":71,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP120\",\"serialNo\":\"670342\",\"quantity\":1,\"year\":2004,\"origin\":\"IND\",\"price\":10000},{\"no\":72,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP156\",\"serialNo\":\"27709\",\"quantity\":1,\"year\":1996,\"origin\":\"JPN\",\"price\":7000},{\"no\":73,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP156\",\"serialNo\":\"41491\",\"quantity\":1,\"year\":1997,\"origin\":\"JPN\",\"price\":7000},{\"no\":74,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP156\",\"serialNo\":\"30419\",\"quantity\":1,\"year\":1996,\"origin\":\"JPN\",\"price\":7000},{\"no\":75,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP230R\",\"serialNo\":\"JCOM01147\",\"quantity\":1,\"year\":2008,\"origin\":\"IND\",\"price\":12000},{\"no\":76,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP240\",\"serialNo\":\"JCMY01112\",\"quantity\":1,\"year\":2006,\"origin\":\"IND\",\"price\":12000},{\"no\":77,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP280C\",\"serialNo\":\"JCLJ01226\",\"quantity\":1,\"year\":2005,\"origin\":\"IND\",\"price\":13000},{\"no\":78,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP330M\",\"serialNo\":\"JCQZ01069\",\"quantity\":1,\"year\":2010,\"origin\":\"IND\",\"price\":14000},{\"no\":79,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP470R\",\"serialNo\":\"JCSM01414\",\"quantity\":1,\"year\":2012,\"origin\":\"IND\",\"price\":18000},{\"no\":80,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP470R\",\"serialNo\":\"JCSP01120\",\"quantity\":1,\"year\":2012,\"origin\":\"IND\",\"price\":18000},{\"no\":81,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP545WA\",\"serialNo\":\"JCVY01013\",\"quantity\":1,\"year\":2015,\"origin\":\"IND\",\"price\":20000},{\"no\":82,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP550\",\"serialNo\":\"26746\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":5000},{\"no\":83,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP575PE\",\"serialNo\":\"JCUK01059\",\"quantity\":1,\"year\":2014,\"origin\":\"IND\",\"price\":24000},{\"no\":84,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP575WA\",\"serialNo\":\"JCVO01089\",\"quantity\":1,\"year\":2015,\"origin\":\"IND\",\"price\":24000},{\"no\":85,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP675\",\"serialNo\":\"JCYY01050\",\"quantity\":1,\"year\":2018,\"origin\":\"IND\",\"price\":31000},{\"no\":86,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP675R\",\"serialNo\":\"JCXZ01089\",\"quantity\":1,\"year\":2017,\"origin\":\"IND\",\"price\":31000},{\"no\":87,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP870\",\"serialNo\":\"7430\",\"quantity\":1,\"year\":2000,\"origin\":\"JPN\",\"price\":4000},{\"no\":88,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CVP35\",\"serialNo\":\"3470\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":2000},{\"no\":89,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CVP45\",\"serialNo\":\"3223\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":2000},{\"no\":90,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CVP70\",\"serialNo\":\"1658\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":2000},{\"no\":91,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CVP96\",\"serialNo\":\"19496\",\"quantity\":1,\"year\":1999,\"origin\":\"JPN\",\"price\":2000},{\"no\":92,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"P120\",\"serialNo\":\"JAKX01011\",\"quantity\":1,\"year\":2004,\"origin\":\"JPN\",\"price\":5000},{\"no\":93,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"P80\",\"serialNo\":\"19177\",\"quantity\":1,\"year\":2000,\"origin\":\"JPN\",\"price\":4000},{\"no\":94,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP143B\",\"serialNo\":\"JCXI01120\",\"quantity\":1,\"year\":2017,\"origin\":\"IND\",\"price\":16000},{\"no\":95,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP151C\",\"serialNo\":\"JCMJ01291\",\"quantity\":1,\"year\":2006,\"origin\":\"IND\",\"price\":9000},{\"no\":96,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP160\",\"serialNo\":\"JCOK01256\",\"quantity\":1,\"year\":2008,\"origin\":\"IND\",\"price\":10000},{\"no\":97,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP161\",\"serialNo\":\"JINCSJ01188\",\"quantity\":1,\"year\":2012,\"origin\":\"IND\",\"price\":12000},{\"no\":98,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP161B\",\"serialNo\":\"KINCSI01134\",\"quantity\":1,\"year\":2012,\"origin\":\"IND\",\"price\":22000},{\"no\":99,\"usedInstrument\":\"PIANO BENCH\",\"condition\":\"Used\",\"maker\":\"\",\"modelNo\":\"\",\"serialNo\":\"\",\"quantity\":60,\"year\":null,\"origin\":\"\",\"price\":0}]',NULL,'2026-10-26 11:18:26','2026-10-26 15:44:39',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL);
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `customerreturns`
--

LOCK TABLES `customerreturns` WRITE;
/*!40000 ALTER TABLE `customerreturns` DISABLE KEYS */;
/*!40000 ALTER TABLE `customerreturns` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `discrepancyreports`
--

DROP TABLE IF EXISTS `discrepancyreports`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `discrepancyreports` (
  `DiscrepancyReportId` bigint NOT NULL AUTO_INCREMENT,
  `BatchId` bigint NOT NULL,
  `ReceivingRecordId` bigint NOT NULL,
  `CreatedBy` bigint NOT NULL,
  `Notes` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Status` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  `DecisionNotes` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `ReviewedAt` datetime(6) DEFAULT NULL,
  `ReviewedBy` bigint DEFAULT NULL,
  `SupplementalBatchId` bigint DEFAULT NULL,
  PRIMARY KEY (`DiscrepancyReportId`),
  KEY `IX_DiscrepancyReports_BatchId` (`BatchId`),
  KEY `IX_DiscrepancyReports_CreatedBy` (`CreatedBy`),
  KEY `IX_DiscrepancyReports_ReceivingRecordId` (`ReceivingRecordId`),
  KEY `IX_DiscrepancyReports_ReviewedBy` (`ReviewedBy`),
  KEY `IX_DiscrepancyReports_SupplementalBatchId` (`SupplementalBatchId`),
  CONSTRAINT `FK_DiscrepancyReports_Batches_BatchId` FOREIGN KEY (`BatchId`) REFERENCES `batches` (`BatchId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_DiscrepancyReports_Batches_SupplementalBatchId` FOREIGN KEY (`SupplementalBatchId`) REFERENCES `batches` (`BatchId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_DiscrepancyReports_ReceivingRecords_ReceivingRecordId` FOREIGN KEY (`ReceivingRecordId`) REFERENCES `receivingrecords` (`ReceivingRecordId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_DiscrepancyReports_Users_CreatedBy` FOREIGN KEY (`CreatedBy`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_DiscrepancyReports_Users_ReviewedBy` FOREIGN KEY (`ReviewedBy`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `discrepancyreports`
--

LOCK TABLES `discrepancyreports` WRITE;
/*!40000 ALTER TABLE `discrepancyreports` DISABLE KEYS */;
/*!40000 ALTER TABLE `discrepancyreports` ENABLE KEYS */;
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
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `dispatchorders`
--

LOCK TABLES `dispatchorders` WRITE;
/*!40000 ALTER TABLE `dispatchorders` DISABLE KEYS */;
INSERT INTO `dispatchorders` VALUES (1,8,'Delivered','Paid',0.00,6,'2026-10-27 05:54:38.770738','2026-10-27 10:02:11.548465','2026-10-27 08:35:49.883855','2026-10-27 10:01:55.214732',NULL,NULL);
/*!40000 ALTER TABLE `dispatchorders` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `inspectionitems`
--

DROP TABLE IF EXISTS `inspectionitems`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `inspectionitems` (
  `InspectionItemId` bigint NOT NULL AUTO_INCREMENT,
  `InspectionId` bigint NOT NULL,
  `Criterion` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Result` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Notes` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  PRIMARY KEY (`InspectionItemId`),
  KEY `IX_InspectionItems_InspectionId` (`InspectionId`),
  CONSTRAINT `FK_InspectionItems_Inspections_InspectionId` FOREIGN KEY (`InspectionId`) REFERENCES `inspections` (`InspectionId`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `inspectionitems`
--

LOCK TABLES `inspectionitems` WRITE;
/*!40000 ALTER TABLE `inspectionitems` DISABLE KEYS */;
/*!40000 ALTER TABLE `inspectionitems` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `inspections`
--

DROP TABLE IF EXISTS `inspections`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `inspections` (
  `InspectionId` bigint NOT NULL AUTO_INCREMENT,
  `InstrumentId` bigint NOT NULL,
  `InspectorId` bigint NOT NULL,
  `InspectionType` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Result` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `InspectionDate` datetime(6) NOT NULL,
  `Notes` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `CreatedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`InspectionId`),
  KEY `IX_Inspections_InspectionDate` (`InspectionDate`),
  KEY `IX_Inspections_InspectorId` (`InspectorId`),
  KEY `IX_Inspections_InstrumentId` (`InstrumentId`),
  CONSTRAINT `FK_Inspections_Instruments_InstrumentId` FOREIGN KEY (`InstrumentId`) REFERENCES `instruments` (`InstrumentId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_Inspections_Users_InspectorId` FOREIGN KEY (`InspectorId`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `inspections`
--

LOCK TABLES `inspections` WRITE;
/*!40000 ALTER TABLE `inspections` DISABLE KEYS */;
/*!40000 ALTER TABLE `inspections` ENABLE KEYS */;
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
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
) ENGINE=InnoDB AUTO_INCREMENT=27 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `instrumentmodels`
--

LOCK TABLES `instrumentmodels` WRITE;
/*!40000 ALTER TABLE `instrumentmodels` DISABLE KEYS */;
INSERT INTO `instrumentmodels` VALUES (7,9,4,'132SW',NULL,1,'2026-10-26 15:39:46.341493','2026-10-26 15:39:46.341530'),(8,10,4,'U3H',NULL,1,'2026-10-26 15:40:31.023022','2026-10-26 15:40:31.023022'),(9,10,4,'U1H',NULL,1,'2026-10-26 15:40:31.035950','2026-10-26 15:40:31.035950'),(10,10,4,'UX',NULL,1,'2026-10-26 15:40:31.048406','2026-10-26 15:40:31.048406'),(11,10,4,'Standard',NULL,1,'2026-10-26 15:40:31.060528','2026-10-26 15:40:31.060528'),(12,10,5,'C3',NULL,1,'2026-10-26 15:40:31.072096','2026-10-26 15:40:31.072096'),(13,10,5,'G2',NULL,1,'2026-10-26 15:40:31.083334','2026-10-26 15:40:31.083334'),(14,11,4,'BL-61',NULL,1,'2026-10-26 15:40:31.093929','2026-10-26 15:40:31.093929'),(15,11,4,'BL-71',NULL,1,'2026-10-26 15:40:31.104585','2026-10-26 15:40:31.104585'),(16,11,4,'Standard',NULL,1,'2026-10-26 15:40:31.114891','2026-10-26 15:40:31.114892'),(17,15,4,'10',NULL,1,'2026-10-26 15:44:37.801970','2026-10-26 15:44:37.801970'),(18,16,4,'No800',NULL,1,'2026-10-26 15:44:37.879275','2026-10-26 15:44:37.879275'),(19,17,4,'GK1300',NULL,1,'2026-10-26 15:44:37.946424','2026-10-26 15:44:37.946424'),(20,18,4,'K1A',NULL,1,'2026-10-26 15:44:38.024977','2026-10-26 15:44:38.024977'),(21,11,4,'BL31',NULL,1,'2026-10-26 15:44:38.083891','2026-10-26 15:44:38.083891'),(22,11,4,'BL51',NULL,1,'2026-10-26 15:44:38.145383','2026-10-26 15:44:38.145383'),(23,11,4,'BL61',NULL,1,'2026-10-26 15:44:38.208117','2026-10-26 15:44:38.208118'),(24,11,4,'KU1B',NULL,1,'2026-10-26 15:44:38.271557','2026-10-26 15:44:38.271557'),(25,11,4,'US63H',NULL,1,'2026-10-26 15:44:38.360580','2026-10-26 15:44:38.360580'),(26,10,4,'U1E',NULL,1,'2026-10-26 15:44:38.414029','2026-10-26 15:44:38.414029');
/*!40000 ALTER TABLE `instrumentmodels` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `instrumentpriceversions`
--

DROP TABLE IF EXISTS `instrumentpriceversions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `instrumentpriceversions` (
  `InstrumentPriceVersionId` bigint NOT NULL AUTO_INCREMENT,
  `ModelId` bigint NOT NULL,
  `Condition` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Version` int NOT NULL,
  `PurchasePrice` decimal(18,2) NOT NULL,
  `SellingPrice` decimal(18,2) DEFAULT NULL,
  `IsSurplus` tinyint(1) NOT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`InstrumentPriceVersionId`),
  UNIQUE KEY `IX_InstrumentPriceVersions_ModelId_Condition_Version` (`ModelId`,`Condition`,`Version`),
  CONSTRAINT `FK_InstrumentPriceVersions_InstrumentModels_ModelId` FOREIGN KEY (`ModelId`) REFERENCES `instrumentmodels` (`ModelId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=21 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `instrumentpriceversions`
--

LOCK TABLES `instrumentpriceversions` WRITE;
/*!40000 ALTER TABLE `instrumentpriceversions` DISABLE KEYS */;
INSERT INTO `instrumentpriceversions` VALUES (7,7,'Used',1,1152749.00,NULL,0,'2026-10-26 15:44:37.430659'),(8,17,'Used',1,1152749.00,NULL,0,'2026-10-26 15:44:37.834448'),(9,18,'Used',1,1152749.00,NULL,0,'2026-10-26 15:44:37.906427'),(10,19,'Used',1,1152749.00,NULL,0,'2026-10-26 15:44:37.983184'),(11,20,'Used',1,1152749.00,NULL,0,'2026-10-26 15:44:38.061327'),(12,21,'Used',1,2140819.00,NULL,0,'2026-10-26 15:44:38.113699'),(13,22,'Used',1,2470176.00,NULL,0,'2026-10-26 15:44:38.182432'),(14,23,'Used',1,2470176.00,NULL,0,'2026-10-26 15:44:38.244242'),(15,24,'Used',1,1482106.00,NULL,0,'2026-10-26 15:44:38.303342'),(16,25,'Used',1,7739885.00,NULL,0,'2026-10-26 15:44:38.392837'),(17,26,'Used',1,2634854.00,NULL,0,'2026-10-26 15:44:38.456989'),(18,9,'Used',1,4446317.00,NULL,0,'2026-10-26 15:44:38.521157'),(19,23,'Repaired',1,2470176.00,NULL,0,'2026-10-27 05:53:48.648305'),(20,22,'Repaired',1,2470176.00,NULL,0,'2026-10-27 05:53:52.741147');
/*!40000 ALTER TABLE `instrumentpriceversions` ENABLE KEYS */;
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
  `BatchId` bigint DEFAULT NULL,
  `InstrumentTypeId` bigint NOT NULL,
  `ModelId` bigint NOT NULL,
  `SerialNumber` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Color` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Size` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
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
  PRIMARY KEY (`InstrumentId`),
  UNIQUE KEY `IX_Instruments_InventoryNumber` (`InventoryNumber`),
  KEY `IX_Instruments_BatchId` (`BatchId`),
  KEY `IX_Instruments_Condition` (`Condition`),
  KEY `IX_Instruments_InstrumentTypeId` (`InstrumentTypeId`),
  KEY `IX_Instruments_LocationId` (`LocationId`),
  KEY `IX_Instruments_ModelId` (`ModelId`),
  KEY `IX_Instruments_SerialNumber` (`SerialNumber`),
  KEY `IX_Instruments_Status` (`Status`),
  KEY `IX_Instruments_InstrumentPriceVersionId` (`InstrumentPriceVersionId`),
  CONSTRAINT `FK_Instruments_Batches_BatchId` FOREIGN KEY (`BatchId`) REFERENCES `batches` (`BatchId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_Instruments_InstrumentModels_ModelId` FOREIGN KEY (`ModelId`) REFERENCES `instrumentmodels` (`ModelId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_Instruments_InstrumentPriceVersions_InstrumentPriceVersionId` FOREIGN KEY (`InstrumentPriceVersionId`) REFERENCES `instrumentpriceversions` (`InstrumentPriceVersionId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_Instruments_InstrumentTypes_InstrumentTypeId` FOREIGN KEY (`InstrumentTypeId`) REFERENCES `instrumenttypes` (`InstrumentTypeId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_Instruments_WarehouseLocations_LocationId` FOREIGN KEY (`LocationId`) REFERENCES `warehouselocations` (`LocationId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `instruments`
--

LOCK TABLES `instruments` WRITE;
/*!40000 ALTER TABLE `instruments` DISABLE KEYS */;
INSERT INTO `instruments` VALUES (1,'INS-20261026-7154-1',NULL,4,7,'90892',NULL,NULL,'Used',1152749.00,1152749.00,'Reserved',13,'Nhập kho từ phiếu REC-EP-260707 (Invoice: EP-260707 | Giá gốc: ¥7.000 JPY | Tỷ giá: 164.678397)','2026-10-26 15:44:37.406513','2026-10-26 16:47:30.666257',NULL,NULL,7,0,0,'2026-10-26 15:44:37.402956',0.00),(2,'INS-20261026-4345-2',NULL,4,17,'28426',NULL,NULL,'Used',1152749.00,1152749.00,'Reserved',23,'Nhập kho từ phiếu REC-EP-260707 (Invoice: EP-260707 | Giá gốc: ¥7.000 JPY | Tỷ giá: 164.678397)','2026-10-26 15:44:37.831454','2026-10-26 16:47:30.785125',NULL,NULL,8,0,0,'2026-10-26 15:44:37.831413',0.00),(3,'INS-20261026-3116-3',NULL,4,18,'25570',NULL,NULL,'Used',1152749.00,1152749.00,'Reserved',22,'Nhập kho từ phiếu REC-EP-260707 (Invoice: EP-260707 | Giá gốc: ¥7.000 JPY | Tỷ giá: 164.678397)','2026-10-26 15:44:37.905554','2026-10-26 17:47:29.421002',NULL,NULL,9,0,0,'2026-10-26 15:44:37.905551',0.00),(4,'INS-20261026-5836-4',NULL,4,19,'42202',NULL,NULL,'Used',1152749.00,1152749.00,'Out-for-repair',24,'Nhập kho từ phiếu REC-EP-260707 (Invoice: EP-260707 | Giá gốc: ¥7.000 JPY | Tỷ giá: 164.678397)','2026-10-26 15:44:37.981615','2026-10-26 15:44:37.981616',NULL,NULL,10,0,0,'2026-10-26 15:44:37.981612',0.00),(5,'INS-20261026-7568-5',NULL,4,20,'834803',NULL,NULL,'Used',1152749.00,1152749.00,'Out-for-repair',25,'Nhập kho từ phiếu REC-EP-260707 (Invoice: EP-260707 | Giá gốc: ¥7.000 JPY | Tỷ giá: 164.678397)','2026-10-26 15:44:38.060111','2026-10-26 15:44:38.060112',NULL,NULL,11,0,0,'2026-10-26 15:44:38.060109',0.00),(6,'INS-20261026-4507-6',NULL,4,21,'K934246',NULL,NULL,'Used',2140819.00,2140819.00,'Reserved',14,'Nhập kho từ phiếu REC-EP-260707 (Invoice: EP-260707 | Giá gốc: ¥13.000 JPY | Tỷ giá: 164.678397)','2026-10-26 15:44:38.111338','2026-10-27 03:30:33.930281',NULL,NULL,12,0,0,'2026-10-26 15:44:38.111333',0.00),(7,'INS-20261026-7390-7',NULL,4,22,'628385',NULL,NULL,'Repaired',2470176.00,2470176.00,'Sold',NULL,'Nhập kho từ phiếu REC-EP-260707 (Invoice: EP-260707 | Giá gốc: ¥15.000 JPY | Tỷ giá: 164.678397)','2026-10-26 15:44:38.181023','2026-10-27 10:01:55.214732',NULL,NULL,20,0,0,'2026-10-26 15:44:38.181020',0.00),(8,'INS-20261026-1887-8',NULL,4,23,'K640919',NULL,NULL,'Repaired',2470176.00,2470176.00,'Sold',NULL,'Nhập kho từ phiếu REC-EP-260707 (Invoice: EP-260707 | Giá gốc: ¥15.000 JPY | Tỷ giá: 164.678397)','2026-10-26 15:44:38.241468','2026-10-27 10:01:55.214732',NULL,NULL,19,0,0,'2026-10-26 15:44:38.241464',0.00),(9,'INS-20261026-6773-9',NULL,4,24,'421937',NULL,NULL,'Used',1482106.00,1482106.00,'Out-for-repair',17,'Nhập kho từ phiếu REC-EP-260707 (Invoice: EP-260707 | Giá gốc: ¥9.000 JPY | Tỷ giá: 164.678397)','2026-10-26 15:44:38.301728','2026-10-26 15:44:38.301728',NULL,NULL,15,0,0,'2026-10-26 15:44:38.301725',0.00),(10,'INS-20261026-3038-10',NULL,4,25,'1877719',NULL,NULL,'Used',7739885.00,7739885.00,'Out-for-repair',18,'Nhập kho từ phiếu REC-EP-260707 (Invoice: EP-260707 | Giá gốc: ¥47.000 JPY | Tỷ giá: 164.678397)','2026-10-26 15:44:38.391963','2026-10-26 15:44:38.391963',NULL,NULL,16,0,0,'2026-10-26 15:44:38.391961',0.00),(11,'INS-20261026-3968-11',NULL,4,26,'715714',NULL,NULL,'Used',2634854.00,2634854.00,'Reserved',19,'Nhập kho từ phiếu REC-EP-260707 (Invoice: EP-260707 | Giá gốc: ¥16.000 JPY | Tỷ giá: 164.678397)','2026-10-26 15:44:38.454755','2026-10-27 02:41:16.663744',NULL,NULL,17,0,0,'2026-10-26 15:44:38.454752',0.00),(12,'INS-20261026-8907-12',NULL,4,26,'635133',NULL,NULL,'Used',2634854.00,2634854.00,'Reserved',20,'Nhập kho từ phiếu REC-EP-260707 (Invoice: EP-260707 | Giá gốc: ¥16.000 JPY | Tỷ giá: 164.678397)','2026-10-26 15:44:38.487519','2026-10-27 03:17:47.558196',NULL,NULL,17,0,0,'2026-10-26 15:44:38.487517',0.00),(13,'INS-20261026-7344-13',NULL,4,9,'2320645',NULL,NULL,'Used',4446317.00,4446317.00,'Reserved',21,'Nhập kho từ phiếu REC-EP-260707 (Invoice: EP-260707 | Giá gốc: ¥27.000 JPY | Tỷ giá: 164.678397)','2026-10-26 15:44:38.519198','2026-10-27 03:30:33.923711',NULL,NULL,18,0,0,'2026-10-26 15:44:38.519195',0.00);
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
  `SellingPrice` decimal(18,2) NOT NULL,
  `Revision` int NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  `ConfiguredBy` bigint NOT NULL,
  `Condition` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'New',
  PRIMARY KEY (`InstrumentSellingPriceGroupId`),
  UNIQUE KEY `IX_InstrumentSellingPriceGroups_ModelId_Condition` (`ModelId`,`Condition`),
  KEY `IX_InstrumentSellingPriceGroups_ConfiguredBy` (`ConfiguredBy`),
  CONSTRAINT `FK_InstrumentSellingPriceGroups_InstrumentModels_ModelId` FOREIGN KEY (`ModelId`) REFERENCES `instrumentmodels` (`ModelId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_InstrumentSellingPriceGroups_Users_ConfiguredBy` FOREIGN KEY (`ConfiguredBy`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `instrumentsellingpricegroups`
--

LOCK TABLES `instrumentsellingpricegroups` WRITE;
/*!40000 ALTER TABLE `instrumentsellingpricegroups` DISABLE KEYS */;
INSERT INTO `instrumentsellingpricegroups` VALUES (1,7,85000000.00,1,'2026-10-27 02:53:07.843666',1,'Used');
/*!40000 ALTER TABLE `instrumentsellingpricegroups` ENABLE KEYS */;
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
INSERT INTO `instrumenttypes` VALUES (4,'Upright Piano','Đàn Upright Piano',1,'2026-10-26 15:39:38.587248','2026-10-26 15:39:38.587272'),(5,'Grand Piano','Đàn Grand Piano',1,'2026-10-26 15:39:38.618604','2026-10-26 15:39:38.618604'),(6,'Digital Piano','Đàn Piano Điện',1,'2026-10-26 15:39:38.630316','2026-10-26 15:39:38.630316');
/*!40000 ALTER TABLE `instrumenttypes` ENABLE KEYS */;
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
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `inventorytransactions`
--

LOCK TABLES `inventorytransactions` WRITE;
/*!40000 ALTER TABLE `inventorytransactions` DISABLE KEYS */;
INSERT INTO `inventorytransactions` VALUES (1,7,'Outbound',15,NULL,'PXK-BG-20261027-5606',8,1,'2026-10-27 05:54:38.770738','[Bàn giao #BG-20261027-5606 từ Sale: Local Administrator]\nKhách hàng: 1145 - SĐT: 1145\n\n[BÁO CÁO SOẠN HÀNG GỬI QUẢN LÝ - 12:54 27/10/26]: Nhân viên kho đã hoàn tất soạn hàng. Toàn bộ nhạc cụ đều đạt yêu cầu.\nKết quả kiểm hàng: [628385: Khớp hàng (Đạt)]; [K640919: Khớp hàng (Đạt)]'),(2,8,'Outbound',16,NULL,'PXK-BG-20261027-5606',8,1,'2026-10-27 05:54:38.770738','[Bàn giao #BG-20261027-5606 từ Sale: Local Administrator]\nKhách hàng: 1145 - SĐT: 1145\n\n[BÁO CÁO SOẠN HÀNG GỬI QUẢN LÝ - 12:54 27/10/26]: Nhân viên kho đã hoàn tất soạn hàng. Toàn bộ nhạc cụ đều đạt yêu cầu.\nKết quả kiểm hàng: [628385: Khớp hàng (Đạt)]; [K640919: Khớp hàng (Đạt)]');
/*!40000 ALTER TABLE `inventorytransactions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `moneysources`
--

DROP TABLE IF EXISTS `moneysources`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `moneysources` (
  `MoneySourceId` bigint NOT NULL AUTO_INCREMENT,
  `Name` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Type` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `IsActive` tinyint(1) NOT NULL,
  PRIMARY KEY (`MoneySourceId`),
  UNIQUE KEY `IX_MoneySources_Name` (`Name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `moneysources`
--

LOCK TABLES `moneysources` WRITE;
/*!40000 ALTER TABLE `moneysources` DISABLE KEYS */;
/*!40000 ALTER TABLE `moneysources` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `orderhandoveritems`
--

DROP TABLE IF EXISTS `orderhandoveritems`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `orderhandoveritems` (
  `OrderHandoverItemId` bigint NOT NULL AUTO_INCREMENT,
  `OrderHandoverId` bigint NOT NULL,
  `InstrumentId` bigint NOT NULL,
  `SalePrice` decimal(18,2) DEFAULT NULL,
  `Notes` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`OrderHandoverItemId`),
  KEY `IX_orderhandoveritems_handover` (`OrderHandoverId`),
  KEY `IX_orderhandoveritems_instrument` (`InstrumentId`),
  CONSTRAINT `FK_orderhandoveritems_handover` FOREIGN KEY (`OrderHandoverId`) REFERENCES `orderhandovers` (`OrderHandoverId`) ON DELETE CASCADE,
  CONSTRAINT `FK_orderhandoveritems_instrument` FOREIGN KEY (`InstrumentId`) REFERENCES `instruments` (`InstrumentId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=17 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `orderhandoveritems`
--

LOCK TABLES `orderhandoveritems` WRITE;
/*!40000 ALTER TABLE `orderhandoveritems` DISABLE KEYS */;
INSERT INTO `orderhandoveritems` VALUES (1,1,11,125000000.00,'Gia da bao gom ghe va phu kien'),(2,2,11,125000000.00,'Gia da bao gom ghe va phu kien'),(3,3,11,50000000.00,NULL),(4,4,12,NULL,NULL),(5,4,13,NULL,NULL),(6,5,1,NULL,NULL),(7,6,1,85000000.00,NULL),(8,7,12,NULL,NULL),(9,7,13,NULL,NULL),(10,8,12,NULL,'Kiểm tra kỹ tình trạng đàn cũ'),(11,9,13,NULL,NULL),(12,10,6,NULL,NULL),(13,11,13,NULL,NULL),(14,11,6,NULL,NULL),(15,12,7,NULL,NULL),(16,12,8,NULL,NULL);
/*!40000 ALTER TABLE `orderhandoveritems` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `orderhandovers`
--

DROP TABLE IF EXISTS `orderhandovers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `orderhandovers` (
  `OrderHandoverId` bigint NOT NULL AUTO_INCREMENT,
  `HandoverCode` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `SaleStaffId` bigint NOT NULL,
  `CustomerName` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `CustomerPhone` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `DeliveryAddress` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `SalesChannel` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Retail',
  `ExpectedDeliveryDate` datetime(6) DEFAULT NULL,
  `Status` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `Notes` longtext COLLATE utf8mb4_unicode_ci,
  `OutboundOrderId` bigint DEFAULT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`OrderHandoverId`),
  UNIQUE KEY `UQ_orderhandovers_code` (`HandoverCode`),
  KEY `IX_orderhandovers_salestaff` (`SaleStaffId`),
  KEY `IX_orderhandovers_status` (`Status`),
  KEY `IX_orderhandovers_outbound` (`OutboundOrderId`),
  CONSTRAINT `FK_orderhandovers_outbound` FOREIGN KEY (`OutboundOrderId`) REFERENCES `outboundorders` (`OutboundOrderId`) ON DELETE SET NULL,
  CONSTRAINT `FK_orderhandovers_salestaff` FOREIGN KEY (`SaleStaffId`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `orderhandovers`
--

LOCK TABLES `orderhandovers` WRITE;
/*!40000 ALTER TABLE `orderhandovers` DISABLE KEYS */;
INSERT INTO `orderhandovers` VALUES (1,'BG-20261027-9362',5,'Test Khach Hang Handover','0987654321','123 Duong Le Loi, Q1, TP.HCM','Retail','2026-11-01 10:00:00.000000','PENDING','Giao buoi sang, goi can than',NULL,'2026-10-27 02:40:38.934247','2026-10-27 02:40:38.934247'),(2,'BG-20261027-3623',5,'Nguyen Van A - Test Handover','0987654321','123 Duong Le Loi, Q1, TP.HCM','Retail','2026-11-01 10:00:00.000000','WAITING_PICKING','Giao buoi sang, goi can than',3,'2026-10-27 02:41:16.307627','2026-10-27 08:44:52.040731'),(3,'BG-20261027-4905',5,'Khach Test Cancel','0123456789',NULL,'Retail',NULL,'CANCELLED','Lý do hủy: Khach doi y',NULL,'2026-10-27 02:41:27.498836','2026-10-27 02:41:27.520278'),(4,'BG-20261027-4300',1,'ABC','0987654321',NULL,'Retail',NULL,'PENDING',NULL,NULL,'2026-10-27 02:50:29.110693','2026-10-27 02:50:29.110693'),(5,'BG-20261027-7352',5,'Khach Hang Test Gia Owner','0909090909',NULL,'Retail',NULL,'PENDING',NULL,NULL,'2026-10-27 02:52:37.086543','2026-10-27 02:52:37.086543'),(6,'BG-20261027-4713',5,'Khach Hang Mua Dan Model 7','0911223344',NULL,'Retail',NULL,'PENDING',NULL,NULL,'2026-10-27 02:53:08.168021','2026-10-27 02:53:08.168021'),(7,'BG-20261027-4783',1,'AAA','123123123123',NULL,'Retail',NULL,'PENDING',NULL,NULL,'2026-10-27 02:54:56.642748','2026-10-27 02:54:56.642748'),(8,'BG-20261027-2528',5,'Khách hàng Test Tự Động Tạo Phiếu','0912345678','456 Đường Lê Duẩn, Quận 1, TP.HCM','Retail',NULL,'WAITING_PICKING','Bàn giao đơn từ Sale Staff',4,'2026-10-27 03:17:47.377996','2026-10-27 08:44:52.040731'),(9,'BG-20261027-1833',5,'Test Hủy bởi Owner','0900000001','Hà Nội','Retail',NULL,'CANCELLED',NULL,5,'2026-10-27 03:18:07.943728','2026-10-27 08:44:52.040731'),(10,'BG-20261027-5003',5,'Test Hủy bởi Sale','0900000002','Đà Nẵng','Retail',NULL,'CANCELLED','Lý do hủy: Khách đổi ý không mua nữa',6,'2026-10-27 03:18:08.074523','2026-10-27 08:44:52.040731'),(11,'BG-20261027-8734',1,'1030','10301030',NULL,'Retail',NULL,'PENDING',NULL,7,'2026-10-27 03:30:33.914936','2026-10-27 08:44:52.040731'),(12,'BG-20261027-5606',1,'1145','1145',NULL,'Showroom',NULL,'COMPLETED',NULL,8,'2026-10-27 04:45:39.502512','2026-10-27 10:01:55.214732');
/*!40000 ALTER TABLE `orderhandovers` ENABLE KEYS */;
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
  KEY `FK_OutboundOrderItems_ReplacedBy` (`ReplacedByItemId`),
  CONSTRAINT `FK_OutboundOrderItems_Instruments_InstrumentId` FOREIGN KEY (`InstrumentId`) REFERENCES `instruments` (`InstrumentId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_OutboundOrderItems_InventoryTransactions_InventoryTransactio~` FOREIGN KEY (`InventoryTransactionId`) REFERENCES `inventorytransactions` (`InventoryTransactionId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_OutboundOrderItems_OutboundOrders_OutboundOrderId` FOREIGN KEY (`OutboundOrderId`) REFERENCES `outboundorders` (`OutboundOrderId`) ON DELETE CASCADE,
  CONSTRAINT `FK_OutboundOrderItems_ReplacedBy` FOREIGN KEY (`ReplacedByItemId`) REFERENCES `outboundorderitems` (`OutboundOrderItemId`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `outboundorderitems`
--

LOCK TABLES `outboundorderitems` WRITE;
/*!40000 ALTER TABLE `outboundorderitems` DISABLE KEYS */;
INSERT INTO `outboundorderitems` VALUES (1,1,1,13,NULL,NULL,NULL,NULL,NULL,NULL,0,NULL,NULL),(2,1,2,23,NULL,NULL,NULL,NULL,NULL,NULL,0,NULL,NULL),(3,2,3,22,NULL,NULL,NULL,NULL,NULL,NULL,0,NULL,1),(4,3,11,19,NULL,NULL,NULL,NULL,NULL,NULL,0,NULL,2),(5,4,12,20,NULL,NULL,NULL,NULL,2634854.00,NULL,0,NULL,3),(6,5,13,21,NULL,NULL,NULL,NULL,4446317.00,NULL,0,NULL,NULL),(7,6,6,14,NULL,NULL,NULL,NULL,2140819.00,NULL,0,NULL,NULL),(8,7,13,21,NULL,NULL,NULL,NULL,4446317.00,NULL,0,NULL,NULL),(9,7,6,14,NULL,NULL,NULL,NULL,2140819.00,NULL,0,NULL,NULL),(10,8,7,15,1,NULL,'pass',NULL,2470176.00,NULL,1,'Repaired',4),(11,8,8,16,2,NULL,'pass',NULL,2470176.00,NULL,1,'Repaired',5);
/*!40000 ALTER TABLE `outboundorderitems` ENABLE KEYS */;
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
  `Remarks` text,
  `CreatedBy` bigint NOT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  `AssignedTo` bigint DEFAULT NULL,
  `DeliveredAt` datetime(6) DEFAULT NULL,
  `IsBusinessCompleted` tinyint(1) NOT NULL DEFAULT '0',
  `IsLiquidation` tinyint(1) NOT NULL DEFAULT '0',
  `Revision` int NOT NULL DEFAULT '0',
  `SalesChannel` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT '',
  PRIMARY KEY (`OutboundOrderId`),
  UNIQUE KEY `IX_OutboundOrders_OrderCode` (`OrderCode`),
  KEY `IX_OutboundOrders_CreatedBy` (`CreatedBy`),
  KEY `IX_OutboundOrders_OutboundDate` (`OutboundDate`),
  KEY `IX_OutboundOrders_AssignedTo` (`AssignedTo`),
  CONSTRAINT `FK_OutboundOrders_Users_AssignedTo` FOREIGN KEY (`AssignedTo`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_OutboundOrders_Users_CreatedBy` FOREIGN KEY (`CreatedBy`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `outboundorders`
--

LOCK TABLES `outboundorders` WRITE;
/*!40000 ALTER TABLE `outboundorders` DISABLE KEYS */;
INSERT INTO `outboundorders` VALUES (1,'FFF','2026-10-26 16:47:30.305205','Picking',NULL,1,'2026-10-26 16:47:30.305205','2026-10-26 16:52:23.629439',4,NULL,0,0,1,'Retail'),(2,'TEST-AUTO-1793036849','2026-10-26 17:47:29.258622','Picking','Test auto repair order creation',1,'2026-10-26 17:47:29.258622','2026-10-27 02:11:14.755863',4,NULL,0,0,1,'Retail'),(3,'PXK-BG-20261027-3623','2026-10-27 02:41:16.584151','Assigned','Xuat tu don ban giao BG-20261027-3623',1,'2026-10-27 02:41:16.584151','2026-10-27 02:41:16.584151',4,NULL,0,0,0,'Retail'),(4,'PXK-BG-20261027-2528','2026-10-27 03:17:47.377996','Assigned','[Bàn giao #BG-20261027-2528 từ Sale: Nguyễn Văn Bán Hàng (Sale)]\nKhách hàng: Khách hàng Test Tự Động Tạo Phiếu - SĐT: 0912345678\nĐịa chỉ nhận: 456 Đường Lê Duẩn, Quận 1, TP.HCM\nGhi chú từ Sale: Bàn giao đơn từ Sale Staff\n[Owner đã duyệt và phân công Kỹ thuật viên]',5,'2026-10-27 03:17:47.377996','2026-10-27 03:17:48.271854',4,NULL,0,0,1,'Retail'),(5,'PXK-BG-20261027-1833','2026-10-27 03:18:07.943728','Cancelled','Owner từ chối đơn hàng',5,'2026-10-27 03:18:07.943728','2026-10-27 03:18:07.996976',NULL,NULL,0,0,1,'Retail'),(6,'PXK-BG-20261027-5003','2026-10-27 03:18:08.074523','Cancelled','[Bàn giao #BG-20261027-5003 từ Sale: Nguyễn Văn Bán Hàng (Sale)]\nKhách hàng: Test Hủy bởi Sale - SĐT: 0900000002\nĐịa chỉ nhận: Đà Nẵng',5,'2026-10-27 03:18:08.074523','2026-10-27 03:18:08.137295',NULL,NULL,0,0,0,'Retail'),(7,'PXK-BG-20261027-8734','2026-10-27 03:30:33.914936','PendingReview','[Bàn giao #BG-20261027-8734 từ Sale: Local Administrator]\nKhách hàng: 1030 - SĐT: 10301030',1,'2026-10-27 03:30:33.914936','2026-10-27 03:30:33.914936',NULL,NULL,0,0,0,'Retail'),(8,'PXK-BG-20261027-5606','2026-10-27 04:45:39.502000','Completed','[Bàn giao #BG-20261027-5606 từ Sale: Local Administrator]\nKhách hàng: 1145 - SĐT: 1145\n\n[BÁO CÁO SOẠN HÀNG GỬI QUẢN LÝ - 12:54 27/10/26]: Nhân viên kho đã hoàn tất soạn hàng. Toàn bộ nhạc cụ đều đạt yêu cầu.\nKết quả kiểm hàng: [628385: Khớp hàng (Đạt)]; [K640919: Khớp hàng (Đạt)]\n[DELIVERY_INFO:{\"carrierName\":\"Nhân viên giao nhận\",\"recipientName\":\"1145\",\"recipientPhone\":\"1145\",\"recipientAddress\":\"DDDD\",\"taxOrCccd\":\"\",\"companyName\":\"\",\"recipientEmail\":\"\",\"deliveryNotes\":\"\"}:DELIVERY_INFO]\n[ON_SITE_REPAIR:{\"status\":\"Approved\",\"staffId\":4,\"staffName\":\"Local Repair Technician\",\"issueDescription\":\"Hỏng\",\"deadline\":null,\"notes\":\"\",\"assignedAt\":\"2026-10-27T08:58:53.214Z\",\"pickingSlipCode\":\"XK-LK-DSP-1\",\"issuedAt\":\"2026-10-27T09:59:41.122Z\",\"issuedBy\":\"Local Repair Technician\",\"issuedParts\":[],\"noPartsNeeded\":true,\"repairResult\":\"Repaired\",\"parts\":[],\"hasSurplusParts\":false,\"sparePartsReturned\":true,\"unrepairableReason\":\"\",\"reportNotes\":\"\",\"reportedAt\":\"2026-10-27T10:00:56.132Z\",\"approvedAt\":\"2026-10-27T10:00:56.132Z\",\"approvedBy\":\"Hệ thống (Tự động duyệt)\"}:ON_SITE_REPAIR]',1,'2026-10-27 04:45:39.502512','2026-10-27 10:02:11.548465',4,'2026-10-27 10:01:55.214732',0,0,10,'Showroom');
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `passwordresetrequests`
--

LOCK TABLES `passwordresetrequests` WRITE;
/*!40000 ALTER TABLE `passwordresetrequests` DISABLE KEYS */;
/*!40000 ALTER TABLE `passwordresetrequests` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `payrollentries`
--

DROP TABLE IF EXISTS `payrollentries`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `payrollentries` (
  `PayrollEntryId` bigint NOT NULL AUTO_INCREMENT,
  `UserId` bigint NOT NULL,
  `Year` int NOT NULL,
  `Month` int NOT NULL,
  `Amount` decimal(18,2) NOT NULL,
  `PaidAmount` decimal(18,2) NOT NULL,
  `SalesChannel` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Revision` int NOT NULL,
  PRIMARY KEY (`PayrollEntryId`),
  UNIQUE KEY `IX_PayrollEntries_UserId_Year_Month` (`UserId`,`Year`,`Month`),
  CONSTRAINT `FK_PayrollEntries_Users_UserId` FOREIGN KEY (`UserId`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `payrollentries`
--

LOCK TABLES `payrollentries` WRITE;
/*!40000 ALTER TABLE `payrollentries` DISABLE KEYS */;
/*!40000 ALTER TABLE `payrollentries` ENABLE KEYS */;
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
  PRIMARY KEY (`PermissionId`),
  UNIQUE KEY `IX_Permissions_PermissionCode` (`PermissionCode`)
) ENGINE=InnoDB AUTO_INCREMENT=15 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `permissions`
--

LOCK TABLES `permissions` WRITE;
/*!40000 ALTER TABLE `permissions` DISABLE KEYS */;
INSERT INTO `permissions` VALUES (1,'master-data.read','Read master data','View master data and reference records'),(2,'master-data.write','Write master data','Create, update and delete master data'),(3,'inventory.read','Read inventory','View instruments and inventory records'),(4,'inventory.write','Write inventory','Create, update and delete inventory records'),(5,'user.manage','Manage users','Create, update, deactivate and assign roles to users'),(6,'role.manage','Manage roles','Create, update and delete roles and their permissions'),(7,'permission.manage','Manage permissions','Create, update and delete permissions'),(8,'inventory.adjustment.approve','Approve stock adjustments','Approve or reject one-off stock adjustments (UC-66, UC-67)'),(9,'inspection.read','Read inspections','View inspection records and inspection items'),(10,'inspection.write','Write inspections','Create and update inspection records and items'),(11,'repair.read','Read repairs','View repair orders and repair details'),(12,'repair.write','Write repairs','Create and update repair orders and repair details'),(13,'repair.complete','Complete repairs','Complete repair orders and recalculate instrument cost'),(14,'spare-part-note.manage','Manage spare-part notes','Create, update, delete and convert Spare Part notes into purchase proposals');
/*!40000 ALTER TABLE `permissions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `purchaseproposalitems`
--

DROP TABLE IF EXISTS `purchaseproposalitems`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `purchaseproposalitems` (
  `PurchaseProposalItemId` bigint NOT NULL AUTO_INCREMENT,
  `PurchaseProposalId` bigint NOT NULL,
  `InstrumentTypeId` bigint NOT NULL,
  `ModelId` bigint NOT NULL,
  `RecommendedQuantity` int NOT NULL,
  `NoteSnapshot` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `InstrumentName` varchar(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT '',
  `PurchasePrice` decimal(18,2) NOT NULL DEFAULT '0.00',
  `Condition` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT '',
  PRIMARY KEY (`PurchaseProposalItemId`),
  KEY `IX_PurchaseProposalItems_InstrumentTypeId` (`InstrumentTypeId`),
  KEY `IX_PurchaseProposalItems_ModelId` (`ModelId`),
  KEY `IX_PurchaseProposalItems_PurchaseProposalId` (`PurchaseProposalId`),
  CONSTRAINT `FK_PurchaseProposalItems_InstrumentModels_ModelId` FOREIGN KEY (`ModelId`) REFERENCES `instrumentmodels` (`ModelId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_PurchaseProposalItems_InstrumentTypes_InstrumentTypeId` FOREIGN KEY (`InstrumentTypeId`) REFERENCES `instrumenttypes` (`InstrumentTypeId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_PurchaseProposalItems_PurchaseProposals_PurchaseProposalId` FOREIGN KEY (`PurchaseProposalId`) REFERENCES `purchaseproposals` (`PurchaseProposalId`) ON DELETE CASCADE,
  CONSTRAINT `CK_PurchaseProposalItems_RecommendedQuantity` CHECK ((`RecommendedQuantity` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `purchaseproposalitems`
--

LOCK TABLES `purchaseproposalitems` WRITE;
/*!40000 ALTER TABLE `purchaseproposalitems` DISABLE KEYS */;
/*!40000 ALTER TABLE `purchaseproposalitems` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `purchaseproposals`
--

DROP TABLE IF EXISTS `purchaseproposals`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `purchaseproposals` (
  `PurchaseProposalId` bigint NOT NULL AUTO_INCREMENT,
  `ProposalCode` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Title` varchar(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Description` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Status` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `CreatedBy` bigint NOT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  `RejectionReason` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `ReviewedAt` datetime(6) DEFAULT NULL,
  `ReviewedBy` bigint DEFAULT NULL,
  PRIMARY KEY (`PurchaseProposalId`),
  UNIQUE KEY `IX_PurchaseProposals_ProposalCode` (`ProposalCode`),
  KEY `IX_PurchaseProposals_CreatedAt` (`CreatedAt`),
  KEY `IX_PurchaseProposals_CreatedBy` (`CreatedBy`),
  KEY `IX_PurchaseProposals_Status` (`Status`),
  KEY `IX_PurchaseProposals_ReviewedBy` (`ReviewedBy`),
  CONSTRAINT `FK_PurchaseProposals_Users_CreatedBy` FOREIGN KEY (`CreatedBy`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_PurchaseProposals_Users_ReviewedBy` FOREIGN KEY (`ReviewedBy`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `purchaseproposals`
--

LOCK TABLES `purchaseproposals` WRITE;
/*!40000 ALTER TABLE `purchaseproposals` DISABLE KEYS */;
/*!40000 ALTER TABLE `purchaseproposals` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `purchaseproposalsparepartitems`
--

DROP TABLE IF EXISTS `purchaseproposalsparepartitems`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `purchaseproposalsparepartitems` (
  `PurchaseProposalSparePartItemId` bigint NOT NULL AUTO_INCREMENT,
  `PurchaseProposalId` bigint NOT NULL,
  `SparePartId` bigint NOT NULL,
  `PartName` varchar(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Category` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Unit` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `RecommendedQuantity` int NOT NULL,
  `PurchasePrice` decimal(18,2) NOT NULL,
  `NoteSnapshot` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `PackageQuantity` int DEFAULT NULL,
  `QuantityPerPackage` int DEFAULT NULL,
  PRIMARY KEY (`PurchaseProposalSparePartItemId`),
  UNIQUE KEY `IX_PurchaseProposalSparePartItems_PurchaseProposalId_PartName` (`PurchaseProposalId`,`PartName`),
  KEY `IX_PurchaseProposalSparePartItems_SparePartId` (`SparePartId`),
  CONSTRAINT `FK_PurchaseProposalSparePartItems_PurchaseProposals_PurchasePro~` FOREIGN KEY (`PurchaseProposalId`) REFERENCES `purchaseproposals` (`PurchaseProposalId`) ON DELETE CASCADE,
  CONSTRAINT `FK_PurchaseProposalSparePartItems_SpareParts_SparePartId` FOREIGN KEY (`SparePartId`) REFERENCES `spareparts` (`SparePartId`) ON DELETE RESTRICT,
  CONSTRAINT `CK_PurchaseProposalSparePartItems_RecommendedQuantity` CHECK ((`RecommendedQuantity` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `purchaseproposalsparepartitems`
--

LOCK TABLES `purchaseproposalsparepartitems` WRITE;
/*!40000 ALTER TABLE `purchaseproposalsparepartitems` DISABLE KEYS */;
/*!40000 ALTER TABLE `purchaseproposalsparepartitems` ENABLE KEYS */;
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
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
  `IsRepairable` tinyint(1) DEFAULT NULL,
  PRIMARY KEY (`ReceivingInstrumentId`),
  KEY `IX_ReceivingInstruments_InstrumentTypeId` (`InstrumentTypeId`),
  KEY `IX_ReceivingInstruments_MaterialisedInstrumentId` (`MaterialisedInstrumentId`),
  KEY `IX_ReceivingInstruments_ModelId` (`ModelId`),
  KEY `IX_ReceivingInstruments_ReceivingRecordId` (`ReceivingRecordId`),
  KEY `IX_ReceivingInstruments_ReceivingRecordId_SerialNumber` (`ReceivingRecordId`,`SerialNumber`),
  KEY `IX_ReceivingInstruments_LocationId` (`LocationId`),
  CONSTRAINT `FK_ReceivingInstruments_InstrumentModels_ModelId` FOREIGN KEY (`ModelId`) REFERENCES `instrumentmodels` (`ModelId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_ReceivingInstruments_Instruments_MaterialisedInstrumentId` FOREIGN KEY (`MaterialisedInstrumentId`) REFERENCES `instruments` (`InstrumentId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_ReceivingInstruments_InstrumentTypes_InstrumentTypeId` FOREIGN KEY (`InstrumentTypeId`) REFERENCES `instrumenttypes` (`InstrumentTypeId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_ReceivingInstruments_ReceivingRecords_ReceivingRecordId` FOREIGN KEY (`ReceivingRecordId`) REFERENCES `receivingrecords` (`ReceivingRecordId`) ON DELETE CASCADE,
  CONSTRAINT `FK_ReceivingInstruments_WarehouseLocations_LocationId` FOREIGN KEY (`LocationId`) REFERENCES `warehouselocations` (`LocationId`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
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
  `BatchItemId` bigint DEFAULT NULL,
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
  PRIMARY KEY (`ReceivingQuantityEntryId`),
  KEY `IX_ReceivingQuantityEntries_BatchItemId` (`BatchItemId`),
  KEY `IX_ReceivingQuantityEntries_CreatedBy` (`CreatedBy`),
  KEY `IX_ReceivingQuantityEntries_InstrumentTypeId` (`InstrumentTypeId`),
  KEY `IX_ReceivingQuantityEntries_ModelId` (`ModelId`),
  KEY `IX_ReceivingQuantityEntries_ReceivingRecordId` (`ReceivingRecordId`),
  KEY `IX_ReceivingQuantityEntries_ReceivingRecordId_BatchItemId` (`ReceivingRecordId`,`BatchItemId`),
  KEY `IX_ReceivingQuantityEntries_LocationId` (`LocationId`),
  CONSTRAINT `FK_ReceivingQuantityEntries_BatchItems_BatchItemId` FOREIGN KEY (`BatchItemId`) REFERENCES `batchitems` (`BatchItemId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_ReceivingQuantityEntries_InstrumentModels_ModelId` FOREIGN KEY (`ModelId`) REFERENCES `instrumentmodels` (`ModelId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_ReceivingQuantityEntries_InstrumentTypes_InstrumentTypeId` FOREIGN KEY (`InstrumentTypeId`) REFERENCES `instrumenttypes` (`InstrumentTypeId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_ReceivingQuantityEntries_ReceivingRecords_ReceivingRecordId` FOREIGN KEY (`ReceivingRecordId`) REFERENCES `receivingrecords` (`ReceivingRecordId`) ON DELETE CASCADE,
  CONSTRAINT `FK_ReceivingQuantityEntries_Users_CreatedBy` FOREIGN KEY (`CreatedBy`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_ReceivingQuantityEntries_WarehouseLocations_LocationId` FOREIGN KEY (`LocationId`) REFERENCES `warehouselocations` (`LocationId`) ON DELETE RESTRICT,
  CONSTRAINT `CK_ReceivingQuantityEntries_Quantity` CHECK ((`Quantity` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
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
  `BatchId` bigint DEFAULT NULL,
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
  `AssignedTechnicianId` bigint DEFAULT NULL,
  PRIMARY KEY (`ReceivingRecordId`),
  UNIQUE KEY `IX_ReceivingRecords_ReceivingCode` (`ReceivingCode`),
  KEY `IX_ReceivingRecords_BatchId` (`BatchId`),
  KEY `IX_ReceivingRecords_CreatedBy` (`CreatedBy`),
  KEY `IX_ReceivingRecords_ReceivedDate` (`ReceivedDate`),
  KEY `IX_ReceivingRecords_Status` (`Status`),
  KEY `IX_ReceivingRecords_SupplierId` (`SupplierId`),
  KEY `FK_ReceivingRecords_Users_AssignedTechnicianId` (`AssignedTechnicianId`),
  CONSTRAINT `FK_ReceivingRecords_Batches_BatchId` FOREIGN KEY (`BatchId`) REFERENCES `batches` (`BatchId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_ReceivingRecords_Suppliers_SupplierId` FOREIGN KEY (`SupplierId`) REFERENCES `suppliers` (`SupplierId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_ReceivingRecords_Users_AssignedTechnicianId` FOREIGN KEY (`AssignedTechnicianId`) REFERENCES `users` (`UserId`) ON DELETE SET NULL,
  CONSTRAINT `FK_ReceivingRecords_Users_CreatedBy` FOREIGN KEY (`CreatedBy`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `receivingrecords`
--

LOCK TABLES `receivingrecords` WRITE;
/*!40000 ALTER TABLE `receivingrecords` DISABLE KEYS */;
/*!40000 ALTER TABLE `receivingrecords` ENABLE KEYS */;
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
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `repairdetails`
--

LOCK TABLES `repairdetails` WRITE;
/*!40000 ALTER TABLE `repairdetails` DISABLE KEYS */;
INSERT INTO `repairdetails` VALUES (1,4,'Báo cáo kiểm định','ASD','APPROVED',NULL,'2026-10-27 05:52:20.019583','2026-10-27 05:53:19.323991'),(2,5,'Báo cáo kiểm định','ASD','APPROVED',NULL,'2026-10-27 05:52:27.006473','2026-10-27 05:53:13.925093');
/*!40000 ALTER TABLE `repairdetails` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `repairmaterialallocations`
--

DROP TABLE IF EXISTS `repairmaterialallocations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `repairmaterialallocations` (
  `RepairMaterialAllocationId` bigint NOT NULL AUTO_INCREMENT,
  `RepairPartId` bigint NOT NULL,
  `SparePartLotId` bigint NOT NULL,
  `Quantity` int NOT NULL,
  `UnitCost` decimal(18,2) NOT NULL,
  `ReturnedQuantity` int NOT NULL DEFAULT '0',
  `Revision` int NOT NULL DEFAULT '0',
  `UsedQuantity` int DEFAULT NULL,
  PRIMARY KEY (`RepairMaterialAllocationId`),
  KEY `IX_RepairMaterialAllocations_RepairPartId` (`RepairPartId`),
  KEY `IX_RepairMaterialAllocations_SparePartLotId` (`SparePartLotId`),
  CONSTRAINT `FK_RepairMaterialAllocations_RepairParts_RepairPartId` FOREIGN KEY (`RepairPartId`) REFERENCES `repairparts` (`RepairPartId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_RepairMaterialAllocations_SparePartLots_SparePartLotId` FOREIGN KEY (`SparePartLotId`) REFERENCES `sparepartlots` (`SparePartLotId`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `repairmaterialallocations`
--

LOCK TABLES `repairmaterialallocations` WRITE;
/*!40000 ALTER TABLE `repairmaterialallocations` DISABLE KEYS */;
/*!40000 ALTER TABLE `repairmaterialallocations` ENABLE KEYS */;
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
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `repairorders`
--

LOCK TABLES `repairorders` WRITE;
/*!40000 ALTER TABLE `repairorders` DISABLE KEYS */;
INSERT INTO `repairorders` VALUES (1,3,4,'COMPLETED',NULL,NULL,'Nhiệm vụ sửa chữa tự động theo phiếu xuất TEST-AUTO-1793036849','2026-10-26 17:47:29.258622','2026-10-26 17:47:29.258622',0,NULL,NULL),(2,11,4,'PENDING',NULL,NULL,'Nhiệm vụ sửa chữa tự động theo phiếu xuất PXK-BG-20261027-3623','2026-10-27 02:41:16.584151','2026-10-27 02:41:16.584151',0,NULL,NULL),(3,12,4,'PENDING',NULL,NULL,'Nhiệm vụ sửa chữa tự động theo phiếu xuất PXK-BG-20261027-2528','2026-10-27 03:17:48.129917','2026-10-27 03:17:48.129917',0,NULL,NULL),(4,7,4,'COMPLETED','2026-10-27 05:53:26.275637','2026-10-27 05:53:52.711000','Nhiệm vụ sửa chữa tự động theo phiếu xuất PXK-BG-20261027-5606','2026-10-27 05:05:28.209823','2026-10-27 05:53:52.730828',1,'2026-10-27 05:53:26.247181',1),(5,8,4,'COMPLETED','2026-10-27 05:53:22.997045','2026-10-27 05:53:48.530000','Nhiệm vụ sửa chữa tự động theo phiếu xuất PXK-BG-20261027-5606','2026-10-27 05:05:28.209823','2026-10-27 05:53:48.578723',1,'2026-10-27 05:53:22.978573',1);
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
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
INSERT INTO `rolepermissions` VALUES (1,1),(2,1),(4,1),(5,1),(6,1),(7,1),(8,1),(1,2),(2,2),(1,3),(2,3),(4,3),(5,3),(6,3),(7,3),(8,3),(1,4),(2,4),(4,4),(6,4),(1,5),(2,5),(1,6),(2,6),(1,7),(2,7),(1,8),(2,8),(1,9),(2,9),(4,9),(5,9),(6,9),(1,10),(2,10),(4,10),(5,10),(6,10),(1,11),(2,11),(4,11),(5,11),(6,11),(1,12),(2,12),(5,12),(6,12),(1,13),(2,13),(5,13),(6,13),(1,14),(2,14);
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
  PRIMARY KEY (`RoleId`),
  UNIQUE KEY `IX_Roles_RoleCode` (`RoleCode`),
  UNIQUE KEY `IX_Roles_RoleName` (`RoleName`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `roles`
--

LOCK TABLES `roles` WRITE;
/*!40000 ALTER TABLE `roles` DISABLE KEYS */;
INSERT INTO `roles` VALUES (1,'ADMIN','Administrator','Development administrator role'),(2,'BUSINESS_OWNER','Business Owner','Development business owner role'),(4,'WAREHOUSE_STAFF','Warehouse Staff','Development warehouse staff role'),(5,'REPAIR_TECHNICIAN','Repair Technician','Development repair technician role'),(6,'STAFF','Staff','Legacy development role from KAN-25'),(7,'ACCOUNTANT','Accountant','Cash, payroll and financial reports'),(8,'SALE_STAFF','Sale Staff','Sales staff creating order handovers');
/*!40000 ALTER TABLE `roles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `salarysettings`
--

DROP TABLE IF EXISTS `salarysettings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `salarysettings` (
  `SalarySettingId` bigint NOT NULL AUTO_INCREMENT,
  `UserId` bigint NOT NULL,
  `MonthlySalary` decimal(18,2) NOT NULL,
  `EffectiveFrom` datetime(6) NOT NULL,
  `ConfiguredBy` bigint NOT NULL,
  PRIMARY KEY (`SalarySettingId`),
  UNIQUE KEY `IX_SalarySettings_UserId_EffectiveFrom` (`UserId`,`EffectiveFrom`),
  CONSTRAINT `FK_SalarySettings_Users_UserId` FOREIGN KEY (`UserId`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `salarysettings`
--

LOCK TABLES `salarysettings` WRITE;
/*!40000 ALTER TABLE `salarysettings` DISABLE KEYS */;
/*!40000 ALTER TABLE `salarysettings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sales_contracts`
--

DROP TABLE IF EXISTS `sales_contracts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sales_contracts` (
  `contract_id` bigint NOT NULL AUTO_INCREMENT,
  `contract_no` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `contract_date` date DEFAULT NULL,
  `seller_name` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `seller_address` text COLLATE utf8mb4_unicode_ci,
  `seller_phone` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `seller_fax` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `buyer_name` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `buyer_address` text COLLATE utf8mb4_unicode_ci,
  `buyer_phone` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `buyer_tax_code` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `port_of_loading` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `port_of_discharge` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `terms_of_payment` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `date_of_shipment` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `total_units` int NOT NULL DEFAULT '0',
  `total_amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `currency` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'JPY',
  `container_info` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Draft',
  `shortage_notes` text COLLATE utf8mb4_unicode_ci,
  `bank_details` text COLLATE utf8mb4_unicode_ci,
  `items_json` longtext COLLATE utf8mb4_unicode_ci,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`contract_id`),
  UNIQUE KEY `contract_no` (`contract_no`),
  KEY `idx_sales_contracts_no` (`contract_no`),
  KEY `idx_sales_contracts_status` (`status`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sales_contracts`
--

LOCK TABLES `sales_contracts` WRITE;
/*!40000 ALTER TABLE `sales_contracts` DISABLE KEYS */;
INSERT INTO `sales_contracts` VALUES (1,'EP-260707','2026-06-26','EPCO INC.','1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN','81-48-954-7577','81-48-954-7584','SUNRISE IMPORT EXPORT TRADING DEVELOPMENT LIMITED COMPANY','Lot GH 17, Tan Vien Resettlement Area, An Thang Commune, An Lao District, Hai Phong City, Vietnam','81-48-954-7577','0202185970','YOKOHAMA DATE OF SHIPMENT','CAT LAI','100 % TT ADVANCED PAYMENT','August ,2026',98,1700000.00,'JPY','1 x 40ftHQ CONTAINER 98UNITS.','Completed','Đối chiếu Invoice [EP-260707]: Trùng khớp thông tin (Có 2 sản phẩm thiếu số Serial)','{\"payingBank\":\"MUFG BANK, LTD.\",\"branch\":\"SOKA BRANCH\",\"address\":\"2-7-1, TAKASAGO, SOKA-SHI, SAITAMA, 340-0015 JAPAN\",\"swiftCode\":\"BOTKJPJT\",\"accountNumber\":\"291-1496330\",\"beneficiaryName\":\"EPCO Inc.\",\"beneficiaryAddress\":\"1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN\"}','[{\"no\":1,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"DIAPASON\",\"modelNo\":\"132SW\",\"serialNo\":\"90892\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":7000},{\"no\":2,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"ETERNA\",\"modelNo\":\"10\",\"serialNo\":\"28426\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":7000},{\"no\":3,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"GERSHWIN\",\"modelNo\":\"No800\",\"serialNo\":\"25570\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":7000},{\"no\":4,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"GORS & KALLMANN\",\"modelNo\":\"GK1300\",\"serialNo\":\"42202\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":7000},{\"no\":5,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAISER\",\"modelNo\":\"K1A\",\"serialNo\":\"834803\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":7000},{\"no\":6,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"BL31\",\"serialNo\":\"K934246\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":13000},{\"no\":7,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"BL51\",\"serialNo\":\"628385\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":15000},{\"no\":8,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"BL61\",\"serialNo\":\"K640919\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":15000},{\"no\":9,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"KU1B\",\"serialNo\":\"421937\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":9000},{\"no\":10,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"US63H\",\"serialNo\":\"1877719\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":47000},{\"no\":11,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U1E\",\"serialNo\":\"715714\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":16000},{\"no\":12,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U1E\",\"serialNo\":\"635133\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":16000},{\"no\":13,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U1H\",\"serialNo\":\"2320645\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":27000},{\"no\":14,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U1H\",\"serialNo\":\"2242213\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":27000},{\"no\":15,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U1H\",\"serialNo\":\"1636156\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":24000},{\"no\":16,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U3E\",\"serialNo\":\"932042\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":18000},{\"no\":17,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U3E\",\"serialNo\":\"1001261\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":18000},{\"no\":18,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U3H\",\"serialNo\":\"2326486\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":46000},{\"no\":19,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U3H\",\"serialNo\":\"2204585\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":46000},{\"no\":20,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U3H\",\"serialNo\":\"2636366\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":46000},{\"no\":21,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U5AS\",\"serialNo\":\"5395273\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":40000},{\"no\":22,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"UX\",\"serialNo\":\"2549221\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":44000},{\"no\":23,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"UX3\",\"serialNo\":\"3747124\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":90000},{\"no\":24,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"UX3\",\"serialNo\":\"3753744\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":90000},{\"no\":25,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"W106B\",\"serialNo\":\"3398778\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":49000},{\"no\":26,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"W106B\",\"serialNo\":\"3399624\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":44000},{\"no\":27,\"usedInstrument\":\"DIGITAL GRAND PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"DGP1\",\"serialNo\":\"1067\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":12000},{\"no\":28,\"usedInstrument\":\"DIGITAL GRAND PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"DGP1\",\"serialNo\":\"1383\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":12000},{\"no\":29,\"usedInstrument\":\"DIGITAL GRAND PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"DGP7\",\"serialNo\":\"1167\",\"quantity\":1,\"year\":2004,\"origin\":\"JPN\",\"price\":21000},{\"no\":30,\"usedInstrument\":\"DIGITAL UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CA9800GP\",\"serialNo\":\"E167707\",\"quantity\":1,\"year\":2017,\"origin\":\"IND\",\"price\":31000},{\"no\":31,\"usedInstrument\":\"DIGITAL UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"LX706GPSR\",\"serialNo\":\"Z9N3356\",\"quantity\":1,\"year\":2022,\"origin\":\"MYS\",\"price\":36000},{\"no\":32,\"usedInstrument\":\"DIGITAL UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"DUP1\",\"serialNo\":\"10852\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":11000},{\"no\":33,\"usedInstrument\":\"DIGITAL UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"DUP5\",\"serialNo\":\"25776\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":12000},{\"no\":34,\"usedInstrument\":\"DIGITAL UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"NU1\",\"serialNo\":\"JZSY01074\",\"quantity\":1,\"year\":2012,\"origin\":\"CHN\",\"price\":35000},{\"no\":35,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"EL900\",\"serialNo\":\"9355\",\"quantity\":1,\"year\":1998,\"origin\":\"JPN\",\"price\":9000},{\"no\":36,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELB01\",\"serialNo\":\"JCPO01127\",\"quantity\":1,\"year\":2009,\"origin\":\"IND\",\"price\":4000},{\"no\":37,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01\",\"serialNo\":\"JALM01701384\",\"quantity\":1,\"year\":2005,\"origin\":\"JPN\",\"price\":15000},{\"no\":38,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01\",\"serialNo\":\"JAQX01099\",\"quantity\":1,\"year\":2010,\"origin\":\"JPN\",\"price\":15000},{\"no\":39,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01\",\"serialNo\":\"JALM01769\",\"quantity\":1,\"year\":2005,\"origin\":\"JPN\",\"price\":15000},{\"no\":40,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01\",\"serialNo\":\"JALN01233\",\"quantity\":1,\"year\":2006,\"origin\":\"JPN\",\"price\":15000},{\"no\":41,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01\",\"serialNo\":\"JALN01220\",\"quantity\":1,\"year\":2005,\"origin\":\"JPN\",\"price\":15000},{\"no\":42,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01\",\"serialNo\":\"JAQO01019\",\"quantity\":1,\"year\":2010,\"origin\":\"JPN\",\"price\":15000},{\"no\":43,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01C\",\"serialNo\":\"JAKH01239\",\"quantity\":1,\"year\":2004,\"origin\":\"JPN\",\"price\":26000},{\"no\":44,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01C\",\"serialNo\":\"JAKI01319\",\"quantity\":1,\"year\":2004,\"origin\":\"JPN\",\"price\":26000},{\"no\":45,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01U\",\"serialNo\":\"JASY01081\",\"quantity\":1,\"year\":2012,\"origin\":\"JPN\",\"price\":15000},{\"no\":46,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"AP420\",\"serialNo\":\"\",\"quantity\":1,\"year\":2012,\"origin\":\"CHN\",\"price\":7000},{\"no\":47,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"AP450BN\",\"serialNo\":\"920BDC137014624\",\"quantity\":1,\"year\":2013,\"origin\":\"CHN\",\"price\":7000},{\"no\":48,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"AP470WE\",\"serialNo\":\"943CDC122002681BED\",\"quantity\":1,\"year\":2022,\"origin\":\"CHN\",\"price\":9000},{\"no\":49,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"AP60\",\"serialNo\":\"8453\",\"quantity\":1,\"year\":2000,\"origin\":\"JPN\",\"price\":5000},{\"no\":50,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX135BK\",\"serialNo\":\"916ADC123025373\",\"quantity\":1,\"year\":2012,\"origin\":\"CHN\",\"price\":4000},{\"no\":51,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX2000GP\",\"serialNo\":\"941DDC124053662CEF\",\"quantity\":1,\"year\":2022,\"origin\":\"CHN\",\"price\":8000},{\"no\":52,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX350\",\"serialNo\":\"921ADC168042642\",\"quantity\":1,\"year\":2016,\"origin\":\"CHN\",\"price\":4000},{\"no\":53,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX500L\",\"serialNo\":\"不明\",\"quantity\":1,\"year\":2003,\"origin\":\"CHN\",\"price\":4000},{\"no\":54,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX720\",\"serialNo\":\"8023499R\",\"quantity\":1,\"year\":2007,\"origin\":\"CHN\",\"price\":5000},{\"no\":55,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX730BK\",\"serialNo\":\"902ADC116072917\",\"quantity\":1,\"year\":2011,\"origin\":\"CHN\",\"price\":6000},{\"no\":56,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX750BK\",\"serialNo\":\"\",\"quantity\":1,\"year\":2013,\"origin\":\"CHN\",\"price\":6000},{\"no\":57,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CN24R\",\"serialNo\":\"E107019\",\"quantity\":1,\"year\":2014,\"origin\":\"IND\",\"price\":8000},{\"no\":58,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KORG\",\"modelNo\":\"C40\",\"serialNo\":\"213\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":4000},{\"no\":59,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KORG\",\"modelNo\":\"C6000\",\"serialNo\":\"3025\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":5000},{\"no\":60,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KORG\",\"modelNo\":\"LP180\",\"serialNo\":\"10499\",\"quantity\":1,\"year\":2015,\"origin\":\"CHN\",\"price\":5000},{\"no\":61,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"F120WH\",\"serialNo\":\"Z3B0847\",\"quantity\":1,\"year\":2011,\"origin\":\"IND\",\"price\":12000},{\"no\":62,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP205MH\",\"serialNo\":\"ZX11542\",\"quantity\":1,\"year\":2008,\"origin\":\"JPN\",\"price\":10000},{\"no\":63,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP245D\",\"serialNo\":\"ZL 52413\",\"quantity\":1,\"year\":1998,\"origin\":\"JPN\",\"price\":6000},{\"no\":64,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP2880\",\"serialNo\":\"ZG90959\",\"quantity\":1,\"year\":1994,\"origin\":\"JPN\",\"price\":6000},{\"no\":65,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP305GP\",\"serialNo\":\"ZZ51729\",\"quantity\":1,\"year\":2010,\"origin\":\"JPN\",\"price\":16000},{\"no\":66,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP506\",\"serialNo\":\"Z7D0286\",\"quantity\":1,\"year\":2013,\"origin\":\"JPN\",\"price\":20000},{\"no\":67,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP508\",\"serialNo\":\"Z3E0958\",\"quantity\":1,\"year\":2014,\"origin\":\"JPN\",\"price\":22000},{\"no\":68,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP605GP\",\"serialNo\":\"Z0J4020\",\"quantity\":1,\"year\":2018,\"origin\":\"IND\",\"price\":26000},{\"no\":69,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP704LA\",\"serialNo\":\"Z0N5352\",\"quantity\":1,\"year\":2021,\"origin\":\"MYS\",\"price\":30000},{\"no\":70,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"KR570\",\"serialNo\":\"ZJ03770\",\"quantity\":1,\"year\":1996,\"origin\":\"JPN\",\"price\":7000},{\"no\":71,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP120\",\"serialNo\":\"670342\",\"quantity\":1,\"year\":2004,\"origin\":\"IND\",\"price\":10000},{\"no\":72,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP156\",\"serialNo\":\"27709\",\"quantity\":1,\"year\":1996,\"origin\":\"JPN\",\"price\":7000},{\"no\":73,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP156\",\"serialNo\":\"41491\",\"quantity\":1,\"year\":1997,\"origin\":\"JPN\",\"price\":7000},{\"no\":74,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP156\",\"serialNo\":\"30419\",\"quantity\":1,\"year\":1996,\"origin\":\"JPN\",\"price\":7000},{\"no\":75,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP230R\",\"serialNo\":\"JCOM01147\",\"quantity\":1,\"year\":2008,\"origin\":\"IND\",\"price\":12000},{\"no\":76,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP240\",\"serialNo\":\"JCMY01112\",\"quantity\":1,\"year\":2006,\"origin\":\"IND\",\"price\":12000},{\"no\":77,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP280C\",\"serialNo\":\"JCLJ01226\",\"quantity\":1,\"year\":2005,\"origin\":\"IND\",\"price\":13000},{\"no\":78,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP330M\",\"serialNo\":\"JCQZ01069\",\"quantity\":1,\"year\":2010,\"origin\":\"IND\",\"price\":14000},{\"no\":79,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP470R\",\"serialNo\":\"JCSM01414\",\"quantity\":1,\"year\":2012,\"origin\":\"IND\",\"price\":18000},{\"no\":80,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP470R\",\"serialNo\":\"JCSP01120\",\"quantity\":1,\"year\":2012,\"origin\":\"IND\",\"price\":18000},{\"no\":81,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP545WA\",\"serialNo\":\"JCVY01013\",\"quantity\":1,\"year\":2015,\"origin\":\"IND\",\"price\":20000},{\"no\":82,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP550\",\"serialNo\":\"26746\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":5000},{\"no\":83,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP575PE\",\"serialNo\":\"JCUK01059\",\"quantity\":1,\"year\":2014,\"origin\":\"IND\",\"price\":24000},{\"no\":84,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP575WA\",\"serialNo\":\"JCVO01089\",\"quantity\":1,\"year\":2015,\"origin\":\"IND\",\"price\":24000},{\"no\":85,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP675\",\"serialNo\":\"JCYY01050\",\"quantity\":1,\"year\":2018,\"origin\":\"IND\",\"price\":31000},{\"no\":86,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP675R\",\"serialNo\":\"JCXZ01089\",\"quantity\":1,\"year\":2017,\"origin\":\"IND\",\"price\":31000},{\"no\":87,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP870\",\"serialNo\":\"7430\",\"quantity\":1,\"year\":2000,\"origin\":\"JPN\",\"price\":4000},{\"no\":88,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CVP35\",\"serialNo\":\"3470\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":2000},{\"no\":89,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CVP45\",\"serialNo\":\"3223\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":2000},{\"no\":90,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CVP70\",\"serialNo\":\"1658\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":2000},{\"no\":91,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CVP96\",\"serialNo\":\"19496\",\"quantity\":1,\"year\":1999,\"origin\":\"JPN\",\"price\":2000},{\"no\":92,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"P120\",\"serialNo\":\"JAKX01011\",\"quantity\":1,\"year\":2004,\"origin\":\"JPN\",\"price\":5000},{\"no\":93,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"P80\",\"serialNo\":\"19177\",\"quantity\":1,\"year\":2000,\"origin\":\"JPN\",\"price\":4000},{\"no\":94,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP143B\",\"serialNo\":\"JCXI01120\",\"quantity\":1,\"year\":2017,\"origin\":\"IND\",\"price\":16000},{\"no\":95,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP151C\",\"serialNo\":\"JCMJ01291\",\"quantity\":1,\"year\":2006,\"origin\":\"IND\",\"price\":9000},{\"no\":96,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP160\",\"serialNo\":\"JCOK01256\",\"quantity\":1,\"year\":2008,\"origin\":\"IND\",\"price\":10000},{\"no\":97,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP161\",\"serialNo\":\"JINCSJ01188\",\"quantity\":1,\"year\":2012,\"origin\":\"IND\",\"price\":12000},{\"no\":98,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP161B\",\"serialNo\":\"KINCSI01134\",\"quantity\":1,\"year\":2012,\"origin\":\"IND\",\"price\":22000},{\"no\":99,\"usedInstrument\":\"PIANO BENCH\",\"condition\":\"Used\",\"maker\":\"\",\"modelNo\":\"\",\"serialNo\":\"\",\"quantity\":60,\"year\":null,\"origin\":\"\",\"price\":0}]','2026-10-26 10:55:56','2026-10-26 15:44:39');
/*!40000 ALTER TABLE `sales_contracts` ENABLE KEYS */;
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
  `BatchItemId` bigint DEFAULT NULL,
  `ReceivingQuantityEntryId` bigint DEFAULT NULL,
  `ContainerName` varchar(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `UnitCost` decimal(18,2) NOT NULL,
  `ReceivedQuantity` int NOT NULL,
  `RemainingQuantity` int NOT NULL,
  `LocationId` bigint DEFAULT NULL,
  `ReceivedAt` datetime(6) NOT NULL,
  `Revision` int NOT NULL,
  PRIMARY KEY (`SparePartLotId`),
  KEY `IX_SparePartLots_BatchItemId` (`BatchItemId`),
  KEY `IX_SparePartLots_LocationId` (`LocationId`),
  KEY `IX_SparePartLots_ReceivingQuantityEntryId` (`ReceivingQuantityEntryId`),
  KEY `IX_SparePartLots_SparePartId_UnitCost` (`SparePartId`,`UnitCost`),
  CONSTRAINT `FK_SparePartLots_BatchItems_BatchItemId` FOREIGN KEY (`BatchItemId`) REFERENCES `batchitems` (`BatchItemId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_SparePartLots_ReceivingQuantityEntries_ReceivingQuantityEntr~` FOREIGN KEY (`ReceivingQuantityEntryId`) REFERENCES `receivingquantityentries` (`ReceivingQuantityEntryId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_SparePartLots_SpareParts_SparePartId` FOREIGN KEY (`SparePartId`) REFERENCES `spareparts` (`SparePartId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_SparePartLots_WarehouseLocations_LocationId` FOREIGN KEY (`LocationId`) REFERENCES `warehouselocations` (`LocationId`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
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
  CONSTRAINT `FK_SparePartNotes_PurchaseProposals_ConvertedToProposalId` FOREIGN KEY (`ConvertedToProposalId`) REFERENCES `purchaseproposals` (`PurchaseProposalId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_SparePartNotes_Suppliers_PreferredSupplierId` FOREIGN KEY (`PreferredSupplierId`) REFERENCES `suppliers` (`SupplierId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_SparePartNotes_Users_CreatedBy` FOREIGN KEY (`CreatedBy`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `spareparts`
--

LOCK TABLES `spareparts` WRITE;
/*!40000 ALTER TABLE `spareparts` DISABLE KEYS */;
/*!40000 ALTER TABLE `spareparts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `stockadjustments`
--

DROP TABLE IF EXISTS `stockadjustments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `stockadjustments` (
  `StockAdjustmentId` bigint NOT NULL AUTO_INCREMENT,
  `AdjustmentCode` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `InstrumentId` bigint NOT NULL,
  `AdjustmentType` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Quantity` int NOT NULL,
  `Reason` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Status` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `CreatedBy` bigint NOT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  `ReviewedBy` bigint DEFAULT NULL,
  `ReviewedAt` datetime(6) DEFAULT NULL,
  `RejectionReason` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `ReferenceTransactionId` bigint DEFAULT NULL,
  PRIMARY KEY (`StockAdjustmentId`),
  UNIQUE KEY `IX_StockAdjustments_AdjustmentCode` (`AdjustmentCode`),
  KEY `IX_StockAdjustments_CreatedAt` (`CreatedAt`),
  KEY `IX_StockAdjustments_CreatedBy` (`CreatedBy`),
  KEY `IX_StockAdjustments_InstrumentId` (`InstrumentId`),
  KEY `IX_StockAdjustments_ReferenceTransactionId` (`ReferenceTransactionId`),
  KEY `IX_StockAdjustments_ReviewedBy` (`ReviewedBy`),
  KEY `IX_StockAdjustments_Status` (`Status`),
  CONSTRAINT `FK_StockAdjustments_Instruments_InstrumentId` FOREIGN KEY (`InstrumentId`) REFERENCES `instruments` (`InstrumentId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_StockAdjustments_InventoryTransactions_ReferenceTransactionId` FOREIGN KEY (`ReferenceTransactionId`) REFERENCES `inventorytransactions` (`InventoryTransactionId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_StockAdjustments_Users_CreatedBy` FOREIGN KEY (`CreatedBy`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_StockAdjustments_Users_ReviewedBy` FOREIGN KEY (`ReviewedBy`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `stockadjustments`
--

LOCK TABLES `stockadjustments` WRITE;
/*!40000 ALTER TABLE `stockadjustments` DISABLE KEYS */;
/*!40000 ALTER TABLE `stockadjustments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `stocktakelines`
--

DROP TABLE IF EXISTS `stocktakelines`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `stocktakelines` (
  `StocktakeLineId` bigint NOT NULL AUTO_INCREMENT,
  `StocktakeSessionId` bigint NOT NULL,
  `InstrumentId` bigint DEFAULT NULL,
  `SparePartLotId` bigint DEFAULT NULL,
  `LocationId` bigint DEFAULT NULL,
  `ExpectedQuantity` int NOT NULL,
  `CountedQuantity` int DEFAULT NULL,
  `SnapshotStatus` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `SnapshotCondition` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `LotRevision` int NOT NULL,
  `SnapshotUpdatedAt` datetime(6) NOT NULL,
  `IsDamaged` tinyint(1) NOT NULL,
  `Notes` varchar(2000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  PRIMARY KEY (`StocktakeLineId`),
  KEY `IX_StocktakeLines_InstrumentId` (`InstrumentId`),
  KEY `IX_StocktakeLines_SparePartLotId` (`SparePartLotId`),
  KEY `IX_StocktakeLines_StocktakeSessionId` (`StocktakeSessionId`),
  CONSTRAINT `FK_StocktakeLines_Instruments_InstrumentId` FOREIGN KEY (`InstrumentId`) REFERENCES `instruments` (`InstrumentId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_StocktakeLines_SparePartLots_SparePartLotId` FOREIGN KEY (`SparePartLotId`) REFERENCES `sparepartlots` (`SparePartLotId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_StocktakeLines_StocktakeSessions_StocktakeSessionId` FOREIGN KEY (`StocktakeSessionId`) REFERENCES `stocktakesessions` (`StocktakeSessionId`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `stocktakelines`
--

LOCK TABLES `stocktakelines` WRITE;
/*!40000 ALTER TABLE `stocktakelines` DISABLE KEYS */;
/*!40000 ALTER TABLE `stocktakelines` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `stocktakesessions`
--

DROP TABLE IF EXISTS `stocktakesessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `stocktakesessions` (
  `StocktakeSessionId` bigint NOT NULL AUTO_INCREMENT,
  `Title` varchar(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `AssignedTo` bigint NOT NULL,
  `CreatedBy` bigint NOT NULL,
  `Status` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `ReviewedBy` bigint DEFAULT NULL,
  PRIMARY KEY (`StocktakeSessionId`),
  KEY `IX_StocktakeSessions_AssignedTo` (`AssignedTo`),
  CONSTRAINT `FK_StocktakeSessions_Users_AssignedTo` FOREIGN KEY (`AssignedTo`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `stocktakesessions`
--

LOCK TABLES `stocktakesessions` WRITE;
/*!40000 ALTER TABLE `stocktakesessions` DISABLE KEYS */;
/*!40000 ALTER TABLE `stocktakesessions` ENABLE KEYS */;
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
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `suppliers`
--

LOCK TABLES `suppliers` WRITE;
/*!40000 ALTER TABLE `suppliers` DISABLE KEYS */;
INSERT INTO `suppliers` VALUES (2,'NCC-EI-936','EPCO INC.','81-48-954-7577',NULL,'1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN','Active','2026-10-26 10:55:55.396148','2026-10-26 10:55:55.396256');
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
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES (1,'admin','admin@pianobeauty.local','$2a$11$39BAd4HlKVKBFc/3xn7abe.xTyAaCmXUPSzSA4RztaEoA9JpvSzTi','Local Administrator',NULL,1,1,'2026-09-27 17:48:42.288314','2026-10-27 08:11:32.268238',0,NULL,0,NULL,NULL,NULL,NULL,NULL,NULL,NULL),(2,'staff','staff@pianobeauty.local','$2a$11$S62vaw9q9h1.PPfjfWT5mOIqc9Ih/.25O7D/Az50Vq7h9tKyIS81m','Local Warehouse Staff',NULL,4,1,'2026-09-27 17:48:42.634106','2026-10-26 10:42:04.947446',0,NULL,0,NULL,NULL,NULL,NULL,NULL,NULL,NULL),(3,'manager','manager@pianobeauty.local','$2a$11$cQxbNu95w2llOMb96LomPuzqR4dW1f96DupHx7E02ficf1UWkXwXK','Local Warehouse Manager',NULL,2,1,'2026-09-27 17:48:42.942604','2026-10-26 10:42:05.116393',0,NULL,0,NULL,NULL,NULL,NULL,NULL,NULL,NULL),(4,'technician','technician@pianobeauty.local','$2a$11$Kqb6DOfRTqsKeuTEoDxaU.U2wsfGDWgmHypqUVy/FGj9kL8os4PDi','Local Repair Technician',NULL,5,1,'2026-09-27 17:48:43.185979','2026-10-26 10:42:05.287126',0,NULL,0,NULL,NULL,NULL,NULL,NULL,NULL,NULL),(5,'sale','sale@pianobeauty.local','$2a$11$WUV2.TX5DhjyzW369aXlq.VxquflMnntMszVGC293wz1asFBYoZdy','Nguyễn Văn Bán Hàng (Sale)',NULL,8,1,'2026-10-27 09:22:28.000000','2026-10-27 10:14:05.615582',0,NULL,0,NULL,NULL,NULL,NULL,NULL,NULL,NULL);
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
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
  `LocationType` varchar(30) NOT NULL DEFAULT 'INSTRUMENT',
  `Zone` varchar(100) DEFAULT NULL,
  `Aisle` varchar(50) DEFAULT NULL,
  `Rack` varchar(50) DEFAULT NULL,
  `QuantityBox` int DEFAULT NULL,
  `IsActive` tinyint(1) NOT NULL,
  PRIMARY KEY (`LocationId`),
  UNIQUE KEY `IX_WarehouseLocations_LocationCode` (`LocationCode`)
) ENGINE=InnoDB AUTO_INCREMENT=26 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `warehouselocations`
--

LOCK TABLES `warehouselocations` WRITE;
/*!40000 ALTER TABLE `warehouselocations` DISABLE KEYS */;
INSERT INTO `warehouselocations` VALUES (12,'ROW-HNG1-MVP7LYUC','Hàng Hàng 1','__INSTRUMENT_ROW_PLACEHOLDER__','INSTRUMENT',NULL,NULL,NULL,NULL,0),(13,'Đàn cũ Model AC1','Ô 1 - Đàn cũ Model AC','Đàn Cũ [grid:0,0]','INSTRUMENT','Cũ','Đàn cũ Model AC','1',NULL,1),(14,'Đàn cũ Model AC2','Ô 2 - Đàn cũ Model AC','Đàn Cũ [grid:0,1]','INSTRUMENT','Cũ','Đàn cũ Model AC','2',NULL,1),(15,'Đàn cũ Model AC3','Ô 3 - Đàn cũ Model AC','Đàn Cũ [grid:3,0]','INSTRUMENT','Cũ','Đàn cũ Model AC','3',NULL,1),(16,'Đàn cũ Model AC4','Ô 4 - Đàn cũ Model AC','Đàn Cũ [grid:3,1]','INSTRUMENT','Cũ','Đàn cũ Model AC','4',NULL,1),(17,'Đàn cũ Model AC5','Ô 5 - Đàn cũ Model AC','Đàn Cũ [grid:4,0]','INSTRUMENT','Cũ','Đàn cũ Model AC','5',NULL,1),(18,'Đàn cũ Model AC6','Ô 6 - Đàn cũ Model AC','Đàn Cũ [grid:4,1]','INSTRUMENT','Cũ','Đàn cũ Model AC','6',NULL,1),(19,'Đàn cũ Model AC7','Ô 7 - Đàn cũ Model AC','Đàn Cũ [grid:5,0]','INSTRUMENT','Cũ','Đàn cũ Model AC','7',NULL,1),(20,'Đàn cũ Model AC8','Ô 8 - Đàn cũ Model AC','Đàn Cũ [grid:5,1]','INSTRUMENT','Cũ','Đàn cũ Model AC','8',NULL,1),(21,'Đàn cũ Model AC9','Ô 9 - Đàn cũ Model AC','Đàn Cũ [grid:6,0]','INSTRUMENT','Cũ','Đàn cũ Model AC','9',NULL,1),(22,'Đàn cũ Model AC10','Ô 10 - Đàn cũ Model AC','Đàn Cũ [grid:6,1]','INSTRUMENT','Cũ','Đàn cũ Model AC','10',NULL,1),(23,'Đàn cũ Model AC11','Ô 11 - Đàn cũ Model AC','Đàn Cũ [grid:1,1]','INSTRUMENT','Cũ','Đàn cũ Model AC','11',NULL,1),(24,'Đàn cũ Model AC12','Ô 12 - Đàn cũ Model AC','Đàn Cũ [grid:2,1]','INSTRUMENT','Cũ','Đàn cũ Model AC','12',NULL,1),(25,'Đàn cũ Model AC13','Ô 13 - Đàn cũ Model AC','Đàn Cũ [grid:1,0]','INSTRUMENT','Khu vực Đàn Cũ','Đàn cũ Model AC','13',NULL,1);
/*!40000 ALTER TABLE `warehouselocations` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-10-27 18:36:03
