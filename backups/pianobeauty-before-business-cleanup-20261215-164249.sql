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
INSERT INTO `__efmigrationshistory` VALUES ('20260924162042_InitialCreate','8.0.0'),('20260927030000_AddUserLoginSecurity','8.0.0'),('20260927093337_AddRolePermissions','8.0.0'),('20261004052400_AddReceivingSchema','8.0.10'),('20261005023047_AddStockAdjustmentSchema','8.0.10'),('20261006191204_AddResetPasswordRequested','8.0.10'),('20261007044508_UpdateReceivingWorkflow','8.0.10'),('20261007173908_AddInstrumentStockThresholds','8.0.10'),('20261007190111_AddPurchaseRecommendations','8.0.10'),('20261007193300_AddPurchaseProposals','8.0.10'),('20261007194926_AllowManualPurchaseProposalItems','8.0.10'),('20261008080128_RemoveStockThresholdsAndRecommendations','8.0.10'),('20261008084122_ImplementInboundWorkflow','8.0.10'),('20261008085809_BackfillPurchaseProposalWorkflow','8.0.10'),('20261008091751_AddInstrumentNameToPurchaseFlow','8.0.10'),('20261008150732_AddReceivingQuantityEntries','8.0.10'),('20261008160211_AllowUnexpectedReceivingItems','8.0.10'),('20261008231503_AddReceivingEntryStorageLocation','8.0.10'),('20261009030544_AddSparePartTable','8.0.10'),('20261009030811_AddMinStockThresholdToSparePart','8.0.10'),('20261009031758_AddYearAndOriginToInstrument','8.0.10'),('20261009034320_FixLocationId','8.0.10'),('20261009043412_AddPurchasePriceToProposalItem','8.0.10'),('20261009044326_AddConditionToProposalItem','8.0.10'),('20261009075729_AddPurchaseProposalSparePartItem','8.0.10'),('20261009090000_NormalizePurchaseOrderStatuses','8.0.10'),('20261009090526_AddSparePartNoteTable','8.0.10'),('20261009102627_AddBatchItemSparePartId','8.0.10'),('20261009102902_AddReceivingBatchItemsToDto','8.0.10'),('20261009112402_AddBatchItemIsSparePart','8.0.10'),('20261010051931_AddOutboundOrders','8.0.10'),('20261010062638_AddOutboundOrderAssignment','8.0.10'),('20261010072015_AddLocationIdToSparePart','8.0.10'),('20261010102820_AddStatusAndNotesToOutboundOrderItem','8.0.10'),('20261012090000_AddReceivingRepairAssessment','8.0.10'),('20261012093000_AddWarehouseLocationHierarchy','8.0.10'),('20261013083204_AddReplacedByItemIdToOutboundOrderItem','8.0.10'),('20261013090000_AddReceivingTechnicianAssessment','8.0.10'),('20261013145141_SyncCurrentBackendSchema','8.0.10'),('20261014012551_AddSecurePasswordResetWorkflow','8.0.10'),('20261014020827_CreatePasswordResetRequests','8.0.10'),('20261014085630_RemoveTypeCodeAndBrandCode','8.0.10'),('20261014121139_AddRoleSoftDelete','8.0.10'),('20261014131922_AddPermissionModules','8.0.10'),('20261014132104_AddBusinessInventoryAndAccounting','8.0.10'),('20261014133216_TrackActualRepairMaterialUsage','8.0.10'),('20261014142919_AuditAndRepairMaterialHandover','8.0.10'),('20261014155203_PreserveHistoricalInstrumentCostBasis','8.0.10'),('20261015010128_AddPermissionModuleNavigation','8.0.10'),('20261015010331_BackfillCustomModuleNavigation','8.0.10'),('20261015014738_RemovePermissionModuleNavigationFields','8.0.10'),('20261015040332_AddInstrumentSellingPriceGroups','8.0.10'),('20261015041428_UseModelLevelInstrumentSellingPrices','8.0.10'),('20261015042356_PriceInstrumentsByBrandModelCondition','8.0.10'),('20261015092924_AddDispatchOrderDeliveryWorkflow','8.0.10'),('20261016004734_RepairWarehouseLocationColumns','8.0.10'),('20261016005831_RepairWarehouseLocationSchema','8.0.10'),('20261024015452_AddSalesContractsAndCommercialInvoices','8.0.10'),('20261029130908_AddRepairOrderLinkToOutboundOrderItems','8.0.10'),('20261029150000_AddSparePartPurchaseReceipts','8.0.10'),('20261030110000_AddInventoryAuditStockApplications','8.0.10'),('20261101111130_SyncMissingOrderHandoverSchema','8.0.10'),('20261101114312_SyncMergedOutboundWorkflowSchema','8.0.10'),('20261104081708_AddWarehousePlacementTasks','8.0.10'),('20261105021815_AddReceivingInvoiceLink','8.0.10'),('20261107163059_AddInventoryAuditTasks','8.0.10'),('20261108010000_AddWarehouseFloorPlan','8.0.10'),('20261112100000_AddRepairAssignments','8.0.10'),('20261112110000_AddRepairAssignmentUnassignedAt','8.0.10'),('20261114090000_AddOperationalStates','8.0.10'),('20261114111353_RemoveRedundantInstrumentColumns','8.0.10'),('20261114120730_BackfillReceivingRecordLogistics','8.0.10'),('20261114121114_RemoveSparePartLotBatchItemId','8.0.10'),('20261114153659_RemovePurchasePlanningAndOrders','8.0.10'),('20261115000100_DropSelectedDatabaseTablesOnly','8.0.10'),('20261115000200_RestoreInstrumentSellingPriceGroups','8.0.10'),('20261115000300_DropOrderHandoverTablesOnly','8.0.10'),('20261117153000_DropLegacyInspections','8.0.10'),('20261118100458_SynchronizeFinalDatabaseSchema','8.0.10'),('20261119041931_ConfigureInstrumentSellingPrices','8.0.10'),('20261119104154_AddOutboundOrderPaymentDetails','8.0.10'),('20261122090000_RestoreReceivingInspections','8.0.10'),('20261122090100_RemoveLegacyBatchReferences','8.0.10'),('20261122090200_RemoveObsoletePurchasePlanningModel','8.0.10'),('20261125090000_AddPermissionGroupCode','8.0.10'),('20261125093000_AddSalesContractPermissions','8.0.10'),('20261125100000_ConsolidateSystemRoles','8.0.10');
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
) ENGINE=InnoDB AUTO_INCREMENT=23 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `accessories`
--

LOCK TABLES `accessories` WRITE;
/*!40000 ALTER TABLE `accessories` DISABLE KEYS */;
INSERT INTO `accessories` VALUES (21,'PK93E4F584740B','Tai nghe dây','Khác',NULL,'Cái',92,10000.00,0.00,1029,NULL,'2026-11-25 05:48:22.462898','2026-11-30 08:01:01.846242'),(22,'ACC-20261125-814AAF','PIANO BENCH','Ghế & Phụ kiện',NULL,'Cái',58,0.00,0.00,1029,'Nhập kho từ phiếu RCV-20261124-0002 (Invoice: EP-260925) | Giá gốc: ¥0 JPY | Tỷ giá: 161.867983','2026-11-25 07:54:08.530977','2026-11-30 08:01:01.846242');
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
INSERT INTO `brands` VALUES (1,'KAN26 Test Brand','Authorization test',1,'2026-09-27 09:38:44.346809','2026-09-27 09:38:44.346839'),(2,'Yamaha','Development brand for authorization and inventory tests',1,'2026-09-27 09:57:28.720128','2026-09-27 09:57:28.720128'),(3,'Kawai','Development brand for authorization and inventory tests',1,'2026-09-27 09:57:28.720128','2026-09-27 09:57:28.720128'),(4,'Kaito','Được tạo tự động từ Purchase Proposal',1,'2026-10-13 08:18:50.642624','2026-10-13 08:18:50.642653'),(5,'DIAPASON',NULL,1,'2026-10-24 01:21:23.460718','2026-10-24 01:21:23.460747'),(6,'DIGITAL',NULL,1,'2026-10-24 01:21:23.727324','2026-10-24 01:21:23.727324'),(7,'SPARE',NULL,1,'2026-10-24 01:21:23.791149','2026-10-24 01:21:23.791149'),(8,'BALLINDAMM',NULL,1,'2026-10-29 08:24:54.793357','2026-10-29 08:24:54.793399'),(9,'ETERNA',NULL,1,'2026-10-29 08:24:54.915867','2026-10-29 08:24:54.915868'),(10,'KAISER',NULL,1,'2026-10-29 08:24:54.946462','2026-10-29 08:24:54.946462'),(11,'ROSENSTOCK',NULL,1,'2026-10-29 08:24:55.101814','2026-10-29 08:24:55.101814'),(12,'CASIO',NULL,1,'2026-10-29 08:24:55.569220','2026-10-29 08:24:55.569220'),(13,'KORG',NULL,1,'2026-10-29 08:24:56.144688','2026-10-29 08:24:56.144688'),(14,'ROLAND',NULL,1,'2026-10-29 08:24:56.187951','2026-10-29 08:24:56.187951'),(15,'GERSHWIN',NULL,1,'2026-11-21 14:52:45.827998','2026-11-21 14:52:45.828051'),(16,'Steinway & Sons','Thương hiệu piano Steinway & Sons',1,'2026-11-25 05:38:14.694880','2026-11-25 05:38:14.694880');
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
) ENGINE=InnoDB AUTO_INCREMENT=355 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `businessauditentries`
--

LOCK TABLES `businessauditentries` WRITE;
/*!40000 ALTER TABLE `businessauditentries` DISABLE KEYS */;
INSERT INTO `businessauditentries` VALUES (253,'InstrumentSellingPriceGroup',84,'SetPrice','','{\"ModelId\":121,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:02:13.201952'),(254,'InstrumentSellingPriceGroup',85,'SetPrice','','{\"ModelId\":122,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:02:16.146356'),(255,'InstrumentSellingPriceGroup',86,'SetPrice','','{\"ModelId\":123,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:02:17.915074'),(256,'InstrumentSellingPriceGroup',87,'SetPrice','','{\"ModelId\":115,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:02:19.538073'),(257,'InstrumentSellingPriceGroup',88,'SetPrice','','{\"ModelId\":116,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:02:22.016093'),(258,'InstrumentSellingPriceGroup',89,'SetPrice','','{\"ModelId\":117,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:02:23.716424'),(259,'InstrumentSellingPriceGroup',90,'SetPrice','','{\"ModelId\":118,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:02:24.653898'),(260,'InstrumentSellingPriceGroup',91,'SetPrice','','{\"ModelId\":119,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:02:26.345293'),(261,'InstrumentSellingPriceGroup',92,'SetPrice','','{\"ModelId\":120,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:02:27.701295'),(262,'InstrumentSellingPriceGroup',93,'SetPrice','','{\"ModelId\":111,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:02:31.890738'),(263,'InstrumentSellingPriceGroup',94,'SetPrice','','{\"ModelId\":112,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:02:32.516512'),(264,'InstrumentSellingPriceGroup',95,'SetPrice','','{\"ModelId\":48,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:02:33.765083'),(265,'InstrumentSellingPriceGroup',96,'SetPrice','','{\"ModelId\":107,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:02:41.529424'),(266,'InstrumentSellingPriceGroup',97,'SetPrice','','{\"ModelId\":108,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:02:43.111188'),(267,'InstrumentSellingPriceGroup',97,'SetPrice','{\"ModelId\":108,\"Condition\":\"Used\",\"SellingPrice\":5000000.00,\"Revision\":1}','{\"ModelId\":108,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":2}',3,'2026-11-20 08:02:46.206853'),(268,'InstrumentSellingPriceGroup',98,'SetPrice','','{\"ModelId\":109,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:02:47.536847'),(269,'InstrumentSellingPriceGroup',99,'SetPrice','','{\"ModelId\":113,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:02:49.364376'),(270,'InstrumentSellingPriceGroup',100,'SetPrice','','{\"ModelId\":114,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:02:50.808758'),(271,'InstrumentSellingPriceGroup',101,'SetPrice','','{\"ModelId\":36,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:02:52.410142'),(272,'InstrumentSellingPriceGroup',102,'SetPrice','','{\"ModelId\":110,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:02:53.849366'),(273,'InstrumentSellingPriceGroup',103,'SetPrice','','{\"ModelId\":103,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:02:58.865925'),(274,'InstrumentSellingPriceGroup',104,'SetPrice','','{\"ModelId\":104,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:03:00.316128'),(275,'InstrumentSellingPriceGroup',105,'SetPrice','','{\"ModelId\":31,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:03:01.186482'),(276,'InstrumentSellingPriceGroup',106,'SetPrice','','{\"ModelId\":32,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:03:03.059529'),(277,'InstrumentSellingPriceGroup',107,'SetPrice','','{\"ModelId\":105,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:03:04.886130'),(278,'InstrumentSellingPriceGroup',108,'SetPrice','','{\"ModelId\":33,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:03:06.252125'),(279,'InstrumentSellingPriceGroup',109,'SetPrice','','{\"ModelId\":106,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:03:07.595013'),(280,'InstrumentSellingPriceGroup',110,'SetPrice','','{\"ModelId\":35,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-20 08:03:08.820005'),(281,'RepairOrder',147,'RepairMaterialUsage','{\"Quantity\":5,\"UsedQuantity\":null,\"ReturnedQuantity\":0,\"StockQuantity\":45,\"RemainingQuantity\":45}','{\"Note\":\"Ph\\u00EDm \\u0111\\u00E0n tr\\u1EAFng: \\u0111\\u00E3 nh\\u1EADn 5, th\\u1EF1c d\\u00F9ng 4, ho\\u00E0n kho 1. Th\\u00F9ng: PN-LK-20261120-8B9A13A4-1-B1.\",\"RepairMaterialAllocationId\":34,\"RepairPartId\":49,\"SparePartLotId\":107,\"LocationId\":775,\"Quantity\":5,\"UsedQuantity\":4,\"ReturnedQuantity\":1,\"StockQuantity\":46,\"RemainingQuantity\":46}',4,'2026-11-20 08:18:32.941596'),(282,'DispatchOrder',25,'Update','PendingDispatch; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',11,'2026-11-20 08:33:45.185127'),(283,'DispatchOrder',25,'Update','PendingDispatch; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',11,'2026-11-20 09:01:10.448409'),(284,'DispatchOrder',25,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',11,'2026-11-20 09:01:20.572392'),(285,'DispatchOrder',25,'Update','Delivering; Unpaid; deposit=0.00','Delivered; Unpaid; deposit=0.00',11,'2026-11-20 09:01:26.047746'),(286,'DispatchOrder',26,'Update','PendingDispatch; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',11,'2026-11-20 09:10:26.389320'),(287,'DispatchOrder',26,'Update','PendingDispatch; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',11,'2026-11-20 09:26:31.185997'),(288,'DispatchOrder',26,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',11,'2026-11-20 10:15:14.384488'),(289,'DispatchOrder',26,'Update','Delivering; Unpaid; deposit=0.00','Delivered; Unpaid; deposit=0.00',11,'2026-11-20 10:15:19.101166'),(290,'DispatchOrder',27,'Update','PendingDispatch; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',11,'2026-11-21 15:03:46.174309'),(291,'DispatchOrder',27,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',11,'2026-11-21 15:04:34.757934'),(292,'DispatchOrder',27,'Update','Delivering; Unpaid; deposit=0.00','Delivered; Unpaid; deposit=0.00',11,'2026-11-21 15:04:37.543304'),(293,'RepairOrder',154,'RepairDeadlineCreated','','KTV phụ trách: Nguyễn Văn Sửa (KTV Trưởng). Hạn hoàn thành: 03:03 24/11/2026.',3,'2026-11-21 15:07:40.336662'),(294,'RepairOrder',154,'RepairMaterialUsage','{\"Quantity\":5,\"UsedQuantity\":null,\"ReturnedQuantity\":0,\"StockQuantity\":41,\"RemainingQuantity\":41}','{\"Note\":\"Ph\\u00EDm \\u0111\\u00E0n tr\\u1EAFng: \\u0111\\u00E3 nh\\u1EADn 5, th\\u1EF1c d\\u00F9ng 3, ho\\u00E0n kho 2. Th\\u00F9ng: PN-LK-20261120-8B9A13A4-1-B1.\",\"RepairMaterialAllocationId\":35,\"RepairPartId\":50,\"SparePartLotId\":107,\"LocationId\":775,\"Quantity\":5,\"UsedQuantity\":3,\"ReturnedQuantity\":2,\"StockQuantity\":43,\"RemainingQuantity\":43}',4,'2026-11-21 15:08:56.062316'),(295,'InstrumentSellingPriceGroup',111,'SetPrice','','{\"ModelId\":20,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-21 15:13:57.271232'),(296,'RepairOrder',156,'RepairDeadlineCreated','','KTV phụ trách: Nguyễn Văn Sửa (KTV Trưởng). Hạn hoàn thành: 15:16 26/11/2026.',3,'2026-11-24 08:17:02.038006'),(297,'InstrumentSellingPriceGroup',1,'SetPrice','','{\"ModelId\":107,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-25 05:53:04.838727'),(298,'InstrumentSellingPriceGroup',2,'SetPrice','','{\"ModelId\":108,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-25 05:53:08.207790'),(299,'InstrumentSellingPriceGroup',3,'SetPrice','','{\"ModelId\":109,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-25 05:53:09.066137'),(300,'InstrumentSellingPriceGroup',4,'SetPrice','','{\"ModelId\":106,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-25 05:53:10.356395'),(301,'InstrumentSellingPriceGroup',5,'SetPrice','','{\"ModelId\":35,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-25 05:53:12.296119'),(302,'InstrumentSellingPriceGroup',6,'SetPrice','','{\"ModelId\":36,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-25 05:53:13.182854'),(303,'InstrumentSellingPriceGroup',7,'SetPrice','','{\"ModelId\":110,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-25 05:53:14.437814'),(304,'InstrumentSellingPriceGroup',8,'SetPrice','','{\"ModelId\":111,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-25 05:53:16.187039'),(305,'InstrumentSellingPriceGroup',9,'SetPrice','','{\"ModelId\":112,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-25 05:53:17.364087'),(306,'InstrumentSellingPriceGroup',10,'SetPrice','','{\"ModelId\":48,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-25 05:53:18.663374'),(307,'InstrumentSellingPriceGroup',11,'SetPrice','','{\"ModelId\":103,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-25 05:53:21.339512'),(308,'InstrumentSellingPriceGroup',12,'SetPrice','','{\"ModelId\":104,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-25 05:53:22.626252'),(309,'InstrumentSellingPriceGroup',13,'SetPrice','','{\"ModelId\":31,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-25 05:53:24.096085'),(310,'InstrumentSellingPriceGroup',14,'SetPrice','','{\"ModelId\":32,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-25 05:53:25.700390'),(311,'InstrumentSellingPriceGroup',15,'SetPrice','','{\"ModelId\":105,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-25 05:53:27.511301'),(312,'InstrumentSellingPriceGroup',16,'SetPrice','','{\"ModelId\":33,\"Condition\":\"Used\",\"SellingPrice\":5000000,\"Revision\":1}',3,'2026-11-25 05:53:28.737495'),(313,'DispatchOrder',29,'Update','PendingDispatch; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',11,'2026-11-25 05:56:56.759178'),(314,'DispatchOrder',29,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',11,'2026-11-25 05:56:58.729852'),(315,'DispatchOrder',29,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',11,'2026-11-25 05:57:06.852572'),(316,'DispatchOrder',29,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',11,'2026-11-25 05:57:12.096490'),(317,'SparePart',89,'OnSiteIssue','stock=200','stock=195; quantity=5; dispatch=29',4,'2026-11-25 05:57:27.022362'),(318,'DispatchOrder',29,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',4,'2026-11-25 05:57:27.023176'),(319,'DispatchOrder',29,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',4,'2026-11-25 05:57:48.419945'),(320,'SparePart',89,'OnSiteSurplusReturn','stock=195','stock=200; location=999; dispatch=29',4,'2026-11-25 06:08:57.056403'),(321,'DispatchOrder',29,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',4,'2026-11-25 06:08:57.056767'),(322,'DispatchOrder',29,'Update','Delivering; Unpaid; deposit=0.00','Delivered; Unpaid; deposit=0.00',11,'2026-11-25 06:23:08.281296'),(323,'DispatchOrder',29,'Update','Delivered; Unpaid; deposit=0.00','Returning; Unpaid; deposit=0.00',11,'2026-11-25 06:24:09.428987'),(324,'DispatchOrder',29,'AfterSales','10','ArrivedAtWarehouse',11,'2026-11-25 06:24:11.246629'),(325,'DispatchOrder',29,'AfterSales','11','RepairAssigned',3,'2026-11-25 06:24:35.840740'),(326,'DispatchOrder',29,'AfterSales','12','Completed',6,'2026-11-25 06:27:06.223918'),(327,'DispatchOrder',30,'Update','PendingDispatch; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',11,'2026-11-25 06:35:43.342563'),(328,'DispatchOrder',30,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',11,'2026-11-25 06:35:45.779172'),(329,'DispatchOrder',30,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',11,'2026-11-25 06:35:54.084241'),(330,'DispatchOrder',30,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',11,'2026-11-25 06:36:01.800988'),(331,'DispatchOrder',30,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',10,'2026-11-25 06:37:16.229598'),(332,'DispatchOrder',30,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',10,'2026-11-25 06:37:26.998371'),(333,'DispatchOrder',30,'Update','Delivering; Unpaid; deposit=0.00','Delivered; Unpaid; deposit=0.00',11,'2026-11-25 06:37:57.331990'),(334,'RepairOrder',164,'RepairMaterialUsage','{\"Quantity\":5,\"UsedQuantity\":null,\"ReturnedQuantity\":0,\"StockQuantity\":195,\"RemainingQuantity\":95}','{\"Note\":\"Ph\\u00EDm \\u0111\\u00E0n tr\\u1EAFng: \\u0111\\u00E3 nh\\u1EADn 5, th\\u1EF1c d\\u00F9ng 4, ho\\u00E0n kho 1. Th\\u00F9ng: PN-LK-20261125-0D4BEB7F-1-B1.\",\"RepairMaterialAllocationId\":36,\"RepairPartId\":51,\"SparePartLotId\":118,\"LocationId\":999,\"Quantity\":5,\"UsedQuantity\":4,\"ReturnedQuantity\":1,\"StockQuantity\":196,\"RemainingQuantity\":96}',4,'2026-11-25 07:37:52.585649'),(335,'DispatchOrder',31,'Update','PendingDispatch; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',11,'2026-11-25 07:38:54.319911'),(336,'DispatchOrder',31,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',11,'2026-11-25 07:39:39.746060'),(337,'DispatchOrder',31,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',11,'2026-11-25 07:39:57.106594'),(338,'DispatchOrder',31,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',11,'2026-11-25 07:40:03.211143'),(339,'DispatchOrder',31,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',4,'2026-11-25 07:40:22.414727'),(340,'DispatchOrder',31,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',4,'2026-11-25 07:40:35.296382'),(341,'DispatchOrder',31,'Update','Delivering; Unpaid; deposit=0.00','Returning; Unpaid; deposit=0.00',11,'2026-11-25 07:42:26.382880'),(342,'DispatchOrder',31,'AfterSales','7','ArrivedAtWarehouse',11,'2026-11-25 07:42:28.806821'),(343,'DispatchOrder',31,'AfterSales','8','RepairAssigned',3,'2026-11-25 07:42:48.655999'),(344,'DispatchOrder',31,'AfterSales','9','Completed',6,'2026-11-25 07:44:47.990847'),(345,'DispatchOrder',32,'Update','PendingDispatch; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',11,'2026-11-25 07:48:59.434879'),(346,'DispatchOrder',32,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',11,'2026-11-25 07:49:31.997127'),(347,'DispatchOrder',32,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',11,'2026-11-25 07:49:40.879801'),(348,'DispatchOrder',32,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',11,'2026-11-25 07:49:46.434991'),(349,'SparePart',89,'OnSiteIssue','stock=196','stock=191; quantity=5; dispatch=32',4,'2026-11-25 07:49:58.634611'),(350,'DispatchOrder',32,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',4,'2026-11-25 07:49:58.635535'),(351,'DispatchOrder',32,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',4,'2026-11-25 07:50:06.715169'),(352,'SparePart',89,'OnSiteSurplusReturn','stock=191','stock=196; location=999; dispatch=32',4,'2026-11-25 07:50:13.669943'),(353,'DispatchOrder',32,'Update','Delivering; Unpaid; deposit=0.00','Delivering; Unpaid; deposit=0.00',4,'2026-11-25 07:50:13.670384'),(354,'DispatchOrder',32,'Update','Delivering; Unpaid; deposit=0.00','Delivered; Unpaid; deposit=0.00',11,'2026-12-03 13:18:50.190396');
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
) ENGINE=InnoDB AUTO_INCREMENT=35 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `commercial_invoices`
--

LOCK TABLES `commercial_invoices` WRITE;
/*!40000 ALTER TABLE `commercial_invoices` DISABLE KEYS */;
INSERT INTO `commercial_invoices` VALUES (33,'EP-261003','EP-261003',NULL,'2026-09-12 00:00:00.000000','EPCO INC.','1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN','SUNRISE IMPORT EXPORT TRADING DEVELOPMENT LIMITED COMPANY','Lot GH 17, Tan Vien Resettlement Area, An Thang Commune, An Lao District, Hai Phong City, Vietnam','FUKUOKA DATE OF SHIPMENT','CAT LAI',82,1000000.00,'JPY','MATCHED','{\"status\":\"MATCHED\",\"statusText\":\"Khớp hoàn toàn 100% với Hợp đồng\",\"matchedCount\":83,\"missingInfoCount\":0,\"shortageCount\":0,\"excessCount\":0,\"mismatchCount\":0,\"priceMismatchCount\":0,\"contractUnits\":82,\"invoiceUnits\":82,\"unitsDiff\":0,\"contractAmount\":1000000,\"invoiceAmount\":1000000,\"amountDiff\":0,\"currency\":\"JPY\"}','Completed','[{\"no\":1,\"usedInstrument\":\"DIGITAL UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CA93\",\"serialNo\":\"E053570\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":15000},{\"no\":2,\"usedInstrument\":\"DIGITAL UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CA9500GP\",\"serialNo\":\"E088208\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":23000},{\"no\":3,\"usedInstrument\":\"DIGITAL UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"DUP7\",\"serialNo\":\"44706\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":13000},{\"no\":4,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"EL500\",\"serialNo\":\"27300\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":5000},{\"no\":5,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"EL500\",\"serialNo\":\"10100\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":5000},{\"no\":6,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"EL700\",\"serialNo\":\"6770\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":6000},{\"no\":7,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"EL900\",\"serialNo\":\"16093\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":10000},{\"no\":8,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELB02\",\"serialNo\":\"JCZL01083\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":20000},{\"no\":9,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01\",\"serialNo\":\"JAKP01956\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":16000},{\"no\":10,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01C\",\"serialNo\":\"JAKP01511\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":28000},{\"no\":11,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"AP12S\",\"serialNo\":\"I002435\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":5000},{\"no\":12,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"AP400\",\"serialNo\":\"8100783\",\"quantity\":1,\"year\":null,\"origin\":\"CHN\",\"price\":6000},{\"no\":13,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"AP45\",\"serialNo\":\"6100789\",\"quantity\":1,\"year\":null,\"origin\":\"CHN\",\"price\":6000},{\"no\":14,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX100\",\"serialNo\":\"6119823\",\"quantity\":1,\"year\":null,\"origin\":\"CHN\",\"price\":5000},{\"no\":15,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX730CY\",\"serialNo\":\"902BDC10K057670\",\"quantity\":1,\"year\":null,\"origin\":\"CHN\",\"price\":6000},{\"no\":16,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX760\",\"serialNo\":\"922EDC171157217\",\"quantity\":1,\"year\":null,\"origin\":\"CHN\",\"price\":8000},{\"no\":17,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX770BK\",\"serialNo\":\"940ADC115111870ACC\",\"quantity\":1,\"year\":null,\"origin\":\"CHN\",\"price\":9000},{\"no\":18,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CN23\",\"serialNo\":\"E044379\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":10000},{\"no\":19,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CN24C\",\"serialNo\":\"E077160\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":9000},{\"no\":20,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CN25\",\"serialNo\":\"E124002\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":12000},{\"no\":21,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CN25C\",\"serialNo\":\"E113455\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":11000},{\"no\":22,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CN27\",\"serialNo\":\"E183897\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":13000},{\"no\":23,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CN370GP\",\"serialNo\":\"E163221\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":15000},{\"no\":24,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CN370GP\",\"serialNo\":\"E157803\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":15000},{\"no\":25,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"KDP70B\",\"serialNo\":\"E225002\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":13000},{\"no\":26,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"PN2\",\"serialNo\":\"9915079\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":6000},{\"no\":27,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KORG\",\"modelNo\":\"B1\",\"serialNo\":\"505997\",\"quantity\":1,\"year\":null,\"origin\":\"CHN\",\"price\":6000},{\"no\":28,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KORG\",\"modelNo\":\"C1Air\",\"serialNo\":\"106248\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":6000},{\"no\":29,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KORG\",\"modelNo\":\"C520\",\"serialNo\":\"762\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":6000},{\"no\":30,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP2\",\"serialNo\":\"ZR33262\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":9000},{\"no\":31,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP205GP\",\"serialNo\":\"ZX13141\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":12000},{\"no\":32,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP207\",\"serialNo\":\"ZY53473\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":11000},{\"no\":33,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP302\",\"serialNo\":\"ZZ62434\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":15000},{\"no\":34,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP305GP\",\"serialNo\":\"Z3B6916\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":17000},{\"no\":35,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP335\",\"serialNo\":\"ZL51808\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":8000},{\"no\":36,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP503\",\"serialNo\":\"Z3C1970\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":19000},{\"no\":37,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP506GP\",\"serialNo\":\"Z7F4919\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":23000},{\"no\":38,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP506GP\",\"serialNo\":\"Z7F4813\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":23000},{\"no\":39,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP507\",\"serialNo\":\"Z3D0424\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":23000},{\"no\":40,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HPi5\",\"serialNo\":\"ZT33163\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":12000},{\"no\":41,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP120\",\"serialNo\":\"601625\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":11000},{\"no\":42,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP120\",\"serialNo\":\"617631\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":11000},{\"no\":43,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP120\",\"serialNo\":\"617602\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":11000},{\"no\":44,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP123\",\"serialNo\":\"38073\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":7000},{\"no\":45,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP130\",\"serialNo\":\"602299\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":11000},{\"no\":46,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP133\",\"serialNo\":\"16173\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":8000},{\"no\":47,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP133\",\"serialNo\":\"8900\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":8000},{\"no\":48,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP156\",\"serialNo\":\"45400\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":8000},{\"no\":49,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP230\",\"serialNo\":\"JCMH01191\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":14000},{\"no\":50,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP230M\",\"serialNo\":\"JCLJ01590\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":14000},{\"no\":51,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP330\",\"serialNo\":\"JCPJ1004\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":14000},{\"no\":52,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP330\",\"serialNo\":\"JCPN01651\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":14000},{\"no\":53,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP330C\",\"serialNo\":\"JCQP01151\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":14000},{\"no\":54,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP340\",\"serialNo\":\"JCQM01067\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":14000},{\"no\":55,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP430M\",\"serialNo\":\"JCSJ01075\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":16000},{\"no\":56,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP535\",\"serialNo\":\"JCWP01118\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":23000},{\"no\":57,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP535\",\"serialNo\":\"JCUN01064\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":23000},{\"no\":58,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP535B\",\"serialNo\":\"JCVP01123\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":23000},{\"no\":59,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP560\",\"serialNo\":\"10851\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":6000},{\"no\":60,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP560\",\"serialNo\":\"10547\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":6000},{\"no\":61,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP575R\",\"serialNo\":\"JCWP01082\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":23000},{\"no\":62,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP711\",\"serialNo\":\"25875\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":6000},{\"no\":63,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP860\",\"serialNo\":\"8914\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":5000},{\"no\":64,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP930\",\"serialNo\":\"CLP-930\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":6000},{\"no\":65,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLPS308PE\",\"serialNo\":\"JCQN01001\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":24000},{\"no\":66,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"P125A\",\"serialNo\":\"JBCN01132\",\"quantity\":1,\"year\":null,\"origin\":\"CHN\",\"price\":6000},{\"no\":67,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"SCLP430B\",\"serialNo\":\"JCSN01150\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":16000},{\"no\":68,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP101\",\"serialNo\":\"15351\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":5000},{\"no\":69,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP131\",\"serialNo\":\"JBNY01357\",\"quantity\":1,\"year\":null,\"origin\":\"CHN\",\"price\":11000},{\"no\":70,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP131C\",\"serialNo\":\"JBNL01108\",\"quantity\":1,\"year\":null,\"origin\":\"CHN\",\"price\":11000},{\"no\":71,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP140\",\"serialNo\":\"JCOM01301\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":11000},{\"no\":72,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP140\",\"serialNo\":\"JCPL01629\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":11000},{\"no\":73,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP151\",\"serialNo\":\"JCMI01168\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":11000},{\"no\":74,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP151\",\"serialNo\":\"JCMJ01100\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":11000},{\"no\":75,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP160\",\"serialNo\":\"JCDI01382\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":11000},{\"no\":76,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP161\",\"serialNo\":\"JCRH01757\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":13000},{\"no\":77,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP162\",\"serialNo\":\"JCUK01371\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":14000},{\"no\":78,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP162\",\"serialNo\":\"JCUO01779\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":14000},{\"no\":79,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP162\",\"serialNo\":\"JCUN01628\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":14000},{\"no\":80,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP163\",\"serialNo\":\"JCWP01011\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":15000},{\"no\":81,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDPS31\",\"serialNo\":\"JCRI01030\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":8000},{\"no\":82,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDPS31\",\"serialNo\":\"JCQO01231\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":18000},{\"no\":83,\"usedInstrument\":\"PIANO BENCH\",\"condition\":\"Used\",\"maker\":\"\",\"modelNo\":\"\",\"serialNo\":\"\",\"quantity\":60,\"year\":null,\"origin\":\"\",\"price\":0}]',NULL,'2026-11-25 05:51:48.146508','2026-11-25 05:52:51.239021',NULL,'None',161.8680,186000.00,'RCV-20261124-0001',83,'{\"receivingRecordId\":83,\"receivingCode\":\"RCV-20261124-0001\",\"receivedDate\":\"2026-11-24T17:00:00Z\",\"status\":\"Completed\",\"invoiceNo\":\"EP-261003\",\"contractNo\":\"EP-261003\",\"finalTotalAmount\":186000,\"exchangeRate\":161.867983,\"items\":[{\"category\":\"PIANO\",\"usedInstrument\":\"DIGITAL UPRIGHT PIANO\",\"quantity\":1,\"locationId\":1009,\"locationLabelAtReceiving\":\"Khu v\\u1EF1c \\u0110\\u00E0n c\\u01A1 \\u203A A1 \\u203A 1\",\"price\":15000,\"maker\":\"Kawai\",\"modelNo\":\"CA93\",\"serialNo\":\"E053570\",\"condition\":\"Used\",\"isExtra\":false},{\"category\":\"PIANO\",\"usedInstrument\":\"DIGITAL UPRIGHT PIANO\",\"quantity\":1,\"locationId\":1010,\"locationLabelAtReceiving\":\"Khu v\\u1EF1c \\u0110\\u00E0n c\\u01A1 \\u203A A1 \\u203A 2\",\"price\":23000,\"maker\":\"Kawai\",\"modelNo\":\"CA9500GP\",\"serialNo\":\"E088208\",\"condition\":\"Used\",\"isExtra\":false},{\"category\":\"PIANO\",\"usedInstrument\":\"Upright Piano\",\"quantity\":1,\"locationId\":1011,\"locationLabelAtReceiving\":\"Khu v\\u1EF1c \\u0110\\u00E0n c\\u01A1 \\u203A A1 \\u203A 3\",\"price\":13000,\"maker\":\"Yamaha\",\"modelNo\":\"DUP7\",\"serialNo\":\"44706\",\"condition\":\"Used\",\"isExtra\":false},{\"category\":\"PIANO\",\"usedInstrument\":\"Digital Piano\",\"quantity\":1,\"locationId\":1019,\"locationLabelAtReceiving\":\"Khu v\\u1EF1c \\u0110\\u00E0n \\u0111i\\u1EC7n \\u203A D1 \\u203A 1\",\"price\":5000,\"maker\":\"Yamaha\",\"modelNo\":\"EL500\",\"serialNo\":\"27300\",\"condition\":\"Used\",\"isExtra\":false},{\"category\":\"PIANO\",\"usedInstrument\":\"Digital Piano\",\"quantity\":1,\"locationId\":1020,\"locationLabelAtReceiving\":\"Khu v\\u1EF1c \\u0110\\u00E0n \\u0111i\\u1EC7n \\u203A D1 \\u203A 2\",\"price\":5000,\"maker\":\"Yamaha\",\"modelNo\":\"EL500\",\"serialNo\":\"10100\",\"condition\":\"Used\",\"isExtra\":false},{\"category\":\"PIANO\",\"usedInstrument\":\"ELECTRIC ORGAN\",\"quantity\":1,\"locationId\":1021,\"locationLabelAtReceiving\":\"Khu v\\u1EF1c \\u0110\\u00E0n \\u0111i\\u1EC7n \\u203A D1 \\u203A 3\",\"price\":6000,\"maker\":\"Yamaha\",\"modelNo\":\"EL700\",\"serialNo\":\"6770\",\"condition\":\"Used\",\"isExtra\":false},{\"category\":\"PIANO\",\"usedInstrument\":\"Digital Piano\",\"quantity\":1,\"locationId\":1022,\"locationLabelAtReceiving\":\"Khu v\\u1EF1c \\u0110\\u00E0n \\u0111i\\u1EC7n \\u203A D1 \\u203A 4\",\"price\":10000,\"maker\":\"Yamaha\",\"modelNo\":\"EL900\",\"serialNo\":\"16093\",\"condition\":\"Used\",\"isExtra\":false},{\"category\":\"PIANO\",\"usedInstrument\":\"ELECTRIC ORGAN\",\"quantity\":1,\"locationId\":1023,\"locationLabelAtReceiving\":\"Khu v\\u1EF1c \\u0110\\u00E0n \\u0111i\\u1EC7n \\u203A D1 \\u203A 5\",\"price\":20000,\"maker\":\"Yamaha\",\"modelNo\":\"ELB02\",\"serialNo\":\"JCZL01083\",\"condition\":\"Used\",\"isExtra\":false},{\"category\":\"PIANO\",\"usedInstrument\":\"Digital Piano\",\"quantity\":1,\"locationId\":1024,\"locationLabelAtReceiving\":\"Khu v\\u1EF1c \\u0110\\u00E0n \\u0111i\\u1EC7n \\u203A D1 \\u203A 6\",\"price\":16000,\"maker\":\"Yamaha\",\"modelNo\":\"ELS01\",\"serialNo\":\"JAKP01956\",\"condition\":\"Used\",\"isExtra\":false},{\"category\":\"PIANO\",\"usedInstrument\":\"Digital Piano\",\"quantity\":1,\"locationId\":1025,\"locationLabelAtReceiving\":\"Khu v\\u1EF1c \\u0110\\u00E0n \\u0111i\\u1EC7n \\u203A D1 \\u203A 7\",\"price\":28000,\"maker\":\"Yamaha\",\"modelNo\":\"ELS01C\",\"serialNo\":\"JAKP01511\",\"condition\":\"Used\",\"isExtra\":false},{\"category\":\"PIANO\",\"usedInstrument\":\"Digital Piano\",\"quantity\":1,\"locationId\":1015,\"locationLabelAtReceiving\":\"Khu v\\u1EF1c \\u0110\\u00E0n c\\u01A1 \\u203A A1 \\u203A 7\",\"price\":5000,\"maker\":\"CASIO\",\"modelNo\":\"AP12S\",\"serialNo\":\"I002435\",\"condition\":\"Used\",\"isExtra\":false},{\"category\":\"PIANO\",\"usedInstrument\":\"Digital Piano\",\"quantity\":1,\"locationId\":1012,\"locationLabelAtReceiving\":\"Khu v\\u1EF1c \\u0110\\u00E0n c\\u01A1 \\u203A A1 \\u203A 4\",\"price\":6000,\"maker\":\"CASIO\",\"modelNo\":\"AP400\",\"serialNo\":\"8100783\",\"condition\":\"Used\",\"isExtra\":false},{\"category\":\"PIANO\",\"usedInstrument\":\"Digital Piano\",\"quantity\":1,\"locationId\":1013,\"locationLabelAtReceiving\":\"Khu v\\u1EF1c \\u0110\\u00E0n c\\u01A1 \\u203A A1 \\u203A 5\",\"price\":6000,\"maker\":\"CASIO\",\"modelNo\":\"AP45\",\"serialNo\":\"6100789\",\"condition\":\"Used\",\"isExtra\":false},{\"category\":\"PIANO\",\"usedInstrument\":\"Digital Piano\",\"quantity\":1,\"locationId\":1014,\"locationLabelAtReceiving\":\"Khu v\\u1EF1c \\u0110\\u00E0n c\\u01A1 \\u203A A1 \\u203A 6\",\"price\":5000,\"maker\":\"CASIO\",\"modelNo\":\"PX100\",\"serialNo\":\"6119823\",\"condition\":\"Used\",\"isExtra\":false},{\"category\":\"PIANO\",\"usedInstrument\":\"Digital Piano\",\"quantity\":1,\"locationId\":1016,\"locationLabelAtReceiving\":\"Khu v\\u1EF1c \\u0110\\u00E0n c\\u01A1 \\u203A A1 \\u203A 8\",\"price\":6000,\"maker\":\"CASIO\",\"modelNo\":\"PX730CY\",\"serialNo\":\"902BDC10K057670\",\"condition\":\"Used\",\"isExtra\":false},{\"category\":\"PIANO\",\"usedInstrument\":\"Digital Piano\",\"quantity\":1,\"locationId\":1017,\"locationLabelAtReceiving\":\"Khu v\\u1EF1c \\u0110\\u00E0n c\\u01A1 \\u203A A1 \\u203A 9\",\"price\":8000,\"maker\":\"CASIO\",\"modelNo\":\"PX760\",\"serialNo\":\"922EDC171157217\",\"condition\":\"Used\",\"isExtra\":false},{\"category\":\"PIANO\",\"usedInstrument\":\"Digital Piano\",\"quantity\":1,\"locationId\":1018,\"locationLabelAtReceiving\":\"Khu v\\u1EF1c \\u0110\\u00E0n c\\u01A1 \\u203A A1 \\u203A 10\",\"price\":9000,\"maker\":\"CASIO\",\"modelNo\":\"PX770BK\",\"serialNo\":\"940ADC115111870ACC\",\"condition\":\"Used\",\"isExtra\":false}],\"pendingCompensationItems\":[],\"extraItemsCount\":0,\"receivedInvoiceLineIndexes\":[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]}',814000.00,'deduct'),(34,'EP-260925','EP-260925',35,'2026-09-15 00:00:00.000000','EPCO INC.','1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN','SUNRISE IMPORT EXPORT TRADING DEVELOPMENT LIMITED COMPANY','Lot GH 17, Tan Vien Resettlement Area, An Thang Commune, An Lao District, Hai Phong City, Vietnam','YOKOHAMA DATE OF SHIPMENT','CAT LAI',108,1750000.00,'JPY','DISCREPANCY','{\"status\":\"MATCHED\",\"statusText\":\"Thiếu thông tin (1 sản phẩm thiếu số Serial)\",\"matchedCount\":108,\"missingInfoCount\":1,\"shortageCount\":0,\"excessCount\":0,\"mismatchCount\":0,\"priceMismatchCount\":0,\"contractUnits\":108,\"invoiceUnits\":108,\"unitsDiff\":0,\"contractAmount\":1750000,\"invoiceAmount\":1750000,\"amountDiff\":0,\"currency\":\"JPY\"}','Completed','[{\"no\":1,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"BALLINDAMM\",\"modelNo\":\"BU50\",\"serialNo\":\"203710\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":8000},{\"no\":2,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"ETERNA\",\"modelNo\":\"1\",\"serialNo\":\"76954\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":8000},{\"no\":3,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAISER\",\"modelNo\":\"K35H\",\"serialNo\":\"777948\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":8000},{\"no\":4,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"BL31\",\"serialNo\":\"951836\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":14000},{\"no\":5,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"BL51\",\"serialNo\":\"K990353\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":14000},{\"no\":6,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"BL51\",\"serialNo\":\"K924132\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":14000},{\"no\":7,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"DS60B\",\"serialNo\":\"1774800\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":28000},{\"no\":8,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"DS65\",\"serialNo\":\"1996213\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":28000},{\"no\":9,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"NS15\",\"serialNo\":\"1623745\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":20000},{\"no\":10,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"ROSENSTOCK\",\"modelNo\":\"R-2\",\"serialNo\":\"24237\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":8000},{\"no\":11,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U1E\",\"serialNo\":\"727256\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":18000},{\"no\":12,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U1E\",\"serialNo\":\"835898\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":18000},{\"no\":13,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U1E\",\"serialNo\":\"855318\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":18000},{\"no\":14,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U1H\",\"serialNo\":\"3026539\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":36000},{\"no\":15,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U1H\",\"serialNo\":\"2390379\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":32000},{\"no\":16,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U1H\",\"serialNo\":\"2370814\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":32000},{\"no\":17,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U3E\",\"serialNo\":\"602077\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":24000},{\"no\":18,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U3E\",\"serialNo\":\"754548\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":24000},{\"no\":19,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U3H\",\"serialNo\":\"2008571\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":54000},{\"no\":20,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U3H\",\"serialNo\":\"2209582\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":54000},{\"no\":21,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"UX\",\"serialNo\":\"2119225\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":45000},{\"no\":22,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"UX\",\"serialNo\":\"2217403\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":45000},{\"no\":23,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"UX\",\"serialNo\":\"2236513\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":45000},{\"no\":24,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"W102B\",\"serialNo\":\"3566414\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":52000},{\"no\":25,\"usedInstrument\":\"DIGITAL UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"DUP7\",\"serialNo\":\"41200\",\"quantity\":1,\"year\":2002,\"origin\":\"JPN\",\"price\":14000},{\"no\":26,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"EL500\",\"serialNo\":\"19164\",\"quantity\":1,\"year\":2000,\"origin\":\"JPN\",\"price\":5000},{\"no\":27,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"EL900\",\"serialNo\":\"22389\",\"quantity\":1,\"year\":1999,\"origin\":\"JPN\",\"price\":9000},{\"no\":28,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELB01\",\"serialNo\":\"JCMJ01899\",\"quantity\":1,\"year\":2006,\"origin\":\"IND\",\"price\":5000},{\"no\":29,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELB01\",\"serialNo\":\"JCMX01219\",\"quantity\":1,\"year\":2006,\"origin\":\"IND\",\"price\":5000},{\"no\":30,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELB01\",\"serialNo\":\"JCML01200\",\"quantity\":1,\"year\":2006,\"origin\":\"IND\",\"price\":5000},{\"no\":31,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01\",\"serialNo\":\"JALMO2192\",\"quantity\":1,\"year\":2005,\"origin\":\"JPN\",\"price\":16000},{\"no\":32,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01C\",\"serialNo\":\"JAOM1104\",\"quantity\":1,\"year\":2008,\"origin\":\"JPN\",\"price\":28000},{\"no\":33,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01C\",\"serialNo\":\"JAKO02432\",\"quantity\":1,\"year\":2004,\"origin\":\"JPN\",\"price\":28000},{\"no\":34,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01U\",\"serialNo\":\"JARX01016\",\"quantity\":1,\"year\":2011,\"origin\":\"JPN\",\"price\":16000},{\"no\":35,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"AP200\",\"serialNo\":\"8017456AER\",\"quantity\":1,\"year\":2009,\"origin\":\"CHN\",\"price\":6000},{\"no\":36,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"AP26\",\"serialNo\":\"6102935\",\"quantity\":1,\"year\":2005,\"origin\":\"CHN\",\"price\":6000},{\"no\":37,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"AP420BN\",\"serialNo\":\"906BDC113018663\",\"quantity\":1,\"year\":2011,\"origin\":\"CHN\",\"price\":8000},{\"no\":38,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"AP450BN\",\"serialNo\":\"926BDC136013888\",\"quantity\":1,\"year\":2013,\"origin\":\"CHN\",\"price\":8000},{\"no\":39,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"AP470BN\",\"serialNo\":\"943BDC129007022DED\",\"quantity\":1,\"year\":2022,\"origin\":\"CHN\",\"price\":10000},{\"no\":40,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"AP700BK\",\"serialNo\":\"934ADC174003140\",\"quantity\":1,\"year\":2017,\"origin\":\"CHN\",\"price\":7000},{\"no\":41,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"LK516\",\"serialNo\":\"873BDC19K058122ABB\",\"quantity\":1,\"year\":2019,\"origin\":\"CHN\",\"price\":1000},{\"no\":42,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX700\",\"serialNo\":\"6035435R\",\"quantity\":1,\"year\":2006,\"origin\":\"CHN\",\"price\":6000},{\"no\":43,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX700\",\"serialNo\":\"6010018\",\"quantity\":1,\"year\":2005,\"origin\":\"CHN\",\"price\":6000},{\"no\":44,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX700\",\"serialNo\":\"6024756R\",\"quantity\":1,\"year\":2006,\"origin\":\"CHN\",\"price\":6000},{\"no\":45,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX720\",\"serialNo\":\"8061017BLR\",\"quantity\":1,\"year\":2008,\"origin\":\"CHN\",\"price\":6000},{\"no\":46,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX730BK\",\"serialNo\":\"902ADC108051992\",\"quantity\":1,\"year\":2010,\"origin\":\"CHN\",\"price\":6000},{\"no\":47,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX730BK\",\"serialNo\":\"902ADC111064710\",\"quantity\":1,\"year\":2011,\"origin\":\"CHN\",\"price\":6000},{\"no\":48,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX770BK\",\"serialNo\":\"940ADC128148703BEF\",\"quantity\":1,\"year\":2022,\"origin\":\"CHN\",\"price\":9000},{\"no\":49,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX800\",\"serialNo\":\"8101947\",\"quantity\":1,\"year\":2007,\"origin\":\"CHN\",\"price\":6000},{\"no\":50,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CA48A\",\"serialNo\":\"Y025723\",\"quantity\":1,\"year\":2018,\"origin\":\"CHN\",\"price\":24000},{\"no\":51,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CA4900GPW\",\"serialNo\":\"E238469\",\"quantity\":1,\"year\":2022,\"origin\":\"IND\",\"price\":28000},{\"no\":52,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CA49A\",\"serialNo\":\"Y042884\",\"quantity\":1,\"year\":2020,\"origin\":\"CHN\",\"price\":28000},{\"no\":53,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CA49A\",\"serialNo\":\"Y078912\",\"quantity\":1,\"year\":2022,\"origin\":\"CHN\",\"price\":28000},{\"no\":54,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CA58A\",\"serialNo\":\"E196177\",\"quantity\":1,\"year\":2019,\"origin\":\"IND\",\"price\":28000},{\"no\":55,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CA65R\",\"serialNo\":\"E115705\",\"quantity\":1,\"year\":2014,\"origin\":\"IND\",\"price\":16000},{\"no\":56,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CL25C\",\"serialNo\":\"9943195\",\"quantity\":1,\"year\":2009,\"origin\":\"IND\",\"price\":8000},{\"no\":57,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CN201R\",\"serialNo\":\"Y089799\",\"quantity\":1,\"year\":2022,\"origin\":\"JPN\",\"price\":23000},{\"no\":58,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CN22R\",\"serialNo\":\"EO12812\",\"quantity\":1,\"year\":2009,\"origin\":\"IND\",\"price\":9000},{\"no\":59,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CN22R\",\"serialNo\":\"E010711\",\"quantity\":1,\"year\":2008,\"origin\":\"IND\",\"price\":9000},{\"no\":60,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CN23R\",\"serialNo\":\"EO56994\",\"quantity\":1,\"year\":2011,\"origin\":\"IND\",\"price\":10000},{\"no\":61,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CN33B\",\"serialNo\":\"EO48523\",\"quantity\":1,\"year\":2011,\"origin\":\"IND\",\"price\":11000},{\"no\":62,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CN370GPMB\",\"serialNo\":\"E178631\",\"quantity\":1,\"year\":2018,\"origin\":\"IND\",\"price\":15000},{\"no\":63,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"KDP120R\",\"serialNo\":\"Y110453\",\"quantity\":1,\"year\":2024,\"origin\":\"CHN\",\"price\":14000},{\"no\":64,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"PN290C\",\"serialNo\":\"9464928\",\"quantity\":1,\"year\":2003,\"origin\":\"JPN\",\"price\":6000},{\"no\":65,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KORG\",\"modelNo\":\"LP380\",\"serialNo\":\"61116\",\"quantity\":1,\"year\":2017,\"origin\":\"JPN\",\"price\":7000},{\"no\":66,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KORG\",\"modelNo\":\"LP380\",\"serialNo\":\"625\",\"quantity\":1,\"year\":2013,\"origin\":\"JPN\",\"price\":7000},{\"no\":67,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP 307\",\"serialNo\":\"ZZ10727\",\"quantity\":1,\"year\":2010,\"origin\":\"JPN\",\"price\":15000},{\"no\":68,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP103DCL\",\"serialNo\":\"ZT52117\",\"quantity\":1,\"year\":2005,\"origin\":\"JPN\",\"price\":11000},{\"no\":69,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP1800V\",\"serialNo\":\"ZF20844\",\"quantity\":1,\"year\":1993,\"origin\":\"JPN\",\"price\":5000},{\"no\":70,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP203-LC\",\"serialNo\":\"ZW11857\",\"quantity\":1,\"year\":2007,\"origin\":\"JPN\",\"price\":9000},{\"no\":71,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP207\",\"serialNo\":\"ZV50286\",\"quantity\":1,\"year\":2007,\"origin\":\"JPN\",\"price\":11000},{\"no\":72,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP3800\",\"serialNo\":\"ZH33069\",\"quantity\":1,\"year\":1995,\"origin\":\"JPN\",\"price\":6000},{\"no\":73,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP504\",\"serialNo\":\"Z7E1313\",\"quantity\":1,\"year\":2014,\"origin\":\"JPN\",\"price\":19000},{\"no\":74,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP506GP\",\"serialNo\":\"Z7E3351\",\"quantity\":1,\"year\":2014,\"origin\":\"JPN\",\"price\":23000},{\"no\":75,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP555G\",\"serialNo\":\"ZK80413\",\"quantity\":1,\"year\":1998,\"origin\":\"JPN\",\"price\":7000},{\"no\":76,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HPI-6S-MH\",\"serialNo\":\"ZW10250\",\"quantity\":1,\"year\":2007,\"origin\":\"JPN\",\"price\":13000},{\"no\":77,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HPi7FRW\",\"serialNo\":\"ZOB1297\",\"quantity\":1,\"year\":2011,\"origin\":\"JPN\",\"price\":13000},{\"no\":78,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"RP501R\",\"serialNo\":\"Z9L8051\",\"quantity\":1,\"year\":2020,\"origin\":\"MYS\",\"price\":15000},{\"no\":79,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP133\",\"serialNo\":\"2318\",\"quantity\":1,\"year\":1993,\"origin\":\"JPN\",\"price\":8000},{\"no\":80,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP133\",\"serialNo\":\"15397\",\"quantity\":1,\"year\":1994,\"origin\":\"JPN\",\"price\":8000},{\"no\":81,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP158\",\"serialNo\":\"2224\",\"quantity\":1,\"year\":1995,\"origin\":\"JPN\",\"price\":8000},{\"no\":82,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP170\",\"serialNo\":\"606368\",\"quantity\":1,\"year\":2003,\"origin\":\"IND\",\"price\":13000},{\"no\":83,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP230\",\"serialNo\":\"JCOX01032\",\"quantity\":1,\"year\":2008,\"origin\":\"IND\",\"price\":14000},{\"no\":84,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP230M\",\"serialNo\":\"JCMM01117\",\"quantity\":1,\"year\":2006,\"origin\":\"IND\",\"price\":14000},{\"no\":85,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP340\",\"serialNo\":\"JCQZ01114\",\"quantity\":1,\"year\":2010,\"origin\":\"IND\",\"price\":15000},{\"no\":86,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP340\",\"serialNo\":\"JCOI01061\",\"quantity\":1,\"year\":2008,\"origin\":\"IND\",\"price\":15000},{\"no\":87,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP340\",\"serialNo\":\"JCPK1040\",\"quantity\":1,\"year\":2009,\"origin\":\"IND\",\"price\":15000},{\"no\":88,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP545B\",\"serialNo\":\"JCWJ01010\",\"quantity\":1,\"year\":2016,\"origin\":\"IND\",\"price\":25000},{\"no\":89,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP575B\",\"serialNo\":\"JCWK001075\",\"quantity\":1,\"year\":2016,\"origin\":\"IND\",\"price\":27000},{\"no\":90,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP675WA\",\"serialNo\":\"JCYH01200\",\"quantity\":1,\"year\":2018,\"origin\":\"IND\",\"price\":35000},{\"no\":91,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP711\",\"serialNo\":\"12775\",\"quantity\":1,\"year\":1994,\"origin\":\"JPN\",\"price\":6000},{\"no\":92,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP820\",\"serialNo\":\"\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":4000},{\"no\":93,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP911\",\"serialNo\":\"2938\",\"quantity\":1,\"year\":1997,\"origin\":\"JPN\",\"price\":8000},{\"no\":94,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP970C\",\"serialNo\":\"602447\",\"quantity\":1,\"year\":2001,\"origin\":\"IND\",\"price\":7000},{\"no\":95,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLPS406\",\"serialNo\":\"JCTK01030\",\"quantity\":1,\"year\":2013,\"origin\":\"IND\",\"price\":20000},{\"no\":96,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CVP92\",\"serialNo\":\"13340\",\"quantity\":1,\"year\":1998,\"origin\":\"JPN\",\"price\":5000},{\"no\":97,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"SCLP5450\",\"serialNo\":\"JCVJ01051\",\"quantity\":1,\"year\":2015,\"origin\":\"IND\",\"price\":24000},{\"no\":98,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"SCLP6350\",\"serialNo\":\"JCXM01103\",\"quantity\":1,\"year\":2017,\"origin\":\"IND\",\"price\":26000},{\"no\":99,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"SCLP7450\",\"serialNo\":\"JCAN01038\",\"quantity\":1,\"year\":2020,\"origin\":\"IND\",\"price\":32000},{\"no\":100,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP-S34WA\",\"serialNo\":\"JCZL01643\",\"quantity\":1,\"year\":2016,\"origin\":\"IND\",\"price\":15000},{\"no\":101,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP131\",\"serialNo\":\"JBMY01162\",\"quantity\":1,\"year\":2006,\"origin\":\"CHN\",\"price\":11000},{\"no\":102,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP151\",\"serialNo\":\"JCNN1160\",\"quantity\":1,\"year\":2007,\"origin\":\"IND\",\"price\":11000},{\"no\":103,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP151C\",\"serialNo\":\"JCLP01954\",\"quantity\":1,\"year\":2005,\"origin\":\"IND\",\"price\":11000},{\"no\":104,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP162\",\"serialNo\":\"JCW01209\",\"quantity\":1,\"year\":2016,\"origin\":\"IND\",\"price\":13000},{\"no\":105,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP162R\",\"serialNo\":\"JCVI01559\",\"quantity\":1,\"year\":2015,\"origin\":\"IND\",\"price\":13000},{\"no\":106,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP165WH\",\"serialNo\":\"JCCM01098\",\"quantity\":1,\"year\":2022,\"origin\":\"IND\",\"price\":19000},{\"no\":107,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP223\",\"serialNo\":\"604788\",\"quantity\":1,\"year\":2003,\"origin\":\"IND\",\"price\":6000},{\"no\":108,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDPS35WH\",\"serialNo\":\"JCCK1022\",\"quantity\":1,\"year\":2022,\"origin\":\"IND\",\"price\":29000},{\"no\":109,\"usedInstrument\":\"PIANO BENCH\",\"condition\":\"Used\",\"maker\":\"\",\"modelNo\":\"\",\"serialNo\":\"\",\"quantity\":60,\"year\":null,\"origin\":\"\",\"price\":0}]',NULL,'2026-11-25 07:51:40.732386','2026-11-25 07:54:08.539935',NULL,'None',161.8680,16000.00,'RCV-20261124-0002',89,'{\"receivingRecordId\":89,\"receivingCode\":\"RCV-20261124-0002\",\"receivedDate\":\"2026-11-24T17:00:00Z\",\"status\":\"Completed\",\"invoiceNo\":\"EP-260925\",\"contractNo\":\"EP-260925\",\"finalTotalAmount\":16000,\"exchangeRate\":161.867983,\"items\":[{\"category\":\"PIANO\",\"usedInstrument\":\"Upright Piano\",\"quantity\":1,\"locationId\":1009,\"locationLabelAtReceiving\":\"Khu v\\u1EF1c \\u0110\\u00E0n c\\u01A1 \\u203A A1 \\u203A 1\",\"price\":8000,\"maker\":\"BALLINDAMM\",\"modelNo\":\"BU50\",\"serialNo\":\"203710\",\"condition\":\"Used\",\"isExtra\":false},{\"category\":\"PIANO\",\"usedInstrument\":\"Upright Piano\",\"quantity\":1,\"locationId\":1010,\"locationLabelAtReceiving\":\"Khu v\\u1EF1c \\u0110\\u00E0n c\\u01A1 \\u203A A1 \\u203A 2\",\"price\":8000,\"maker\":\"ETERNA\",\"modelNo\":\"1\",\"serialNo\":\"76954\",\"condition\":\"Used\",\"isExtra\":false},{\"category\":\"ACCESSORY\",\"usedInstrument\":\"PIANO BENCH\",\"quantity\":60,\"locationId\":1029,\"locationLabelAtReceiving\":\"Khu v\\u1EF1c Ph\\u1EE5 ki\\u1EC7n \\u203A Khu v\\u1EF1c Ph\\u1EE5 ki\\u1EC7n\",\"price\":0,\"maker\":null,\"modelNo\":null,\"serialNo\":null,\"condition\":null,\"isExtra\":false}],\"pendingCompensationItems\":[],\"extraItemsCount\":0,\"receivedInvoiceLineIndexes\":[0,1,108]}',1734000.00,'deduct');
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
) ENGINE=InnoDB AUTO_INCREMENT=19 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `customerreturns`
--

LOCK TABLES `customerreturns` WRITE;
/*!40000 ALTER TABLE `customerreturns` DISABLE KEYS */;
INSERT INTO `customerreturns` VALUES (14,273,'onsite-return-29-273','Nhận đàn không thể sửa tận nơi từ đơn PXK-BG-20261125-5411 vào khu thanh lý.','Inspected',1030,'2026-11-25 06:18:25.763845','2026-11-25 06:18:25.763845',4,4),(15,272,'DSP-29-11-1164','Khách hàng từ chối tiếp nhận hàng/sửa chữa, yêu cầu hoàn hàng trực tiếp','Inspected',1010,'2026-11-25 06:24:35.721335','2026-11-25 06:24:35.689679',3,3),(16,274,'onsite-return-30-274','Nhận đàn không thể sửa tận nơi từ đơn PXK-BG-20261125-6810 vào khu thanh lý.','Inspected',1030,'2026-11-25 06:37:31.644845','2026-11-25 06:37:31.644845',10,10),(17,278,'DSP-31-8-1170','Khách hàng từ chối tiếp nhận hàng/sửa chữa, yêu cầu hoàn hàng trực tiếp','Inspected',1011,'2026-11-25 07:42:48.644142','2026-11-25 07:42:48.643220',3,3),(18,279,'onsite-return-32-279','Nhận đàn không thể sửa tận nơi từ đơn PXK-BG-20261125-3266 vào khu thanh lý.','Inspected',1030,'2026-11-25 07:50:17.291194','2026-11-25 07:50:17.291194',4,4);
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
) ENGINE=InnoDB AUTO_INCREMENT=33 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `dispatchorders`
--

LOCK TABLES `dispatchorders` WRITE;
/*!40000 ALTER TABLE `dispatchorders` DISABLE KEYS */;
INSERT INTO `dispatchorders` VALUES (29,103,'Returned','Unpaid',0.00,13,'2026-11-25 05:56:51.730056','2026-11-25 06:27:06.223911','2026-11-25 05:56:56.757906','2026-11-25 06:23:08.280145','2026-11-25 06:27:06.223743',85),(30,104,'Delivered','Unpaid',0.00,8,'2026-11-25 06:35:37.259054','2026-11-25 06:37:57.331823','2026-11-25 06:35:43.342169','2026-11-25 06:37:57.331823',NULL,NULL),(31,105,'Returned','Unpaid',0.00,10,'2026-11-25 07:38:37.574913','2026-11-25 07:44:47.990843','2026-11-25 07:38:54.319794',NULL,'2026-11-25 07:44:47.990792',87),(32,106,'Delivered','Unpaid',0.00,9,'2026-11-25 07:48:53.122777','2026-12-03 13:18:50.189482','2026-11-25 07:48:59.434680','2026-12-03 13:18:50.189482',NULL,NULL);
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
) ENGINE=InnoDB AUTO_INCREMENT=20 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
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
INSERT INTO `instrumentmodels` VALUES (1,2,1,'U1','Development model',1,'2026-09-27 09:57:28.720128','2026-09-27 09:57:28.720128'),(2,3,1,'K-300','Development model',1,'2026-09-27 09:57:28.720128','2026-09-27 09:57:28.720128'),(3,2,2,'P-225','Development model',1,'2026-09-27 09:57:28.720128','2026-09-27 09:57:28.720128'),(4,3,2,'ES120','Development model',1,'2026-09-27 09:57:28.720128','2026-09-27 09:57:28.720128'),(5,3,3,'Model Test 1','Được tạo tự động từ Purchase Proposal',1,'2026-10-08 15:26:32.632914','2026-10-08 15:26:32.632943'),(6,4,4,'Model 1','Được tạo tự động từ Purchase Proposal',1,'2026-10-13 08:18:50.672537','2026-10-13 08:18:50.672566'),(7,5,1,'132SW 90892 1',NULL,1,'2026-10-24 01:21:23.497480','2026-10-24 01:21:23.497520'),(8,3,1,'BL31 K934246 1',NULL,1,'2026-10-24 01:21:23.595132','2026-10-24 01:21:23.595132'),(9,3,1,'US63H 1877719 1',NULL,1,'2026-10-24 01:21:23.625242','2026-10-24 01:21:23.625242'),(10,2,1,'U1H 2320645 1',NULL,1,'2026-10-24 01:21:23.649381','2026-10-24 01:21:23.649381'),(11,2,1,'U3H 2326486 1',NULL,1,'2026-10-24 01:21:23.674377','2026-10-24 01:21:23.674377'),(12,2,1,'UX3 3747124 1',NULL,1,'2026-10-24 01:21:23.701214','2026-10-24 01:21:23.701214'),(13,6,1,'GRAND YAMAHA DGP7 1167 1',NULL,1,'2026-10-24 01:21:23.736388','2026-10-24 01:21:23.736388'),(14,6,1,'UPRIGHT ROLAND LX706GPSR Z9N3356 1',NULL,1,'2026-10-24 01:21:23.763192','2026-10-24 01:21:23.763192'),(15,7,1,'PART YAMAHA PDS-U1 PEDAL SPRING SET 1',NULL,1,'2026-10-24 01:21:23.800764','2026-10-24 01:21:23.800764'),(16,8,1,'BU50',NULL,1,'2026-10-29 08:24:54.822910','2026-10-29 08:24:54.822939'),(18,10,1,'K35H',NULL,1,'2026-10-29 08:24:54.955355','2026-10-29 08:24:54.955355'),(19,3,1,'BL31',NULL,1,'2026-10-29 08:24:54.979348','2026-10-29 08:24:54.979348'),(20,3,1,'BL51',NULL,1,'2026-10-29 08:24:54.999729','2026-10-29 08:24:54.999729'),(21,3,1,'DS60B',NULL,1,'2026-10-29 08:24:55.036526','2026-10-29 08:24:55.036526'),(22,3,1,'DS65',NULL,1,'2026-10-29 08:24:55.057783','2026-10-29 08:24:55.057783'),(23,3,1,'NS15',NULL,1,'2026-10-29 08:24:55.080110','2026-10-29 08:24:55.080110'),(24,11,1,'R-2',NULL,1,'2026-10-29 08:24:55.110971','2026-10-29 08:24:55.110971'),(25,2,1,'U1E',NULL,1,'2026-10-29 08:24:55.143385','2026-10-29 08:24:55.143385'),(26,2,1,'U1H',NULL,1,'2026-10-29 08:24:55.196107','2026-10-29 08:24:55.196107'),(27,2,1,'U3E',NULL,1,'2026-10-29 08:24:55.243887','2026-10-29 08:24:55.243887'),(28,2,1,'U3H',NULL,1,'2026-10-29 08:24:55.282534','2026-10-29 08:24:55.282534'),(29,2,1,'UX',NULL,1,'2026-10-29 08:24:55.316390','2026-10-29 08:24:55.316390'),(30,2,1,'W102B',NULL,1,'2026-10-29 08:24:55.363421','2026-10-29 08:24:55.363421'),(31,2,1,'DUP7',NULL,1,'2026-10-29 08:24:55.384695','2026-10-29 08:24:55.384695'),(32,2,2,'EL500',NULL,1,'2026-10-29 08:24:55.406785','2026-10-29 08:24:55.406785'),(33,2,2,'EL900',NULL,1,'2026-10-29 08:24:55.428452','2026-10-29 08:24:55.428452'),(34,2,2,'ELB01',NULL,1,'2026-10-29 08:24:55.450206','2026-10-29 08:24:55.450206'),(35,2,2,'ELS01',NULL,1,'2026-10-29 08:24:55.496062','2026-10-29 08:24:55.496062'),(36,2,2,'ELS01C',NULL,1,'2026-10-29 08:24:55.517188','2026-10-29 08:24:55.517188'),(37,2,2,'ELS01U',NULL,1,'2026-10-29 08:24:55.550040','2026-10-29 08:24:55.550041'),(38,12,2,'AP200',NULL,1,'2026-10-29 08:24:55.577279','2026-10-29 08:24:55.577279'),(39,12,2,'AP26',NULL,1,'2026-10-29 08:24:55.598978','2026-10-29 08:24:55.598979'),(40,12,2,'AP420BN',NULL,1,'2026-10-29 08:24:55.617996','2026-10-29 08:24:55.617996'),(41,12,2,'AP450BN',NULL,1,'2026-10-29 08:24:55.638078','2026-10-29 08:24:55.638078'),(42,12,2,'AP470BN',NULL,1,'2026-10-29 08:24:55.657609','2026-10-29 08:24:55.657609'),(43,12,2,'AP700BK',NULL,1,'2026-10-29 08:24:55.676644','2026-10-29 08:24:55.676644'),(44,12,2,'LK516',NULL,1,'2026-10-29 08:24:55.696039','2026-10-29 08:24:55.696039'),(45,12,2,'PX700',NULL,1,'2026-10-29 08:24:55.716192','2026-10-29 08:24:55.716192'),(46,12,2,'PX720',NULL,1,'2026-10-29 08:24:55.758459','2026-10-29 08:24:55.758459'),(47,12,2,'PX730BK',NULL,1,'2026-10-29 08:24:55.778139','2026-10-29 08:24:55.778139'),(48,12,2,'PX770BK',NULL,1,'2026-10-29 08:24:55.812048','2026-10-29 08:24:55.812048'),(49,12,2,'PX800',NULL,1,'2026-10-29 08:24:55.831884','2026-10-29 08:24:55.831884'),(50,3,2,'CA48A',NULL,1,'2026-10-29 08:24:55.852428','2026-10-29 08:24:55.852428'),(51,3,2,'CA4900GPW',NULL,1,'2026-10-29 08:24:55.873587','2026-10-29 08:24:55.873587'),(52,3,2,'CA49A',NULL,1,'2026-10-29 08:24:55.892758','2026-10-29 08:24:55.892758'),(53,3,2,'CA58A',NULL,1,'2026-10-29 08:24:55.921791','2026-10-29 08:24:55.921791'),(54,3,2,'CA65R',NULL,1,'2026-10-29 08:24:55.940576','2026-10-29 08:24:55.940576'),(55,3,2,'CL25C',NULL,1,'2026-10-29 08:24:55.960223','2026-10-29 08:24:55.960224'),(56,3,2,'CN201R',NULL,1,'2026-10-29 08:24:55.979809','2026-10-29 08:24:55.979809'),(57,3,2,'CN22R',NULL,1,'2026-10-29 08:24:55.998802','2026-10-29 08:24:55.998802'),(58,3,2,'CN23R',NULL,1,'2026-10-29 08:24:56.029241','2026-10-29 08:24:56.029241'),(59,3,2,'CN33B',NULL,1,'2026-10-29 08:24:56.049083','2026-10-29 08:24:56.049083'),(60,3,2,'CN370GPMB',NULL,1,'2026-10-29 08:24:56.069353','2026-10-29 08:24:56.069353'),(61,3,2,'KDP120R',NULL,1,'2026-10-29 08:24:56.089532','2026-10-29 08:24:56.089532'),(62,3,2,'PN290C',NULL,1,'2026-10-29 08:24:56.126754','2026-10-29 08:24:56.126754'),(63,13,2,'LP380',NULL,1,'2026-10-29 08:24:56.152415','2026-10-29 08:24:56.152415'),(64,14,2,'HP 307',NULL,1,'2026-10-29 08:24:56.196146','2026-10-29 08:24:56.196147'),(65,14,2,'HP103DCL',NULL,1,'2026-10-29 08:24:56.217094','2026-10-29 08:24:56.217094'),(66,14,2,'HP1800V',NULL,1,'2026-10-29 08:24:56.236262','2026-10-29 08:24:56.236262'),(67,14,2,'HP203-LC',NULL,1,'2026-10-29 08:24:56.256592','2026-10-29 08:24:56.256592'),(68,14,2,'HP207',NULL,1,'2026-10-29 08:24:56.277603','2026-10-29 08:24:56.277603'),(69,14,2,'HP3800',NULL,1,'2026-10-29 08:24:56.297701','2026-10-29 08:24:56.297701'),(70,14,2,'HP504',NULL,1,'2026-10-29 08:24:56.321713','2026-10-29 08:24:56.321714'),(71,14,2,'HP506GP',NULL,1,'2026-10-29 08:24:56.341550','2026-10-29 08:24:56.341550'),(72,14,2,'HP555G',NULL,1,'2026-10-29 08:24:56.363068','2026-10-29 08:24:56.363068'),(73,14,2,'HPI-6S-MH',NULL,1,'2026-10-29 08:24:56.383413','2026-10-29 08:24:56.383413'),(74,14,2,'HPi7FRW',NULL,1,'2026-10-29 08:24:56.403415','2026-10-29 08:24:56.403415'),(75,14,2,'RP501R',NULL,1,'2026-10-29 08:24:56.425041','2026-10-29 08:24:56.425041'),(76,2,2,'CLP133',NULL,1,'2026-10-29 08:24:56.445939','2026-10-29 08:24:56.445939'),(77,2,2,'CLP158',NULL,1,'2026-10-29 08:24:56.475147','2026-10-29 08:24:56.475147'),(78,2,2,'CLP170',NULL,1,'2026-10-29 08:24:56.494111','2026-10-29 08:24:56.494111'),(79,2,2,'CLP230',NULL,1,'2026-10-29 08:24:56.513297','2026-10-29 08:24:56.513297'),(80,2,2,'CLP230M',NULL,1,'2026-10-29 08:24:56.531986','2026-10-29 08:24:56.531986'),(81,2,2,'CLP340',NULL,1,'2026-10-29 08:24:56.551499','2026-10-29 08:24:56.551500'),(82,2,2,'CLP545B',NULL,1,'2026-10-29 08:24:56.590715','2026-10-29 08:24:56.590715'),(83,2,2,'CLP575B',NULL,1,'2026-10-29 08:24:56.610705','2026-10-29 08:24:56.610705'),(84,2,2,'CLP675WA',NULL,1,'2026-10-29 08:24:56.630415','2026-10-29 08:24:56.630415'),(85,2,2,'CLP711',NULL,1,'2026-10-29 08:24:56.650416','2026-10-29 08:24:56.650416'),(86,2,2,'CLP820',NULL,1,'2026-10-29 08:24:56.670367','2026-10-29 08:24:56.670367'),(87,2,2,'CLP911',NULL,1,'2026-10-29 08:24:56.688891','2026-10-29 08:24:56.688891'),(88,2,2,'CLP970C',NULL,1,'2026-10-29 08:24:56.707713','2026-10-29 08:24:56.707713'),(89,2,2,'CLPS406',NULL,1,'2026-10-29 08:24:56.726836','2026-10-29 08:24:56.726836'),(90,2,2,'CVP92',NULL,1,'2026-10-29 08:24:56.745478','2026-10-29 08:24:56.745478'),(91,2,2,'SCLP5450',NULL,1,'2026-10-29 08:24:56.763986','2026-10-29 08:24:56.763986'),(92,2,2,'SCLP6350',NULL,1,'2026-10-29 08:24:56.782832','2026-10-29 08:24:56.782832'),(93,2,2,'SCLP7450',NULL,1,'2026-10-29 08:24:56.803022','2026-10-29 08:24:56.803022'),(94,2,2,'YDP-S34WA',NULL,1,'2026-10-29 08:24:56.825410','2026-10-29 08:24:56.825410'),(95,2,2,'YDP131',NULL,1,'2026-10-29 08:24:56.843937','2026-10-29 08:24:56.843937'),(96,2,2,'YDP151',NULL,1,'2026-10-29 08:24:56.862459','2026-10-29 08:24:56.862459'),(97,2,2,'YDP151C',NULL,1,'2026-10-29 08:24:56.881557','2026-10-29 08:24:56.881557'),(98,2,2,'YDP162',NULL,1,'2026-10-29 08:24:56.901279','2026-10-29 08:24:56.901279'),(99,2,2,'YDP162R',NULL,1,'2026-10-29 08:24:56.920674','2026-10-29 08:24:56.920674'),(100,2,2,'YDP165WH',NULL,1,'2026-10-29 08:24:56.939583','2026-10-29 08:24:56.939583'),(101,2,2,'YDP223',NULL,1,'2026-10-29 08:24:56.957961','2026-10-29 08:24:56.957961'),(102,2,2,'YDPS35WH',NULL,1,'2026-10-29 08:24:56.976746','2026-10-29 08:24:56.976746'),(103,3,5,'CA93',NULL,1,'2026-11-20 06:13:20.401934','2026-11-20 06:13:20.401973'),(104,3,5,'CA9500GP',NULL,1,'2026-11-20 06:13:20.425966','2026-11-20 06:13:20.425966'),(105,2,6,'EL700',NULL,1,'2026-11-20 06:13:20.463621','2026-11-20 06:13:20.463621'),(106,2,6,'ELB02',NULL,1,'2026-11-20 06:13:20.479836','2026-11-20 06:13:20.479836'),(107,12,2,'AP12S',NULL,1,'2026-11-20 06:13:20.495220','2026-11-20 06:13:20.495220'),(108,12,2,'AP400',NULL,1,'2026-11-20 06:13:20.514210','2026-11-20 06:13:20.514210'),(109,12,2,'AP45',NULL,1,'2026-11-20 06:13:20.537874','2026-11-20 06:13:20.537874'),(110,12,2,'PX100',NULL,1,'2026-11-20 06:13:20.557331','2026-11-20 06:13:20.557331'),(111,12,2,'PX730CY',NULL,1,'2026-11-20 06:13:20.573229','2026-11-20 06:13:20.573229'),(112,12,2,'PX760',NULL,1,'2026-11-20 06:13:20.590169','2026-11-20 06:13:20.590169'),(113,3,2,'CN23',NULL,1,'2026-11-20 06:13:20.606193','2026-11-20 06:13:20.606193'),(114,3,2,'CN24C',NULL,1,'2026-11-20 06:13:20.618956','2026-11-20 06:13:20.618957'),(115,3,2,'CN25',NULL,1,'2026-11-20 06:13:20.634524','2026-11-20 06:13:20.634524'),(116,3,2,'CN25C',NULL,1,'2026-11-20 06:13:20.651739','2026-11-20 06:13:20.651739'),(117,3,2,'CN27',NULL,1,'2026-11-20 06:13:20.663553','2026-11-20 06:13:20.663554'),(118,3,2,'CN370GP',NULL,1,'2026-11-20 06:13:20.675857','2026-11-20 06:13:20.675857'),(119,3,2,'KDP70B',NULL,1,'2026-11-20 06:13:20.687502','2026-11-20 06:13:20.687502'),(120,3,2,'PN2',NULL,1,'2026-11-20 07:48:27.880848','2026-11-20 07:48:27.880878'),(121,13,2,'B1',NULL,1,'2026-11-20 07:48:27.904909','2026-11-20 07:48:27.904910'),(122,13,2,'C1Air',NULL,1,'2026-11-20 07:48:27.921184','2026-11-20 07:48:27.921184'),(123,13,2,'C520',NULL,1,'2026-11-20 07:48:27.935829','2026-11-20 07:48:27.935829'),(124,9,1,'1',NULL,1,'2026-11-21 09:49:39.175301','2026-11-21 09:49:39.175331'),(125,15,1,'800',NULL,1,'2026-11-21 14:52:45.889658','2026-11-21 14:52:45.889658'),(126,3,1,'AT22',NULL,1,'2026-11-21 14:52:45.966049','2026-11-21 14:52:45.966049'),(127,3,1,'K18',NULL,1,'2026-11-21 14:52:45.997498','2026-11-21 14:52:45.997499'),(128,3,1,'K25',NULL,1,'2026-11-21 14:52:46.033183','2026-11-21 14:52:46.033183'),(129,3,1,'KL11WI',NULL,1,'2026-11-21 14:52:46.091660','2026-11-21 14:52:46.091660'),(130,3,1,'KU3',NULL,1,'2026-11-21 14:52:46.155179','2026-11-21 14:52:46.155179'),(131,3,1,'KUX58R',NULL,1,'2026-11-21 14:52:46.208610','2026-11-21 14:52:46.208610'),(132,2,1,'U3','Yamaha U3 Upright Piano',1,'2026-11-25 05:38:14.694880','2026-11-25 05:38:14.694880'),(133,3,1,'K-500','Kawai K-500 Upright Piano',1,'2026-11-25 05:38:14.694880','2026-11-25 05:38:14.694880'),(134,16,1,'K-132','Steinway & Sons K-132 Upright Piano',1,'2026-11-25 05:38:14.694880','2026-11-25 05:38:14.694880');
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
) ENGINE=InnoDB AUTO_INCREMENT=1183 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `instruments`
--

LOCK TABLES `instruments` WRITE;
/*!40000 ALTER TABLE `instruments` DISABLE KEYS */;
INSERT INTO `instruments` VALUES (1164,'INS-20261125-0001',5,103,'E053570','Repaired',2428020.00,2428020.00,'Dispatching',NULL,'Tên đàn: DIGITAL UPRIGHT PIANO; Sản phẩm giao ngoài PO; Container: CTN-EP-261003','2026-11-25 05:52:51.004931','2026-11-25 07:38:37.604829','IND',NULL,NULL,0,0,'2026-11-25 06:24:35.689679',0.00),(1165,'INS-20261125-0002',5,104,'E088208','Unrepairable',3722964.00,3722964.00,'PendingDisposal',1030,'Tên đàn: DIGITAL UPRIGHT PIANO; Sản phẩm giao ngoài PO; Container: CTN-EP-261003','2026-11-25 05:52:51.058312','2026-11-25 06:18:25.763845','IND',NULL,NULL,0,0,'2026-11-25 06:18:25.763845',0.00),(1166,'INS-20261125-0003',1,31,'44706','Unrepairable',2104284.00,2104284.00,'PendingDisposal',1030,'Tên đàn: DIGITAL UPRIGHT PIANO; Sản phẩm giao ngoài PO; Container: CTN-EP-261003','2026-11-25 05:52:51.063903','2026-11-25 06:37:31.644845','JPN',NULL,NULL,0,0,'2026-11-25 06:37:31.644845',0.00),(1167,'INS-20261125-0004',2,32,'27300','Repaired',809340.00,809340.00,'Sold',NULL,'Tên đàn: ELECTRIC ORGAN; Sản phẩm giao ngoài PO; Container: CTN-EP-261003','2026-11-25 05:52:51.068879','2026-11-25 06:37:57.331823','JPN',NULL,NULL,0,0,'2026-11-24 17:00:00.000000',0.00),(1168,'INS-20261125-0005',2,32,'10100','Repaired',809340.00,809340.00,'Sold',NULL,'Tên đàn: ELECTRIC ORGAN; Sản phẩm giao ngoài PO; Container: CTN-EP-261003','2026-11-25 05:52:51.074595','2026-11-25 06:37:57.331823','JPN',NULL,NULL,0,0,'2026-11-24 17:00:00.000000',0.00),(1169,'INS-20261125-0006',6,105,'6770','Unrepairable',971208.00,971208.00,'PendingDisposal',1030,'Tên đàn: ELECTRIC ORGAN; Sản phẩm giao ngoài PO; Container: CTN-EP-261003','2026-11-25 05:52:51.079619','2026-11-25 07:50:17.291194','JPN',NULL,NULL,0,0,'2026-11-25 07:50:17.291194',0.00),(1170,'INS-20261125-0007',2,33,'16093','Repaired',1618680.00,1658680.00,'Available',1011,'Tên đàn: ELECTRIC ORGAN; Sản phẩm giao ngoài PO; Container: CTN-EP-261003','2026-11-25 05:52:51.084288','2026-11-25 07:44:47.988776','JPN',NULL,NULL,0,0,'2026-11-25 07:42:48.643220',0.00),(1171,'INS-20261125-0008',6,106,'JCZL01083','Repaired',3237360.00,3237360.00,'Reserved',1023,'Tên đàn: ELECTRIC ORGAN; Sản phẩm giao ngoài PO; Container: CTN-EP-261003','2026-11-25 05:52:51.092278','2026-11-30 08:03:16.401691','IND',NULL,NULL,0,0,'2026-11-24 17:00:00.000000',0.00),(1172,'INS-20261125-0009',2,35,'JAKP01956','Repaired',2589888.00,2589888.00,'Reserved',1024,'Tên đàn: ELECTRIC ORGAN; Sản phẩm giao ngoài PO; Container: CTN-EP-261003','2026-11-25 05:52:51.098627','2026-11-30 08:03:16.414415','JPN',NULL,NULL,0,0,'2026-11-24 17:00:00.000000',0.00),(1173,'INS-20261125-0010',2,36,'JAKP01511','Used',4532304.00,4532304.00,'Out-for-repair',1025,'Tên đàn: ELECTRIC ORGAN; Sản phẩm giao ngoài PO; Container: CTN-EP-261003','2026-11-25 05:52:51.108717','2026-11-25 05:52:51.108717','JPN',NULL,NULL,0,0,'2026-11-24 17:00:00.000000',0.00),(1174,'INS-20261125-0011',2,107,'I002435','Used',809340.00,809340.00,'Out-for-repair',1015,'Tên đàn: DIGITAL PIANO; Sản phẩm giao ngoài PO; Container: CTN-EP-261003','2026-11-25 05:52:51.115336','2026-11-25 05:52:51.115336','JPN',NULL,NULL,0,0,'2026-11-24 17:00:00.000000',0.00),(1175,'INS-20261125-0012',2,108,'8100783','Used',971208.00,971208.00,'Out-for-repair',1012,'Tên đàn: DIGITAL PIANO; Sản phẩm giao ngoài PO; Container: CTN-EP-261003','2026-11-25 05:52:51.122042','2026-11-25 05:52:51.122043','CHN',NULL,NULL,0,0,'2026-11-24 17:00:00.000000',0.00),(1176,'INS-20261125-0013',2,109,'6100789','Used',971208.00,971208.00,'Out-for-repair',1013,'Tên đàn: DIGITAL PIANO; Sản phẩm giao ngoài PO; Container: CTN-EP-261003','2026-11-25 05:52:51.129071','2026-11-25 05:52:51.129071','CHN',NULL,NULL,0,0,'2026-11-24 17:00:00.000000',0.00),(1177,'INS-20261125-0014',2,110,'6119823','Used',809340.00,809340.00,'Out-for-repair',1014,'Tên đàn: DIGITAL PIANO; Sản phẩm giao ngoài PO; Container: CTN-EP-261003','2026-11-25 05:52:51.134893','2026-11-25 05:52:51.134893','CHN',NULL,NULL,0,0,'2026-11-24 17:00:00.000000',0.00),(1178,'INS-20261125-0015',2,111,'902BDC10K057670','Used',971208.00,971208.00,'Out-for-repair',1016,'Tên đàn: DIGITAL PIANO; Sản phẩm giao ngoài PO; Container: CTN-EP-261003','2026-11-25 05:52:51.144998','2026-11-25 05:52:51.144998','CHN',NULL,NULL,0,0,'2026-11-24 17:00:00.000000',0.00),(1179,'INS-20261125-0016',2,112,'922EDC171157217','Used',1294944.00,1294944.00,'Out-for-repair',1017,'Tên đàn: DIGITAL PIANO; Sản phẩm giao ngoài PO; Container: CTN-EP-261003','2026-11-25 05:52:51.160128','2026-11-25 05:52:51.160130','CHN',NULL,NULL,0,0,'2026-11-24 17:00:00.000000',0.00),(1180,'INS-20261125-0017',2,48,'940ADC115111870ACC','Used',1456812.00,1456812.00,'Out-for-repair',1018,'Tên đàn: DIGITAL PIANO; Sản phẩm giao ngoài PO; Container: CTN-EP-261003','2026-11-25 05:52:51.167518','2026-11-25 05:52:51.167518','CHN',NULL,NULL,0,0,'2026-11-24 17:00:00.000000',0.00),(1181,'INS-20261125-0018',1,16,'203710','Used',1294944.00,1294944.00,'Out-for-repair',1009,'Tên đàn: UPRIGHT PIANO; Sản phẩm giao ngoài PO; Container: CTN-EP-260925','2026-11-25 07:54:08.460310','2026-11-25 07:54:08.460411','JPN',NULL,NULL,0,0,'2026-11-24 17:00:00.000000',0.00),(1182,'INS-20261125-0019',1,124,'76954','Used',1294944.00,1294944.00,'Out-for-repair',1010,'Tên đàn: UPRIGHT PIANO; Sản phẩm giao ngoài PO; Container: CTN-EP-260925','2026-11-25 07:54:08.477235','2026-11-25 07:54:08.477235','JPN',NULL,NULL,0,0,'2026-11-24 17:00:00.000000',0.00);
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
) ENGINE=InnoDB AUTO_INCREMENT=17 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `instrumentsellingpricegroups`
--

LOCK TABLES `instrumentsellingpricegroups` WRITE;
/*!40000 ALTER TABLE `instrumentsellingpricegroups` DISABLE KEYS */;
INSERT INTO `instrumentsellingpricegroups` VALUES (1,107,'Used',5000000.00,1,'2026-11-25 05:53:04.828753',3),(2,108,'Used',5000000.00,1,'2026-11-25 05:53:08.206453',3),(3,109,'Used',5000000.00,1,'2026-11-25 05:53:09.065017',3),(4,106,'Used',5000000.00,1,'2026-11-25 05:53:10.353822',3),(5,35,'Used',5000000.00,1,'2026-11-25 05:53:12.294659',3),(6,36,'Used',5000000.00,1,'2026-11-25 05:53:13.180652',3),(7,110,'Used',5000000.00,1,'2026-11-25 05:53:14.436358',3),(8,111,'Used',5000000.00,1,'2026-11-25 05:53:16.186088',3),(9,112,'Used',5000000.00,1,'2026-11-25 05:53:17.362447',3),(10,48,'Used',5000000.00,1,'2026-11-25 05:53:18.662317',3),(11,103,'Used',5000000.00,1,'2026-11-25 05:53:21.338016',3),(12,104,'Used',5000000.00,1,'2026-11-25 05:53:22.624274',3),(13,31,'Used',5000000.00,1,'2026-11-25 05:53:24.095033',3),(14,32,'Used',5000000.00,1,'2026-11-25 05:53:25.698169',3),(15,105,'Used',5000000.00,1,'2026-11-25 05:53:27.509897',3),(16,33,'Used',5000000.00,1,'2026-11-25 05:53:28.736151',3);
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
INSERT INTO `instrumenttypes` VALUES (1,'Upright Piano','Development instrument type',1,'2026-09-27 09:57:28.720128','2026-09-27 09:57:28.720128'),(2,'Digital Piano','Development instrument type',1,'2026-09-27 09:57:28.720128','2026-09-27 09:57:28.720128'),(3,'Đàn đứng','Được tạo tự động từ Purchase Proposal',1,'2026-10-08 15:26:32.614297','2026-10-15 04:47:44.421552'),(4,'Đàn ngồi','Được tạo tự động từ Purchase Proposal',1,'2026-10-13 08:18:50.655515','2026-10-13 08:18:50.655551'),(5,'DIGITAL UPRIGHT PIANO',NULL,1,'2026-11-20 06:13:20.335784','2026-11-20 06:13:20.335815'),(6,'ELECTRIC ORGAN',NULL,1,'2026-11-20 06:13:20.442611','2026-11-20 06:13:20.442611');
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
) ENGINE=InnoDB AUTO_INCREMENT=557 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `inventorytransactions`
--

LOCK TABLES `inventorytransactions` WRITE;
/*!40000 ALTER TABLE `inventorytransactions` DISABLE KEYS */;
INSERT INTO `inventorytransactions` VALUES (491,1164,'Receipt',NULL,1009,'ReceivingRecord',83,3,'2026-11-25 05:52:50.993741','Receipt from receiving record RCV-20261124-0001'),(492,1165,'Receipt',NULL,1010,'ReceivingRecord',83,3,'2026-11-25 05:52:50.993741','Receipt from receiving record RCV-20261124-0001'),(493,1166,'Receipt',NULL,1011,'ReceivingRecord',83,3,'2026-11-25 05:52:50.993741','Receipt from receiving record RCV-20261124-0001'),(494,1167,'Receipt',NULL,1019,'ReceivingRecord',83,3,'2026-11-25 05:52:50.993741','Receipt from receiving record RCV-20261124-0001'),(495,1168,'Receipt',NULL,1020,'ReceivingRecord',83,3,'2026-11-25 05:52:50.993741','Receipt from receiving record RCV-20261124-0001'),(496,1169,'Receipt',NULL,1021,'ReceivingRecord',83,3,'2026-11-25 05:52:50.993741','Receipt from receiving record RCV-20261124-0001'),(497,1170,'Receipt',NULL,1022,'ReceivingRecord',83,3,'2026-11-25 05:52:50.993741','Receipt from receiving record RCV-20261124-0001'),(498,1171,'Receipt',NULL,1023,'ReceivingRecord',83,3,'2026-11-25 05:52:50.993741','Receipt from receiving record RCV-20261124-0001'),(499,1172,'Receipt',NULL,1024,'ReceivingRecord',83,3,'2026-11-25 05:52:50.993741','Receipt from receiving record RCV-20261124-0001'),(500,1173,'Receipt',NULL,1025,'ReceivingRecord',83,3,'2026-11-25 05:52:50.993741','Receipt from receiving record RCV-20261124-0001'),(501,1174,'Receipt',NULL,1015,'ReceivingRecord',83,3,'2026-11-25 05:52:50.993741','Receipt from receiving record RCV-20261124-0001'),(502,1175,'Receipt',NULL,1012,'ReceivingRecord',83,3,'2026-11-25 05:52:50.993741','Receipt from receiving record RCV-20261124-0001'),(503,1176,'Receipt',NULL,1013,'ReceivingRecord',83,3,'2026-11-25 05:52:50.993741','Receipt from receiving record RCV-20261124-0001'),(504,1177,'Receipt',NULL,1014,'ReceivingRecord',83,3,'2026-11-25 05:52:50.993741','Receipt from receiving record RCV-20261124-0001'),(505,1178,'Receipt',NULL,1016,'ReceivingRecord',83,3,'2026-11-25 05:52:50.993741','Receipt from receiving record RCV-20261124-0001'),(506,1179,'Receipt',NULL,1017,'ReceivingRecord',83,3,'2026-11-25 05:52:50.993741','Receipt from receiving record RCV-20261124-0001'),(507,1180,'Receipt',NULL,1018,'ReceivingRecord',83,3,'2026-11-25 05:52:50.993741','Receipt from receiving record RCV-20261124-0001'),(508,1165,'RepairWorkspaceIn',1010,1031,'RepairOrder',158,4,'2026-11-25 05:55:38.720497','Chuyển đàn đến Khu vực sửa đàn cơ để kiểm định và sửa chữa.'),(509,1164,'RepairWorkspaceIn',1009,1031,'RepairOrder',157,4,'2026-11-25 05:55:39.929937','Chuyển đàn đến Khu vực sửa đàn cơ để kiểm định và sửa chữa.'),(510,1165,'RepairWorkspaceOut',1031,1010,'RepairOrder',158,3,'2026-11-25 05:56:14.593188','Trả đàn về vị trí lưu kho ban đầu.'),(511,1164,'RepairWorkspaceOut',1031,1009,'RepairOrder',157,3,'2026-11-25 05:56:25.012890','Trả đàn về vị trí lưu kho ban đầu.'),(512,1164,'PickingCompleted',1009,NULL,'OutboundOrder',103,6,'2026-11-25 05:56:37.133184','Warehouse Staff đã nhặt hàng và báo Đạt cho phiếu PXK-BG-20261125-5411; sản phẩm chuyển sang Chờ xuất.'),(513,1165,'PickingCompleted',1010,NULL,'OutboundOrder',103,6,'2026-11-25 05:56:37.133184','Warehouse Staff đã nhặt hàng và báo Đạt cho phiếu PXK-BG-20261125-5411; sản phẩm chuyển sang Chờ xuất.'),(514,1164,'Outbound',1009,NULL,'PXK-BG-20261125-5411',103,11,'2026-11-25 05:56:51.730056','[Bàn giao #BG-20261125-5411 từ Sale: Nguyễn Văn Bán Hàng (Sale)]\nKhách hàng: B - SĐT: 0897989898\nĐịa chỉ nhận: Bến Thương Khẩu, Xóm Chiếu, Thành phố Hồ Chí Minh, Việt Nam\n[DELIVERY_INFO:{\"carrierName\":\"Nh\\u00E2n vi\\u00EAn giao nh\\u1EADn\",\"recipientName\":\"B\",\"recipientPhone\":\"0897989898\",\"recipientAddress\":\"B\\u1EBFn Th\\u01B0\\u01A1ng Kh\\u1EA9u, X\\u00F3m Chi\\u1EBFu, Th\\u00E0nh ph\\u1ED1 H\\u1ED3 Ch\\u00ED Minh, Vi\\u1EC7t Nam\",\"taxOrCccd\":\"\",\"companyName\":\"\",\"recipientEmail\":\"\",\"deliveryNotes\":\"\",\"latitude\":10.762235,\"longitude\":106.713444,\"geocodedAddress\":\"B\\u1EBFn Th\\u01B0\\u01A1ng Kh\\u1EA9u, X\\u00F3m Chi\\u1EBFu, Th\\u00E0nh ph\\u1ED1 H\\u1ED3 Ch\\u00ED Minh, Vi\\u1EC7t Nam\",\"addressDetails\":null}:DELIVERY_INFO]\n\n\n[EXPECTED_DELIVERY_DATE:null:EXPECTED_DELIVERY_DATE]\n[ACCESSORY_ITEMS:[{\"accessoryId\":21,\"quantity\":2,\"salePrice\":10000,\"notes\":\"[OUTBOUND_PICKING:status=pass;available=2]\"}]:ACCESSORY_ITEMS]'),(515,1165,'Outbound',1010,NULL,'PXK-BG-20261125-5411',103,11,'2026-11-25 05:56:51.730056','[Bàn giao #BG-20261125-5411 từ Sale: Nguyễn Văn Bán Hàng (Sale)]\nKhách hàng: B - SĐT: 0897989898\nĐịa chỉ nhận: Bến Thương Khẩu, Xóm Chiếu, Thành phố Hồ Chí Minh, Việt Nam\n[DELIVERY_INFO:{\"carrierName\":\"Nh\\u00E2n vi\\u00EAn giao nh\\u1EADn\",\"recipientName\":\"B\",\"recipientPhone\":\"0897989898\",\"recipientAddress\":\"B\\u1EBFn Th\\u01B0\\u01A1ng Kh\\u1EA9u, X\\u00F3m Chi\\u1EBFu, Th\\u00E0nh ph\\u1ED1 H\\u1ED3 Ch\\u00ED Minh, Vi\\u1EC7t Nam\",\"taxOrCccd\":\"\",\"companyName\":\"\",\"recipientEmail\":\"\",\"deliveryNotes\":\"\",\"latitude\":10.762235,\"longitude\":106.713444,\"geocodedAddress\":\"B\\u1EBFn Th\\u01B0\\u01A1ng Kh\\u1EA9u, X\\u00F3m Chi\\u1EBFu, Th\\u00E0nh ph\\u1ED1 H\\u1ED3 Ch\\u00ED Minh, Vi\\u1EC7t Nam\",\"addressDetails\":null}:DELIVERY_INFO]\n\n\n[EXPECTED_DELIVERY_DATE:null:EXPECTED_DELIVERY_DATE]\n[ACCESSORY_ITEMS:[{\"accessoryId\":21,\"quantity\":2,\"salePrice\":10000,\"notes\":\"[OUTBOUND_PICKING:status=pass;available=2]\"}]:ACCESSORY_ITEMS]'),(516,1165,'CustomerReturn',NULL,1030,'DispatchOrder',29,4,'2026-11-25 06:18:25.763845','Nhận đàn không thể sửa tận nơi từ đơn PXK-BG-20261125-5411 vào khu thanh lý.'),(517,1164,'CustomerReturn',NULL,1009,'DispatchOrder',29,3,'2026-11-25 06:24:35.689679','Nhận hàng hoàn, chờ KTV sửa và nhân viên kho cất hàng.'),(518,1164,'RepairWorkspaceIn',1009,1031,'RepairOrder',159,4,'2026-11-25 06:24:49.173707','Chuyển đàn đến Khu vực sửa đàn cơ để kiểm định và sửa chữa.'),(519,1164,'RepairWorkspaceOut',1031,1009,'RepairOrder',159,3,'2026-11-25 06:25:21.146815','Trả đàn về vị trí lưu kho ban đầu.'),(520,1164,'ReturnStored',NULL,1010,'DispatchOrder',29,6,'2026-11-25 06:27:06.207503','Staff xác nhận cất hàng hoàn sau sửa chữa.'),(521,1168,'RepairWorkspaceIn',1020,1031,'RepairOrder',162,4,'2026-11-25 06:34:42.421073','Chuyển đàn đến Khu vực sửa đàn cơ để kiểm định và sửa chữa.'),(522,1167,'RepairWorkspaceIn',1019,1031,'RepairOrder',161,4,'2026-11-25 06:34:43.791662','Chuyển đàn đến Khu vực sửa đàn cơ để kiểm định và sửa chữa.'),(523,1166,'RepairWorkspaceIn',1011,1031,'RepairOrder',160,4,'2026-11-25 06:34:45.925498','Chuyển đàn đến Khu vực sửa đàn cơ để kiểm định và sửa chữa.'),(524,1168,'RepairWorkspaceOut',1031,1020,'RepairOrder',162,3,'2026-11-25 06:35:12.700088','Trả đàn về vị trí lưu kho ban đầu.'),(525,1167,'RepairWorkspaceOut',1031,1019,'RepairOrder',161,3,'2026-11-25 06:35:15.833211','Trả đàn về vị trí lưu kho ban đầu.'),(526,1166,'RepairWorkspaceOut',1031,1011,'RepairOrder',160,3,'2026-11-25 06:35:18.680068','Trả đàn về vị trí lưu kho ban đầu.'),(527,1166,'PickingCompleted',1011,NULL,'OutboundOrder',104,6,'2026-11-25 06:35:30.861559','Warehouse Staff đã nhặt hàng và báo Đạt cho phiếu PXK-BG-20261125-6810; sản phẩm chuyển sang Chờ xuất.'),(528,1167,'PickingCompleted',1019,NULL,'OutboundOrder',104,6,'2026-11-25 06:35:30.861559','Warehouse Staff đã nhặt hàng và báo Đạt cho phiếu PXK-BG-20261125-6810; sản phẩm chuyển sang Chờ xuất.'),(529,1168,'PickingCompleted',1020,NULL,'OutboundOrder',104,6,'2026-11-25 06:35:30.861559','Warehouse Staff đã nhặt hàng và báo Đạt cho phiếu PXK-BG-20261125-6810; sản phẩm chuyển sang Chờ xuất.'),(530,1166,'Outbound',1011,NULL,'PXK-BG-20261125-6810',104,11,'2026-11-25 06:35:37.259054','[Bàn giao #BG-20261125-6810 từ Sale: Nguyễn Văn Bán Hàng (Sale)]\nKhách hàng: b - SĐT: 0656546546\nĐịa chỉ nhận: Đình Phước Lương, Phan Văn Đáng, Phước Lương, Xã Đại Phước, Thành phố Đồng Nai, Việt Nam\n[DELIVERY_INFO:{\"carrierName\":\"Nh\\u00E2n vi\\u00EAn giao nh\\u1EADn\",\"recipientName\":\"b\",\"recipientPhone\":\"0656546546\",\"recipientAddress\":\"\\u0110\\u00ECnh Ph\\u01B0\\u1EDBc L\\u01B0\\u01A1ng, Phan V\\u0103n \\u0110\\u00E1ng, Ph\\u01B0\\u1EDBc L\\u01B0\\u01A1ng, X\\u00E3 \\u0110\\u1EA1i Ph\\u01B0\\u1EDBc, Th\\u00E0nh ph\\u1ED1 \\u0110\\u1ED3ng Nai, Vi\\u1EC7t Nam\",\"taxOrCccd\":\"\",\"companyName\":\"\",\"recipientEmail\":\"\",\"deliveryNotes\":\"\",\"latitude\":10.740058,\"longitude\":106.773189,\"geocodedAddress\":\"\\u0110\\u00ECnh Ph\\u01B0\\u1EDBc L\\u01B0\\u01A1ng, Phan V\\u0103n \\u0110\\u00E1ng, Ph\\u01B0\\u1EDBc L\\u01B0\\u01A1ng, X\\u00E3 \\u0110\\u1EA1i Ph\\u01B0\\u1EDBc, Th\\u00E0nh ph\\u1ED1 \\u0110\\u1ED3ng Nai, Vi\\u1EC7t Nam\",\"addressDetails\":null}:DELIVERY_INFO]\n\n\n[EXPECTED_DELIVERY_DATE:null:EXPECTED_DELIVERY_DATE]\n[ACCESSORY_ITEMS:[{\"accessoryId\":21,\"quantity\":3,\"salePrice\":10000,\"notes\":\"[OUTBOUND_PICKING:status=pass;available=3]\"}]:ACCESSORY_ITEMS]'),(531,1167,'Outbound',1019,NULL,'PXK-BG-20261125-6810',104,11,'2026-11-25 06:35:37.259054','[Bàn giao #BG-20261125-6810 từ Sale: Nguyễn Văn Bán Hàng (Sale)]\nKhách hàng: b - SĐT: 0656546546\nĐịa chỉ nhận: Đình Phước Lương, Phan Văn Đáng, Phước Lương, Xã Đại Phước, Thành phố Đồng Nai, Việt Nam\n[DELIVERY_INFO:{\"carrierName\":\"Nh\\u00E2n vi\\u00EAn giao nh\\u1EADn\",\"recipientName\":\"b\",\"recipientPhone\":\"0656546546\",\"recipientAddress\":\"\\u0110\\u00ECnh Ph\\u01B0\\u1EDBc L\\u01B0\\u01A1ng, Phan V\\u0103n \\u0110\\u00E1ng, Ph\\u01B0\\u1EDBc L\\u01B0\\u01A1ng, X\\u00E3 \\u0110\\u1EA1i Ph\\u01B0\\u1EDBc, Th\\u00E0nh ph\\u1ED1 \\u0110\\u1ED3ng Nai, Vi\\u1EC7t Nam\",\"taxOrCccd\":\"\",\"companyName\":\"\",\"recipientEmail\":\"\",\"deliveryNotes\":\"\",\"latitude\":10.740058,\"longitude\":106.773189,\"geocodedAddress\":\"\\u0110\\u00ECnh Ph\\u01B0\\u1EDBc L\\u01B0\\u01A1ng, Phan V\\u0103n \\u0110\\u00E1ng, Ph\\u01B0\\u1EDBc L\\u01B0\\u01A1ng, X\\u00E3 \\u0110\\u1EA1i Ph\\u01B0\\u1EDBc, Th\\u00E0nh ph\\u1ED1 \\u0110\\u1ED3ng Nai, Vi\\u1EC7t Nam\",\"addressDetails\":null}:DELIVERY_INFO]\n\n\n[EXPECTED_DELIVERY_DATE:null:EXPECTED_DELIVERY_DATE]\n[ACCESSORY_ITEMS:[{\"accessoryId\":21,\"quantity\":3,\"salePrice\":10000,\"notes\":\"[OUTBOUND_PICKING:status=pass;available=3]\"}]:ACCESSORY_ITEMS]'),(532,1168,'Outbound',1020,NULL,'PXK-BG-20261125-6810',104,11,'2026-11-25 06:35:37.259054','[Bàn giao #BG-20261125-6810 từ Sale: Nguyễn Văn Bán Hàng (Sale)]\nKhách hàng: b - SĐT: 0656546546\nĐịa chỉ nhận: Đình Phước Lương, Phan Văn Đáng, Phước Lương, Xã Đại Phước, Thành phố Đồng Nai, Việt Nam\n[DELIVERY_INFO:{\"carrierName\":\"Nh\\u00E2n vi\\u00EAn giao nh\\u1EADn\",\"recipientName\":\"b\",\"recipientPhone\":\"0656546546\",\"recipientAddress\":\"\\u0110\\u00ECnh Ph\\u01B0\\u1EDBc L\\u01B0\\u01A1ng, Phan V\\u0103n \\u0110\\u00E1ng, Ph\\u01B0\\u1EDBc L\\u01B0\\u01A1ng, X\\u00E3 \\u0110\\u1EA1i Ph\\u01B0\\u1EDBc, Th\\u00E0nh ph\\u1ED1 \\u0110\\u1ED3ng Nai, Vi\\u1EC7t Nam\",\"taxOrCccd\":\"\",\"companyName\":\"\",\"recipientEmail\":\"\",\"deliveryNotes\":\"\",\"latitude\":10.740058,\"longitude\":106.773189,\"geocodedAddress\":\"\\u0110\\u00ECnh Ph\\u01B0\\u1EDBc L\\u01B0\\u01A1ng, Phan V\\u0103n \\u0110\\u00E1ng, Ph\\u01B0\\u1EDBc L\\u01B0\\u01A1ng, X\\u00E3 \\u0110\\u1EA1i Ph\\u01B0\\u1EDBc, Th\\u00E0nh ph\\u1ED1 \\u0110\\u1ED3ng Nai, Vi\\u1EC7t Nam\",\"addressDetails\":null}:DELIVERY_INFO]\n\n\n[EXPECTED_DELIVERY_DATE:null:EXPECTED_DELIVERY_DATE]\n[ACCESSORY_ITEMS:[{\"accessoryId\":21,\"quantity\":3,\"salePrice\":10000,\"notes\":\"[OUTBOUND_PICKING:status=pass;available=3]\"}]:ACCESSORY_ITEMS]'),(533,1166,'CustomerReturn',NULL,1030,'DispatchOrder',30,10,'2026-11-25 06:37:31.644845','Nhận đàn không thể sửa tận nơi từ đơn PXK-BG-20261125-6810 vào khu thanh lý.'),(534,1170,'RepairWorkspaceIn',1022,1031,'RepairOrder',164,4,'2026-11-25 07:36:30.429357','Chuyển đàn đến Khu vực sửa đàn cơ để kiểm định và sửa chữa.'),(535,1170,'RepairWorkspaceOut',1031,1022,'RepairOrder',164,3,'2026-11-25 07:38:05.479321','Trả đàn về vị trí lưu kho ban đầu.'),(536,1164,'PickingCompleted',1010,NULL,'OutboundOrder',105,6,'2026-11-25 07:38:27.123104','Warehouse Staff đã nhặt hàng và báo Đạt cho phiếu PXK-BG-20261125-8211; sản phẩm chuyển sang Chờ xuất.'),(537,1170,'PickingCompleted',1022,NULL,'OutboundOrder',105,6,'2026-11-25 07:38:27.123104','Warehouse Staff đã nhặt hàng và báo Đạt cho phiếu PXK-BG-20261125-8211; sản phẩm chuyển sang Chờ xuất.'),(538,1164,'Outbound',1010,NULL,'PXK-BG-20261125-8211',105,11,'2026-11-25 07:38:37.574913','[Bàn giao #BG-20261125-8211 từ Sale: Nguyễn Văn Bán Hàng (Sale)]\nKhách hàng: B - SĐT: 0944444444\nĐịa chỉ nhận: Hẻm 118-122 Nguyễn Trãi, Chợ Quán, Thành phố Hồ Chí Minh, Việt Nam\n[DELIVERY_INFO:{\"carrierName\":\"Nh\\u00E2n vi\\u00EAn giao nh\\u1EADn\",\"recipientName\":\"B\",\"recipientPhone\":\"0944444444\",\"recipientAddress\":\"H\\u1EBBm 118-122 Nguy\\u1EC5n Tr\\u00E3i, Ch\\u1EE3 Qu\\u00E1n, Th\\u00E0nh ph\\u1ED1 H\\u1ED3 Ch\\u00ED Minh, Vi\\u1EC7t Nam\",\"taxOrCccd\":\"\",\"companyName\":\"\",\"recipientEmail\":\"\",\"deliveryNotes\":\"\",\"latitude\":10.75785,\"longitude\":106.679108,\"geocodedAddress\":\"H\\u1EBBm 118-122 Nguy\\u1EC5n Tr\\u00E3i, Ch\\u1EE3 Qu\\u00E1n, Th\\u00E0nh ph\\u1ED1 H\\u1ED3 Ch\\u00ED Minh, Vi\\u1EC7t Nam\",\"addressDetails\":null}:DELIVERY_INFO]\n[EXPECTED_DELIVERY_DATE:2026-11-26T00:00:00.0000000Z:EXPECTED_DELIVERY_DATE]\n[ACCESSORY_ITEMS:[{\"accessoryId\":21,\"quantity\":2,\"salePrice\":10000,\"notes\":\"[OUTBOUND_PICKING:status=pass;available=2]\"}]:ACCESSORY_ITEMS]'),(539,1170,'Outbound',1022,NULL,'PXK-BG-20261125-8211',105,11,'2026-11-25 07:38:37.574913','[Bàn giao #BG-20261125-8211 từ Sale: Nguyễn Văn Bán Hàng (Sale)]\nKhách hàng: B - SĐT: 0944444444\nĐịa chỉ nhận: Hẻm 118-122 Nguyễn Trãi, Chợ Quán, Thành phố Hồ Chí Minh, Việt Nam\n[DELIVERY_INFO:{\"carrierName\":\"Nh\\u00E2n vi\\u00EAn giao nh\\u1EADn\",\"recipientName\":\"B\",\"recipientPhone\":\"0944444444\",\"recipientAddress\":\"H\\u1EBBm 118-122 Nguy\\u1EC5n Tr\\u00E3i, Ch\\u1EE3 Qu\\u00E1n, Th\\u00E0nh ph\\u1ED1 H\\u1ED3 Ch\\u00ED Minh, Vi\\u1EC7t Nam\",\"taxOrCccd\":\"\",\"companyName\":\"\",\"recipientEmail\":\"\",\"deliveryNotes\":\"\",\"latitude\":10.75785,\"longitude\":106.679108,\"geocodedAddress\":\"H\\u1EBBm 118-122 Nguy\\u1EC5n Tr\\u00E3i, Ch\\u1EE3 Qu\\u00E1n, Th\\u00E0nh ph\\u1ED1 H\\u1ED3 Ch\\u00ED Minh, Vi\\u1EC7t Nam\",\"addressDetails\":null}:DELIVERY_INFO]\n[EXPECTED_DELIVERY_DATE:2026-11-26T00:00:00.0000000Z:EXPECTED_DELIVERY_DATE]\n[ACCESSORY_ITEMS:[{\"accessoryId\":21,\"quantity\":2,\"salePrice\":10000,\"notes\":\"[OUTBOUND_PICKING:status=pass;available=2]\"}]:ACCESSORY_ITEMS]'),(540,1170,'CustomerReturn',NULL,1010,'DispatchOrder',31,3,'2026-11-25 07:42:48.643220','Nhận hàng hoàn, chờ KTV sửa và nhân viên kho cất hàng.'),(541,1170,'RepairWorkspaceIn',1010,1031,'RepairOrder',165,4,'2026-11-25 07:43:28.598757','Chuyển đàn đến Khu vực sửa đàn cơ để kiểm định và sửa chữa.'),(542,1170,'RepairWorkspaceOut',1031,1010,'RepairOrder',165,3,'2026-11-25 07:43:49.719333','Trả đàn về vị trí lưu kho ban đầu.'),(543,1170,'ReturnStored',NULL,1011,'DispatchOrder',31,6,'2026-11-25 07:44:47.988780','Staff xác nhận cất hàng hoàn sau sửa chữa.'),(544,1169,'RepairWorkspaceIn',1021,1032,'RepairOrder',166,4,'2026-11-25 07:48:02.116158','Chuyển đàn đến Khu vực sửa đàn điện để kiểm định và sửa chữa.'),(545,1169,'RepairWorkspaceOut',1032,1021,'RepairOrder',166,3,'2026-11-25 07:48:14.538401','Trả đàn về vị trí lưu kho ban đầu.'),(546,1169,'PickingCompleted',1021,NULL,'OutboundOrder',106,6,'2026-11-25 07:48:26.269091','Warehouse Staff đã nhặt hàng và báo Đạt cho phiếu PXK-BG-20261125-3266; sản phẩm chuyển sang Chờ xuất.'),(547,1169,'Outbound',1021,NULL,'PXK-BG-20261125-3266',106,11,'2026-11-25 07:48:53.122777','[Bàn giao #BG-20261125-3266 từ Sale: Nguyễn Văn Bán Hàng (Sale)]\nKhách hàng: b - SĐT: 0678768768\nĐịa chỉ nhận: Đường Liên Cảng A5, Tân Thuận, Thành phố Hồ Chí Minh, Việt Nam\n[DELIVERY_INFO:{\"carrierName\":\"Nh\\u00E2n vi\\u00EAn giao nh\\u1EADn\",\"recipientName\":\"b\",\"recipientPhone\":\"0678768768\",\"recipientAddress\":\"\\u0110\\u01B0\\u1EDDng Li\\u00EAn C\\u1EA3ng A5, T\\u00E2n Thu\\u1EADn, Th\\u00E0nh ph\\u1ED1 H\\u1ED3 Ch\\u00ED Minh, Vi\\u1EC7t Nam\",\"taxOrCccd\":\"\",\"companyName\":\"\",\"recipientEmail\":\"\",\"deliveryNotes\":\"\",\"latitude\":10.765608,\"longitude\":106.736106,\"geocodedAddress\":\"\\u0110\\u01B0\\u1EDDng Li\\u00EAn C\\u1EA3ng A5, T\\u00E2n Thu\\u1EADn, Th\\u00E0nh ph\\u1ED1 H\\u1ED3 Ch\\u00ED Minh, Vi\\u1EC7t Nam\",\"addressDetails\":null}:DELIVERY_INFO]\n\n\n[EXPECTED_DELIVERY_DATE:null:EXPECTED_DELIVERY_DATE]\n[ACCESSORY_ITEMS:[{\"accessoryId\":21,\"quantity\":1,\"salePrice\":10000,\"notes\":\"[OUTBOUND_PICKING:status=pass;available=1]\"}]:ACCESSORY_ITEMS]'),(548,1169,'CustomerReturn',NULL,1030,'DispatchOrder',32,4,'2026-11-25 07:50:17.291194','Nhận đàn không thể sửa tận nơi từ đơn PXK-BG-20261125-3266 vào khu thanh lý.'),(549,1181,'Receipt',NULL,1009,'ReceivingRecord',89,3,'2026-11-25 07:54:08.448171','Receipt from receiving record RCV-20261124-0002'),(550,1182,'Receipt',NULL,1010,'ReceivingRecord',89,3,'2026-11-25 07:54:08.448171','Receipt from receiving record RCV-20261124-0002'),(551,1172,'RepairWorkspaceIn',1024,1031,'RepairOrder',168,4,'2026-11-30 08:02:15.889871','Chuyển đàn đến Khu vực sửa đàn cơ để kiểm định và sửa chữa.'),(552,1171,'RepairWorkspaceIn',1023,1032,'RepairOrder',167,4,'2026-11-30 08:02:26.637333','Chuyển đàn đến Khu vực sửa đàn điện để kiểm định và sửa chữa.'),(553,1171,'RepairWorkspaceOut',1032,1023,'RepairOrder',167,3,'2026-11-30 08:02:35.279701','Trả đàn về vị trí lưu kho ban đầu.'),(554,1172,'RepairWorkspaceOut',1031,1024,'RepairOrder',168,3,'2026-11-30 08:02:40.080491','Trả đàn về vị trí lưu kho ban đầu.'),(555,1171,'PickingCompleted',1023,NULL,'OutboundOrder',107,6,'2026-11-30 08:03:16.383708','Warehouse Staff đã nhặt hàng và báo Đạt cho phiếu PXK-BG-20261130-8643; sản phẩm chuyển sang Chờ xuất.'),(556,1172,'PickingCompleted',1024,NULL,'OutboundOrder',107,6,'2026-11-30 08:03:16.383708','Warehouse Staff đã nhặt hàng và báo Đạt cho phiếu PXK-BG-20261130-8643; sản phẩm chuyển sang Chờ xuất.');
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
INSERT INTO `operational_states` VALUES ('warehouse-transfer-tasks','[]',1,'2026-11-21 15:55:19.362488');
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
) ENGINE=InnoDB AUTO_INCREMENT=282 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `outboundorderitems`
--

LOCK TABLES `outboundorderitems` WRITE;
/*!40000 ALTER TABLE `outboundorderitems` DISABLE KEYS */;
INSERT INTO `outboundorderitems` VALUES (272,103,1164,1009,514,'\n[CUSTOMER_RETURN_RECEIVED]','pass',NULL,2428020.00,5000000.00,1,'Repaired',157),(273,103,1165,1010,515,'\n[CUSTOMER_RETURN_RECEIVED]','pass',NULL,3722964.00,5000000.00,1,'Repaired',158),(274,104,1166,1011,530,'\n[CUSTOMER_RETURN_RECEIVED]','pass',NULL,2104284.00,5000000.00,1,'Repaired',160),(275,104,1167,1019,531,NULL,'pass',NULL,809340.00,5000000.00,1,'Repaired',161),(276,104,1168,1020,532,NULL,'pass',NULL,809340.00,5000000.00,1,'Repaired',162),(277,105,1164,1010,538,NULL,'pass',NULL,2428020.00,5000000.00,1,'Repaired',163),(278,105,1170,1022,539,'\n[CUSTOMER_RETURN_RECEIVED]','pass',NULL,1658680.00,5000000.00,1,'Repaired',164),(279,106,1169,1021,547,'\n[CUSTOMER_RETURN_RECEIVED]','pass',NULL,971208.00,5000000.00,1,'Repaired',166),(280,107,1171,1023,555,NULL,'pass',NULL,3237360.00,5000000.00,0,NULL,167),(281,107,1172,1024,556,NULL,'pass',NULL,2589888.00,5000000.00,0,NULL,168);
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
INSERT INTO `outboundorderpaymentdetails` VALUES (103,NULL,NULL,'Cash',8.00,NULL),(104,NULL,NULL,'Cash',8.00,NULL),(105,NULL,NULL,'Cash',8.00,NULL),(106,NULL,NULL,'Cash',8.00,NULL),(107,NULL,NULL,'Cash',8.00,0.00);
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
) ENGINE=InnoDB AUTO_INCREMENT=108 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `outboundorders`
--

LOCK TABLES `outboundorders` WRITE;
/*!40000 ALTER TABLE `outboundorders` DISABLE KEYS */;
INSERT INTO `outboundorders` VALUES (103,'PXK-BG-20261125-5411','2026-11-25 05:54:49.616000','Failed',11,'2026-11-25 05:54:49.616373','2026-11-25 06:27:06.223911',6,'2026-11-25 06:23:08.280145',0,0,18,'Retail','[Bàn giao #BG-20261125-5411 từ Sale: Nguyễn Văn Bán Hàng (Sale)]\nKhách hàng: B - SĐT: 0897989898\nĐịa chỉ nhận: Bến Thương Khẩu, Xóm Chiếu, Thành phố Hồ Chí Minh, Việt Nam\n\n\n\n[EXPECTED_DELIVERY_DATE:null:EXPECTED_DELIVERY_DATE]\n[ACCESSORY_ITEMS:[{\"accessoryId\":21,\"quantity\":2,\"salePrice\":10000,\"notes\":\"[OUTBOUND_PICKING:status=pass;available=2]\"}]:ACCESSORY_ITEMS]\n[DELIVERY_INFO:{\"carrierName\":\"Nh\\u00E2n vi\\u00EAn giao nh\\u1EADn\",\"recipientName\":\"B\",\"recipientPhone\":\"0897989898\",\"recipientAddress\":\"B\\u1EBFn Th\\u01B0\\u01A1ng Kh\\u1EA9u, X\\u00F3m Chi\\u1EBFu, Th\\u00E0nh ph\\u1ED1 H\\u1ED3 Ch\\u00ED Minh, Vi\\u1EC7t Nam\",\"taxOrCccd\":\"\",\"companyName\":\"\",\"recipientEmail\":\"\",\"deliveryNotes\":\"\",\"latitude\":10.762235,\"longitude\":106.713444,\"geocodedAddress\":\"B\\u1EBFn Th\\u01B0\\u01A1ng Kh\\u1EA9u, X\\u00F3m Chi\\u1EBFu, Th\\u00E0nh ph\\u1ED1 H\\u1ED3 Ch\\u00ED Minh, Vi\\u1EC7t Nam\",\"addressDetails\":null,\"handoverCode\":\"PXK-BG-20261125-5411\",\"customerReceivedAt\":\"2026-11-25T05:56:58.7286439Z\"}:DELIVERY_INFO]\n[ON_SITE_REPAIR:{\"status\":\"Approved\",\"instrumentIds\":[1164,1165],\"issueDescription\":\"1\",\"deadline\":\"2026-11-26\",\"notes\":\"\",\"requestedAt\":\"2026-11-25T05:57:06.8452883Z\",\"requestedByUserId\":11,\"staffId\":4,\"assignedAt\":\"2026-11-25T05:57:12.0928025Z\",\"staffName\":\"Nguy\\u1EC5n V\\u0103n S\\u1EEDa (KTV Tr\\u01B0\\u1EDFng)\",\"pickingSlipCode\":\"XK-LK-DSP-103\",\"issuedAt\":\"2026-11-25T05:57:27.0228547Z\",\"issuedBy\":\"Nguy\\u1EC5n V\\u0103n S\\u1EEDa (KTV Tr\\u01B0\\u1EDFng)\",\"issuedParts\":[{\"sparePartId\":89,\"partName\":\"Ph\\u00EDm \\u0111\\u00E0n tr\\u1EAFng\",\"partCode\":\"LK3008C8C38E17\",\"quantity\":5,\"unitCost\":10000.00,\"note\":\"\",\"allocations\":[{\"lotId\":118,\"quantity\":5,\"unitCost\":10000.00,\"locationId\":999}]}],\"noPartsNeeded\":false,\"stockIssued\":true,\"issuedByUserId\":4,\"instrumentReports\":[{\"instrumentId\":1164,\"serialNumber\":\"E053570\",\"modelName\":\"CA93\",\"repairResult\":\"Repaired\",\"reportNotes\":\"ok\",\"parts\":[{\"sparePartId\":89,\"usedQuantity\":0,\"partName\":\"Ph\\u00EDm \\u0111\\u00E0n tr\\u1EAFng\",\"partCode\":\"LK3008C8C38E17\",\"note\":\"\"}]},{\"instrumentId\":1165,\"serialNumber\":\"E088208\",\"modelName\":\"CA9500GP\",\"repairResult\":\"Unrepairable\",\"reportNotes\":\"ko ok\",\"parts\":[{\"sparePartId\":89,\"usedQuantity\":0,\"partName\":\"Ph\\u00EDm \\u0111\\u00E0n tr\\u1EAFng\",\"partCode\":\"LK3008C8C38E17\",\"note\":\"\"}]}],\"repairResult\":\"Unrepairable\",\"parts\":[{\"sparePartId\":89,\"partName\":\"Ph\\u00EDm \\u0111\\u00E0n tr\\u1EAFng\",\"partCode\":\"LK3008C8C38E17\",\"usedQuantity\":0,\"issuedQuantity\":5,\"surplusQuantity\":5,\"unitCost\":10000.00}],\"hasSurplusParts\":true,\"sparePartsReturned\":true,\"reportNotes\":\"Serial E053570: ok\\nSerial E088208: ko ok\",\"reportedAt\":\"2026-11-25T05:57:48.4193925Z\",\"approvedAt\":\"2026-11-25T05:57:48.4193955Z\",\"approvedBy\":\"H\\u1EC7 th\\u1ED1ng (T\\u1EF1 \\u0111\\u1ED9ng duy\\u1EC7t)\",\"partsReturnedAt\":\"2026-11-25T06:08:57.0564607Z\",\"partsReturnedBy\":\"Nguy\\u1EC5n V\\u0103n S\\u1EEDa (KTV Tr\\u01B0\\u1EDFng)\",\"returnLocationId\":999,\"returnLocationName\":\"K\\u1EC7 1 - LK1\",\"returnNotes\":\"\\u0110\\u00E3 nh\\u1EADp l\\u1EA1i kho c\\u00E1c linh ki\\u1EC7n xu\\u1EA5t th\\u1EEBa sau s\\u1EEDa ch\\u1EEFa t\\u1EADn n\\u01A1i\",\"partsReturnedByUserId\":4,\"liquidationLocationId\":1030,\"liquidationStoredAt\":\"2026-11-25T06:18:25.7638458Z\",\"liquidationStoredByUserId\":4}:ON_SITE_REPAIR]\n[DIRECT_RETURN:{\"status\":\"Completed\",\"reason\":\"Kh\\u00E1ch h\\u00E0ng t\\u1EEB ch\\u1ED1i ti\\u1EBFp nh\\u1EADn h\\u00E0ng/s\\u1EEDa ch\\u1EEFa, y\\u00EAu c\\u1EA7u ho\\u00E0n h\\u00E0ng tr\\u1EF1c ti\\u1EBFp\",\"instrumentIds\":[1164],\"requestedAt\":\"2026-11-25T06:24:09.411Z\",\"requestedBy\":\"Nguy\\u1EC5n V\\u0103n B\\u00E1n H\\u00E0ng (Sale)\",\"requestedByRole\":\"SALE_STAFF\",\"isPartial\":true,\"refund\":false,\"accessoryItems\":[{\"orderHandoverItemId\":21,\"accessoryId\":21,\"quantity\":1}],\"previousDispatchStatus\":\"Delivered\",\"arrivedAt\":\"2026-11-25T06:24:11.2434923Z\",\"arrivedByUserId\":11,\"arrivedBy\":\"Nguy\\u1EC5n V\\u0103n B\\u00E1n H\\u00E0ng (Sale)\",\"technicianId\":4,\"technicianName\":\"Nguy\\u1EC5n V\\u0103n S\\u1EEDa (KTV Tr\\u01B0\\u1EDFng)\",\"assignedAt\":\"2026-11-25T06:24:35.6896799Z\",\"receivedAt\":\"2026-11-25T06:24:35.6896799Z\",\"repairOrderIds\":[159],\"storedAt\":\"2026-11-25T06:27:06.2235865Z\",\"storedByUserId\":6,\"storedBy\":\"Nh\\u00E2n Vi\\u00EAn\",\"warehouseStaffId\":6,\"warehouseStaffName\":\"Nh\\u00E2n Vi\\u00EAn\",\"receivedAccessories\":[{\"orderHandoverItemId\":21,\"accessoryId\":21,\"accessoryName\":\"Tai nghe d\\u00E2y\",\"quantity\":1,\"unit\":\"C\\u00E1i\",\"locationId\":1029,\"locationName\":\"Khu v\\u1EF1c Ph\\u1EE5 ki\\u1EC7n\",\"receivedAt\":\"2026-11-25T06:27:06.206923Z\",\"receivedByUserId\":6}],\"inspectionResults\":[{\"instrumentId\":1164,\"serialNumber\":\"E053570\",\"decision\":\"Resale\",\"locationId\":1010,\"locationName\":\"\\u00D4 2 - A1\",\"notes\":\"Staff \\u0111\\u00E3 x\\u00E1c nh\\u1EADn c\\u1EA5t h\\u00E0ng sau khi KTV x\\u1EED l\\u00FD.\"}],\"isProductMatched\":true,\"isRepairable\":true}:DIRECT_RETURN]'),(104,'PXK-BG-20261125-6810','2026-11-25 06:31:52.270000','Completed',11,'2026-11-25 06:31:52.270748','2026-11-25 06:37:57.331823',6,'2026-11-25 06:37:57.331823',0,0,13,'Retail','[Bàn giao #BG-20261125-6810 từ Sale: Nguyễn Văn Bán Hàng (Sale)]\nKhách hàng: b - SĐT: 0656546546\nĐịa chỉ nhận: Đình Phước Lương, Phan Văn Đáng, Phước Lương, Xã Đại Phước, Thành phố Đồng Nai, Việt Nam\n\n\n\n[EXPECTED_DELIVERY_DATE:null:EXPECTED_DELIVERY_DATE]\n[ACCESSORY_ITEMS:[{\"accessoryId\":21,\"quantity\":3,\"salePrice\":10000,\"notes\":\"[OUTBOUND_PICKING:status=pass;available=3]\"}]:ACCESSORY_ITEMS]\n[DELIVERY_INFO:{\"carrierName\":\"Nh\\u00E2n vi\\u00EAn giao nh\\u1EADn\",\"recipientName\":\"b\",\"recipientPhone\":\"0656546546\",\"recipientAddress\":\"\\u0110\\u00ECnh Ph\\u01B0\\u1EDBc L\\u01B0\\u01A1ng, Phan V\\u0103n \\u0110\\u00E1ng, Ph\\u01B0\\u1EDBc L\\u01B0\\u01A1ng, X\\u00E3 \\u0110\\u1EA1i Ph\\u01B0\\u1EDBc, Th\\u00E0nh ph\\u1ED1 \\u0110\\u1ED3ng Nai, Vi\\u1EC7t Nam\",\"taxOrCccd\":\"\",\"companyName\":\"\",\"recipientEmail\":\"\",\"deliveryNotes\":\"\",\"latitude\":10.740058,\"longitude\":106.773189,\"geocodedAddress\":\"\\u0110\\u00ECnh Ph\\u01B0\\u1EDBc L\\u01B0\\u01A1ng, Phan V\\u0103n \\u0110\\u00E1ng, Ph\\u01B0\\u1EDBc L\\u01B0\\u01A1ng, X\\u00E3 \\u0110\\u1EA1i Ph\\u01B0\\u1EDBc, Th\\u00E0nh ph\\u1ED1 \\u0110\\u1ED3ng Nai, Vi\\u1EC7t Nam\",\"addressDetails\":null,\"handoverCode\":\"PXK-BG-20261125-6810\",\"customerReceivedAt\":\"2026-11-25T06:35:45.7790628Z\"}:DELIVERY_INFO]\n[ON_SITE_REPAIR:{\"status\":\"Approved\",\"instrumentIds\":[1166],\"issueDescription\":\"11111111\",\"deadline\":\"2026-11-27\",\"notes\":\"\",\"requestedAt\":\"2026-11-25T06:35:54.0672194Z\",\"requestedByUserId\":11,\"staffId\":10,\"assignedAt\":\"2026-11-25T06:36:01.7990057Z\",\"staffName\":\"V\\u0169 Anh \\u0110\\u1EE9c (KTV B\\u00FAa \\u0110\\u00E0n \\u0026 D\\u00E2y Kim Lo\\u1EA1i)\",\"pickingSlipCode\":\"XK-LK-DSP-104\",\"issuedAt\":\"2026-11-25T06:37:16.2295022Z\",\"issuedBy\":\"V\\u0169 Anh \\u0110\\u1EE9c (KTV B\\u00FAa \\u0110\\u00E0n \\u0026 D\\u00E2y Kim Lo\\u1EA1i)\",\"issuedParts\":[],\"noPartsNeeded\":true,\"stockIssued\":true,\"issuedByUserId\":10,\"repairResult\":\"Unrepairable\",\"parts\":[],\"hasSurplusParts\":false,\"sparePartsReturned\":true,\"unrepairableReason\":\"ko \\u0111c\",\"reportNotes\":\"\",\"reportedAt\":\"2026-11-25T06:37:26.983Z\",\"approvedAt\":\"2026-11-25T06:37:26.983Z\",\"approvedBy\":\"H\\u1EC7 th\\u1ED1ng (T\\u1EF1 \\u0111\\u1ED9ng duy\\u1EC7t)\",\"liquidationLocationId\":1030,\"liquidationStoredAt\":\"2026-11-25T06:37:31.6448453Z\",\"liquidationStoredByUserId\":10}:ON_SITE_REPAIR]'),(105,'PXK-BG-20261125-8211','2026-11-26 00:00:00.000000','Failed',11,'2026-11-25 07:35:53.796884','2026-11-25 07:44:47.990843',6,NULL,0,0,15,'Retail','[Bàn giao #BG-20261125-8211 từ Sale: Nguyễn Văn Bán Hàng (Sale)]\nKhách hàng: B - SĐT: 0944444444\nĐịa chỉ nhận: Hẻm 118-122 Nguyễn Trãi, Chợ Quán, Thành phố Hồ Chí Minh, Việt Nam\n\n[EXPECTED_DELIVERY_DATE:2026-11-26T00:00:00.0000000Z:EXPECTED_DELIVERY_DATE]\n[ACCESSORY_ITEMS:[{\"accessoryId\":21,\"quantity\":2,\"salePrice\":10000,\"notes\":\"[OUTBOUND_PICKING:status=pass;available=2]\"}]:ACCESSORY_ITEMS]\n[DELIVERY_INFO:{\"carrierName\":\"Nh\\u00E2n vi\\u00EAn giao nh\\u1EADn\",\"recipientName\":\"B\",\"recipientPhone\":\"0944444444\",\"recipientAddress\":\"H\\u1EBBm 118-122 Nguy\\u1EC5n Tr\\u00E3i, Ch\\u1EE3 Qu\\u00E1n, Th\\u00E0nh ph\\u1ED1 H\\u1ED3 Ch\\u00ED Minh, Vi\\u1EC7t Nam\",\"taxOrCccd\":\"\",\"companyName\":\"\",\"recipientEmail\":\"\",\"deliveryNotes\":\"\",\"latitude\":10.75785,\"longitude\":106.679108,\"geocodedAddress\":\"H\\u1EBBm 118-122 Nguy\\u1EC5n Tr\\u00E3i, Ch\\u1EE3 Qu\\u00E1n, Th\\u00E0nh ph\\u1ED1 H\\u1ED3 Ch\\u00ED Minh, Vi\\u1EC7t Nam\",\"addressDetails\":null,\"handoverCode\":\"PXK-BG-20261125-8211\",\"customerReceivedAt\":\"2026-11-25T07:39:39.7457859Z\"}:DELIVERY_INFO]\n[ON_SITE_REPAIR:{\"status\":\"Approved\",\"instrumentIds\":[1164],\"issueDescription\":\"h\\u1ECFng\",\"deadline\":\"2026-11-26\",\"notes\":\"\",\"requestedAt\":\"2026-11-25T07:39:57.1063866Z\",\"requestedByUserId\":11,\"staffId\":4,\"assignedAt\":\"2026-11-25T07:40:03.2103781Z\",\"staffName\":\"Nguy\\u1EC5n V\\u0103n S\\u1EEDa (KTV Tr\\u01B0\\u1EDFng)\",\"pickingSlipCode\":\"XK-LK-DSP-105\",\"issuedAt\":\"2026-11-25T07:40:22.4146433Z\",\"issuedBy\":\"Nguy\\u1EC5n V\\u0103n S\\u1EEDa (KTV Tr\\u01B0\\u1EDFng)\",\"issuedParts\":[],\"noPartsNeeded\":true,\"stockIssued\":true,\"issuedByUserId\":4,\"repairResult\":\"Repaired\",\"parts\":[],\"hasSurplusParts\":false,\"sparePartsReturned\":true,\"unrepairableReason\":\"\",\"reportNotes\":\"\\u0111\\u00E3 s\\u1EEDa xong\",\"reportedAt\":\"2026-11-25T07:40:35.276Z\",\"approvedAt\":\"2026-11-25T07:40:35.276Z\",\"approvedBy\":\"H\\u1EC7 th\\u1ED1ng (T\\u1EF1 \\u0111\\u1ED9ng duy\\u1EC7t)\"}:ON_SITE_REPAIR]\n[DIRECT_RETURN:{\"status\":\"Completed\",\"reason\":\"Kh\\u00E1ch h\\u00E0ng t\\u1EEB ch\\u1ED1i ti\\u1EBFp nh\\u1EADn h\\u00E0ng/s\\u1EEDa ch\\u1EEFa, y\\u00EAu c\\u1EA7u ho\\u00E0n h\\u00E0ng tr\\u1EF1c ti\\u1EBFp\",\"instrumentIds\":[1170],\"requestedAt\":\"2026-11-25T07:42:26.371Z\",\"requestedBy\":\"Nguy\\u1EC5n V\\u0103n B\\u00E1n H\\u00E0ng (Sale)\",\"requestedByRole\":\"SALE_STAFF\",\"isPartial\":true,\"refund\":false,\"accessoryItems\":[{\"orderHandoverItemId\":21,\"accessoryId\":21,\"quantity\":1}],\"previousDispatchStatus\":\"Delivering\",\"arrivedAt\":\"2026-11-25T07:42:28.8059235Z\",\"arrivedByUserId\":11,\"arrivedBy\":\"Nguy\\u1EC5n V\\u0103n B\\u00E1n H\\u00E0ng (Sale)\",\"technicianId\":4,\"technicianName\":\"Nguy\\u1EC5n V\\u0103n S\\u1EEDa (KTV Tr\\u01B0\\u1EDFng)\",\"assignedAt\":\"2026-11-25T07:42:48.6432209Z\",\"receivedAt\":\"2026-11-25T07:42:48.6432209Z\",\"repairOrderIds\":[165],\"storedAt\":\"2026-11-25T07:44:47.9907791Z\",\"storedByUserId\":6,\"storedBy\":\"Nh\\u00E2n Vi\\u00EAn\",\"warehouseStaffId\":6,\"warehouseStaffName\":\"Nh\\u00E2n Vi\\u00EAn\",\"receivedAccessories\":[{\"orderHandoverItemId\":21,\"accessoryId\":21,\"accessoryName\":\"Tai nghe d\\u00E2y\",\"quantity\":1,\"unit\":\"C\\u00E1i\",\"locationId\":1029,\"locationName\":\"Khu v\\u1EF1c Ph\\u1EE5 ki\\u1EC7n\",\"receivedAt\":\"2026-11-25T07:44:47.988748Z\",\"receivedByUserId\":6}],\"inspectionResults\":[{\"instrumentId\":1170,\"serialNumber\":\"16093\",\"decision\":\"Resale\",\"locationId\":1011,\"locationName\":\"\\u00D4 3 - A1\",\"notes\":\"Staff \\u0111\\u00E3 x\\u00E1c nh\\u1EADn c\\u1EA5t h\\u00E0ng sau khi KTV x\\u1EED l\\u00FD.\"}],\"isProductMatched\":true,\"isRepairable\":true}:DIRECT_RETURN]'),(106,'PXK-BG-20261125-3266','2026-11-25 07:47:02.400000','Completed',11,'2026-11-25 07:47:02.400939','2026-12-03 13:18:50.189482',6,'2026-12-03 13:18:50.189482',0,0,14,'Retail','[Bàn giao #BG-20261125-3266 từ Sale: Nguyễn Văn Bán Hàng (Sale)]\nKhách hàng: b - SĐT: 0678768768\nĐịa chỉ nhận: Đường Liên Cảng A5, Tân Thuận, Thành phố Hồ Chí Minh, Việt Nam\n\n\n\n[EXPECTED_DELIVERY_DATE:null:EXPECTED_DELIVERY_DATE]\n[ACCESSORY_ITEMS:[{\"accessoryId\":21,\"quantity\":1,\"salePrice\":10000,\"notes\":\"[OUTBOUND_PICKING:status=pass;available=1]\"}]:ACCESSORY_ITEMS]\n[DELIVERY_INFO:{\"carrierName\":\"Nh\\u00E2n vi\\u00EAn giao nh\\u1EADn\",\"recipientName\":\"b\",\"recipientPhone\":\"0678768768\",\"recipientAddress\":\"\\u0110\\u01B0\\u1EDDng Li\\u00EAn C\\u1EA3ng A5, T\\u00E2n Thu\\u1EADn, Th\\u00E0nh ph\\u1ED1 H\\u1ED3 Ch\\u00ED Minh, Vi\\u1EC7t Nam\",\"taxOrCccd\":\"\",\"companyName\":\"\",\"recipientEmail\":\"\",\"deliveryNotes\":\"\",\"latitude\":10.765608,\"longitude\":106.736106,\"geocodedAddress\":\"\\u0110\\u01B0\\u1EDDng Li\\u00EAn C\\u1EA3ng A5, T\\u00E2n Thu\\u1EADn, Th\\u00E0nh ph\\u1ED1 H\\u1ED3 Ch\\u00ED Minh, Vi\\u1EC7t Nam\",\"addressDetails\":null,\"handoverCode\":\"PXK-BG-20261125-3266\",\"customerReceivedAt\":\"2026-11-25T07:49:31.9968175Z\"}:DELIVERY_INFO]\n[ON_SITE_REPAIR:{\"status\":\"Approved\",\"instrumentIds\":[1169],\"issueDescription\":\"ko\",\"deadline\":\"2026-11-27\",\"notes\":\"\",\"requestedAt\":\"2026-11-25T07:49:40.8796607Z\",\"requestedByUserId\":11,\"staffId\":4,\"assignedAt\":\"2026-11-25T07:49:46.4345702Z\",\"staffName\":\"Nguy\\u1EC5n V\\u0103n S\\u1EEDa (KTV Tr\\u01B0\\u1EDFng)\",\"pickingSlipCode\":\"XK-LK-DSP-106\",\"issuedAt\":\"2026-11-25T07:49:58.6349934Z\",\"issuedBy\":\"Nguy\\u1EC5n V\\u0103n S\\u1EEDa (KTV Tr\\u01B0\\u1EDFng)\",\"issuedParts\":[{\"sparePartId\":89,\"partName\":\"Ph\\u00EDm \\u0111\\u00E0n tr\\u1EAFng\",\"partCode\":\"LK3008C8C38E17\",\"quantity\":5,\"unitCost\":10000.00,\"note\":\"\",\"allocations\":[{\"lotId\":118,\"quantity\":5,\"unitCost\":10000.00,\"locationId\":999}]}],\"noPartsNeeded\":false,\"stockIssued\":true,\"issuedByUserId\":4,\"repairResult\":\"Unrepairable\",\"parts\":[{\"sparePartId\":89,\"partName\":\"Ph\\u00EDm \\u0111\\u00E0n tr\\u1EAFng\",\"partCode\":\"LK3008C8C38E17\",\"issuedQuantity\":5,\"usedQuantity\":0,\"surplusQuantity\":5,\"unitCost\":10000.00,\"note\":\"\"}],\"hasSurplusParts\":true,\"sparePartsReturned\":true,\"unrepairableReason\":\"chiukj\",\"reportNotes\":\"\",\"reportedAt\":\"2026-11-25T07:50:06.703Z\",\"approvedAt\":\"2026-11-25T07:50:06.703Z\",\"approvedBy\":\"H\\u1EC7 th\\u1ED1ng (T\\u1EF1 \\u0111\\u1ED9ng duy\\u1EC7t)\",\"partsReturnedAt\":\"2026-11-25T07:50:13.6701681Z\",\"partsReturnedBy\":\"Nguy\\u1EC5n V\\u0103n S\\u1EEDa (KTV Tr\\u01B0\\u1EDFng)\",\"returnLocationId\":999,\"returnLocationName\":\"K\\u1EC7 1 - LK1\",\"returnNotes\":\"\\u0110\\u00E3 nh\\u1EADp l\\u1EA1i kho c\\u00E1c linh ki\\u1EC7n xu\\u1EA5t th\\u1EEBa sau s\\u1EEDa ch\\u1EEFa t\\u1EADn n\\u01A1i\",\"instrumentReports\":null,\"liquidationLocationId\":1030,\"liquidationStoredAt\":\"2026-11-25T07:50:17.2911941Z\",\"liquidationStoredByUserId\":4,\"partsReturnedByUserId\":4}:ON_SITE_REPAIR]'),(107,'PXK-BG-20261130-8643','2026-11-30 08:01:01.846000','Inspected',11,'2026-11-30 08:01:01.846242','2026-11-30 08:08:10.529176',6,NULL,0,0,8,'Retail','[Bàn giao #BG-20261130-8643 từ Sale: Nguyễn Văn Bán Hàng (Sale)]\nKhách hàng: bBBBBBB - SĐT: 0897687887\nĐịa chỉ nhận: Trung tâm Hội nghị & Tiệc cưới Melisa, Hẻm 411 Kênh Tân Hóa, Tân Phú, Thành phố Hồ Chí Minh, Việt Nam\n[DELIVERY_INFO:{\"carrierName\":\"Nh\\u00E2n vi\\u00EAn giao nh\\u1EADn\",\"recipientName\":\"bBBBBBB\",\"recipientPhone\":\"0897687887\",\"recipientAddress\":\"Trung t\\u00E2m H\\u1ED9i ngh\\u1ECB \\u0026 Ti\\u1EC7c c\\u01B0\\u1EDBi Melisa, H\\u1EBBm 411 K\\u00EAnh T\\u00E2n H\\u00F3a, T\\u00E2n Ph\\u00FA, Th\\u00E0nh ph\\u1ED1 H\\u1ED3 Ch\\u00ED Minh, Vi\\u1EC7t Nam\",\"taxOrCccd\":\"\",\"companyName\":\"\",\"recipientEmail\":\"\",\"deliveryNotes\":\"\",\"latitude\":10.780932,\"longitude\":106.638876,\"geocodedAddress\":\"Trung t\\u00E2m H\\u1ED9i ngh\\u1ECB \\u0026 Ti\\u1EC7c c\\u01B0\\u1EDBi Melisa, H\\u1EBBm 411 K\\u00EAnh T\\u00E2n H\\u00F3a, T\\u00E2n Ph\\u00FA, Th\\u00E0nh ph\\u1ED1 H\\u1ED3 Ch\\u00ED Minh, Vi\\u1EC7t Nam\",\"addressDetails\":null}:DELIVERY_INFO]\n\n\n[EXPECTED_DELIVERY_DATE:null:EXPECTED_DELIVERY_DATE]\n[ACCESSORY_ITEMS:[{\"accessoryId\":22,\"quantity\":1,\"salePrice\":0,\"notes\":\"[OUTBOUND_PICKING:status=pass;available=1]\"},{\"accessoryId\":21,\"quantity\":1,\"salePrice\":10000,\"notes\":\"[OUTBOUND_PICKING:status=pass;available=1]\"},{\"accessoryId\":22,\"quantity\":1,\"salePrice\":0,\"notes\":\"[ATTACHED_TO_INSTRUMENT:1172]\"},{\"accessoryId\":21,\"quantity\":1,\"salePrice\":10000,\"notes\":\"[ATTACHED_TO_INSTRUMENT:1171]\"}]:ACCESSORY_ITEMS]');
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
INSERT INTO `permissiongroups` VALUES (1,'masterdata','Dữ liệu danh mục','Quyền quản lý dữ liệu danh mục'),(2,'inspection','Kiểm định','Quyền kiểm định'),(3,'inventory','Kho và tồn hàng','Quyền nghiệp vụ kho'),(4,'permission','Quyền hệ thống','Quyền quản trị quyền'),(5,'repair','Sửa chữa','Quyền sửa chữa'),(6,'role','Vai trò','Quyền quản trị vai trò'),(7,'sparepart','Linh kiện','Quyền quản lý linh kiện'),(8,'user','Người dùng','Quyền quản trị người dùng'),(9,'other','Khác','Các quyền chưa phân loại');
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
INSERT INTO `permissionmodules` VALUES (1,'master-data','Dữ liệu gốc (Master)','Danh mục và dữ liệu dùng chung',1,1),(2,'inventory','Kho hàng','Nghiệp vụ nhập, xuất và tồn kho',2,0),(3,'inspection','Kiểm tra hàng','Kiểm tra chất lượng sản phẩm',3,0),(4,'repair','Quản lý sửa chữa','Đơn, nhiệm vụ sửa chữa và đề xuất linh kiện',9,1),(5,'user','Người dùng','Quản lý tài khoản người dùng',5,0),(6,'role','Vai trò','Quản lý vai trò hệ thống',6,0),(7,'permission','Phân quyền','Quản lý danh mục quyền',7,0),(8,'spare-part-note','Đề xuất linh kiện','Quản lý đề xuất linh kiện',8,0),(11,'report','Báo cáo','Báo cáo vận hành hệ thống',10,1),(12,'inbound','Quản lý nhập hàng','Đề xuất mua, đơn đặt hàng, phiếu nhập và sai lệch',2,1),(13,'outbound','Quản lý xuất hàng','Đơn xuất kho và nhiệm vụ xuất hàng',3,1),(14,'warehouse','Quản lý kho','Đàn và linh kiện đang quản lý trong kho',4,1),(15,'warehouse-location','Vị trí lưu kho','Khu vực và vị trí lưu trữ',5,1),(16,'user-management','Quản lý người dùng','Tài khoản và yêu cầu đặt lại mật khẩu',6,1),(17,'access-management','Quản lý phân quyền','Vai trò, quyền và module quyền',7,1),(18,'inventory-audit','Kiểm kê kho hàng','Phân công và thực hiện kiểm kê',8,1);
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
INSERT INTO `permissions` VALUES (1,'master-data.read','Xem dữ liệu gốc','Xem dữ liệu gốc và danh mục dùng chung',1,'other'),(3,'inventory.read','Xem kho hàng','Xem sản phẩm và chứng từ kho',14,'inventory'),(9,'report.views','View reports','cho phép xem báo cáo',11,'other'),(10,'inspection.read','Xem kiểm tra hàng','Xem phiếu và kết quả kiểm tra',18,'inspection'),(12,'repair.read','Xem sửa chữa','Xem phiếu và chi tiết sửa chữa',4,'repair'),(14,'repair.complete','Hoàn tất sửa chữa','Hoàn tất sửa chữa và cập nhật chi phí',4,'repair'),(15,'inventory.adjustment.approve','Phê duyệt điều chỉnh kho','Phê duyệt hoặc từ chối điều chỉnh tồn kho',14,'inventory'),(17,'master-data.create','Thêm dữ liệu gốc','Tạo mới dữ liệu gốc',1,'other'),(18,'master-data.update','Sửa dữ liệu gốc','Cập nhật dữ liệu gốc',1,'other'),(19,'master-data.delete','Xóa dữ liệu gốc','Xóa dữ liệu gốc',1,'other'),(20,'inventory.create','Tạo nghiệp vụ kho','Tạo phiếu nhập, xuất, điều chuyển và điều chỉnh',14,'inventory'),(21,'inventory.update','Sửa nghiệp vụ kho','Cập nhật nghiệp vụ và chứng từ kho',14,'inventory'),(22,'inventory.delete','Xóa nghiệp vụ kho','Xóa nghiệp vụ và chứng từ kho',14,'inventory'),(23,'inspection.create','Tạo kiểm tra hàng','Tạo phiếu và hạng mục kiểm tra',18,'inspection'),(24,'inspection.update','Sửa kiểm tra hàng','Cập nhật phiếu và hạng mục kiểm tra',18,'inspection'),(25,'inspection.delete','Xóa kiểm tra hàng','Xóa phiếu và hạng mục kiểm tra',18,'inspection'),(26,'inspection.complete','Hoàn tất kiểm tra','Xác nhận hoàn tất kiểm tra hàng',18,'inspection'),(27,'repair.create','Tạo sửa chữa','Tạo phiếu và chi tiết sửa chữa',4,'repair'),(28,'repair.update','Sửa thông tin sửa chữa','Cập nhật phiếu và chi tiết sửa chữa',4,'repair'),(29,'repair.delete','Xóa sửa chữa','Xóa phiếu và chi tiết sửa chữa',4,'repair'),(30,'user.read','Xem người dùng','Xem danh sách và hồ sơ người dùng',16,'user'),(31,'user.create','Tạo người dùng','Tạo tài khoản người dùng',16,'user'),(32,'user.update','Sửa người dùng','Cập nhật tài khoản và xử lý yêu cầu mật khẩu',16,'user'),(33,'user.deactivate','Vô hiệu hóa người dùng','Kích hoạt hoặc vô hiệu hóa tài khoản',16,'user'),(34,'user.assign-role','Gán vai trò','Thay đổi vai trò của người dùng',16,'user'),(35,'role.read','Xem vai trò','Xem danh sách và chi tiết vai trò',17,'role'),(36,'role.create','Tạo vai trò','Tạo vai trò mới',17,'role'),(37,'role.update','Sửa vai trò','Cập nhật thông tin vai trò',17,'role'),(38,'role.delete','Xóa vai trò','Xóa vai trò không còn sử dụng',17,'role'),(39,'role.assign-permission','Gán quyền cho vai trò','Thiết lập quyền truy cập của vai trò',17,'role'),(40,'permission.read','Xem quyền','Xem danh mục quyền',17,'permission'),(41,'permission.create','Tạo quyền','Tạo quyền truy cập mới',17,'permission'),(42,'permission.update','Sửa quyền','Cập nhật thông tin quyền',17,'permission'),(43,'permission.delete','Xóa quyền','Xóa quyền tùy chỉnh',17,'permission'),(44,'spare-part-note.read','Xem đề xuất linh kiện','Xem các đề xuất linh kiện',4,'other'),(45,'spare-part-note.create','Tạo đề xuất linh kiện','Tạo đề xuất linh kiện',4,'other'),(46,'spare-part-note.update','Sửa đề xuất linh kiện','Cập nhật đề xuất linh kiện',4,'other'),(47,'spare-part-note.delete','Xóa đề xuất linh kiện','Xóa đề xuất linh kiện',4,'other'),(48,'spare-part-note.convert','Chuyển đề xuất mua hàng','Chuyển đề xuất linh kiện thành phiếu đề xuất mua hàng',4,'other'),(50,'inventory.purchase-proposal.read','Xem danh sách đề xuất mua hàng','Xem danh sách đề xuất mua hàng',12,'inventory'),(51,'inventory.purchase-proposal.create','Tạo đề xuất mua hàng','Tạo mới đề xuất mua hàng',12,'inventory'),(52,'inventory.purchase-proposal.export','Xuất dữ liệu đề xuất mua hàng','Xuất dữ liệu đề xuất mua hàng',12,'inventory'),(53,'inventory.purchase-proposal.create-order','Tạo đơn đặt hàng từ đề xuất','Chuyển đề xuất đã duyệt thành đơn đặt hàng',12,'inventory'),(54,'inventory.purchase-proposal.detail','Xem chi tiết đề xuất mua hàng','Xem nội dung chi tiết của đề xuất mua hàng',12,'inventory'),(55,'inventory.purchase-proposal.review','Phê duyệt đề xuất mua hàng','Duyệt hoặc từ chối đề xuất mua hàng',12,'inventory'),(56,'inbound.purchase-order.read','Xem danh sách đơn đặt hàng','Xem danh sách đơn đặt hàng nhập kho',12,'other'),(57,'inbound.purchase-order.detail','Xem chi tiết đơn đặt hàng','Xem nội dung chi tiết đơn đặt hàng nhập kho',12,'other'),(58,'inbound.purchase-order.export','Xuất dữ liệu đơn đặt hàng','Xuất file dữ liệu đơn đặt hàng',12,'other'),(59,'inbound.receiving.read','Xem danh sách phiếu nhập kho','Xem danh sách phiếu nhập kho',12,'other'),(60,'inbound.receiving.detail','Xem chi tiết phiếu nhập kho','Xem nội dung chi tiết phiếu nhập kho',12,'other'),(61,'inbound.receiving.create','Tạo phiếu nhập kho','Tạo mới phiếu nhập kho',12,'other'),(62,'inbound.receiving.update','Cập nhật phiếu nhập kho','Cập nhật và hoàn tất phiếu nhập kho',12,'other'),(63,'inbound.discrepancy.read','Xem danh sách báo cáo sai lệch','Xem danh sách báo cáo sai lệch nhập kho',12,'other'),(64,'inbound.discrepancy.detail','Xem chi tiết báo cáo sai lệch','Xem nội dung chi tiết báo cáo sai lệch',12,'other'),(65,'inbound.discrepancy.decide','Xử lý báo cáo sai lệch','Phê duyệt hoặc từ chối phương án xử lý sai lệch',12,'other'),(66,'inbound.supplier.read','Xem danh sách nhà cung cấp','Xem danh sách và chi tiết nhà cung cấp',12,'other'),(67,'inbound.supplier.create','Tạo nhà cung cấp','Tạo mới nhà cung cấp',12,'other'),(68,'inbound.supplier.update','Cập nhật nhà cung cấp','Chỉnh sửa thông tin nhà cung cấp',12,'other'),(69,'inbound.supplier.delete','Xóa nhà cung cấp','Xóa nhà cung cấp khỏi hệ thống',12,'other'),(70,'outbound.order.read','Xem danh sách đơn xuất kho','Xem danh sách đơn và nhiệm vụ xuất kho',13,'other'),(71,'outbound.order.detail','Xem chi tiết đơn xuất kho','Xem nội dung chi tiết đơn xuất kho',13,'other'),(72,'outbound.order.create','Tạo đơn xuất kho','Tạo mới đơn xuất kho',13,'other'),(73,'outbound.order.update','Cập nhật đơn xuất kho','Cập nhật và hoàn tất đơn xuất kho',13,'other'),(74,'outbound.order.delete','Xóa đơn xuất kho','Xóa đơn xuất kho',13,'other'),(75,'warehouse.instrument.read','Xem danh sách đàn trong kho','Xem danh sách đàn đang quản lý trong kho',14,'other'),(76,'warehouse.instrument.detail','Xem chi tiết đàn trong kho','Xem hồ sơ chi tiết của đàn trong kho',14,'other'),(77,'warehouse.spare-part.read','Xem danh sách linh kiện trong kho','Xem danh sách linh kiện đang quản lý trong kho',14,'other'),(78,'warehouse.spare-part.detail','Xem chi tiết linh kiện trong kho','Xem hồ sơ chi tiết linh kiện trong kho',14,'other'),(79,'warehouse-location.read','Xem vị trí lưu kho','Xem danh sách vị trí lưu kho',15,'other'),(80,'warehouse-location.create','Tạo vị trí lưu kho','Tạo mới vị trí lưu kho',15,'other'),(81,'warehouse-location.update','Cập nhật vị trí lưu kho','Chỉnh sửa vị trí lưu kho',15,'other'),(82,'warehouse-location.delete','Xóa vị trí lưu kho','Xóa vị trí lưu kho',15,'other'),(83,'user.password-reset-request.read','Xem yêu cầu đặt lại mật khẩu','Xem danh sách yêu cầu đặt lại mật khẩu',16,'user'),(84,'user.password-reset-request.approve','Duyệt yêu cầu đặt lại mật khẩu','Phê duyệt và gửi liên kết đặt lại mật khẩu',16,'user'),(85,'inventory-audit.assignment.read','Xem phân công kiểm kê','Xem danh sách phân công kiểm kê kho',18,'other'),(86,'inventory-audit.assignment.manage','Quản lý phân công kiểm kê','Tạo và cập nhật phân công kiểm kê kho',18,'other'),(87,'inventory-audit.stocktake.read','Xem nhiệm vụ kiểm kê','Xem danh sách nhiệm vụ kiểm kê được giao',18,'other'),(88,'inventory-audit.stocktake.perform','Thực hiện kiểm kê','Nhập kết quả và hoàn tất kiểm kê kho',18,'other'),(89,'repair.task.read','Xem nhiệm vụ sửa chữa','Xem danh sách nhiệm vụ sửa chữa được giao',4,'repair'),(90,'repair.task.update','Cập nhật nhiệm vụ sửa chữa','Cập nhật tiến độ và kết quả sửa chữa',4,'repair'),(91,'report.read','Xem báo cáo','Xem báo cáo tổng quan và số liệu vận hành',11,'other'),(92,'report.export','Xuất báo cáo','Xuất file báo cáo theo kỳ đã chọn',11,'other'),(93,'master-data.write','Write master data','Create, update and delete master data',NULL,'other'),(94,'inventory.write','Write inventory','Create, update and delete inventory records',NULL,'inventory'),(95,'inspection.write','Write inspections','Create and update inspection records and items',NULL,'inspection'),(96,'repair.write','Write repairs','Create and update repair orders and repair details',NULL,'repair'),(97,'user.manage','Manage users','Create, update, deactivate and assign roles to users',NULL,'user'),(98,'role.manage','Manage roles','Create, update and delete roles and their permissions',NULL,'role'),(99,'permission.manage','Manage permissions','Create, update and delete permissions',NULL,'permission'),(100,'spare-part-note.manage','Manage spare-part notes','Create, update, delete and convert Spare Part notes into purchase proposals',NULL,'other'),(101,'sales-contract.read','Xem hợp đồng mua bán','Xem danh sách và chi tiết Sales Contract',NULL,'other'),(102,'sales-contract.manage','Quản lý hợp đồng mua bán','Tạo, cập nhật và xóa Sales Contract',NULL,'other');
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
) ENGINE=InnoDB AUTO_INCREMENT=43 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `receivinginspections`
--

LOCK TABLES `receivinginspections` WRITE;
/*!40000 ALTER TABLE `receivinginspections` DISABLE KEYS */;
INSERT INTO `receivinginspections` VALUES (41,83,3,'Passed','2026-11-25 05:52:50.949920',NULL,'Đã chốt nhập kho theo số lượng thực nhận trên Invoice.','2026-11-25 05:52:51.178458'),(42,89,3,'Passed','2026-11-25 07:54:08.434845',NULL,'Đã chốt nhập kho theo số lượng thực nhận trên Invoice.','2026-11-25 07:54:08.483816');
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
) ENGINE=InnoDB AUTO_INCREMENT=903 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `receivinginstruments`
--

LOCK TABLES `receivinginstruments` WRITE;
/*!40000 ALTER TABLE `receivinginstruments` DISABLE KEYS */;
INSERT INTO `receivinginstruments` VALUES (879,83,5,103,'E053570',NULL,NULL,'Used',2428020.00,2428020.00,'Passed',NULL,'Tên đàn: DIGITAL UPRIGHT PIANO; Sản phẩm giao ngoài PO; Container: CTN-EP-261003',1164,'2026-11-25 05:52:50.431605','2026-11-25 05:52:51.054164',1009,'IND',NULL,NULL,NULL,NULL,NULL,NULL),(880,83,5,104,'E088208',NULL,NULL,'Used',3722964.00,3722964.00,'Passed',NULL,'Tên đàn: DIGITAL UPRIGHT PIANO; Sản phẩm giao ngoài PO; Container: CTN-EP-261003',1165,'2026-11-25 05:52:50.466600','2026-11-25 05:52:51.062699',1010,'IND',NULL,NULL,NULL,NULL,NULL,NULL),(881,83,1,31,'44706',NULL,NULL,'Used',2104284.00,2104284.00,'Passed',NULL,'Tên đàn: DIGITAL UPRIGHT PIANO; Sản phẩm giao ngoài PO; Container: CTN-EP-261003',1166,'2026-11-25 05:52:50.485983','2026-11-25 05:52:51.066967',1011,'JPN',NULL,NULL,NULL,NULL,NULL,NULL),(882,83,2,32,'27300',NULL,NULL,'Used',809340.00,809340.00,'Passed',NULL,'Tên đàn: ELECTRIC ORGAN; Sản phẩm giao ngoài PO; Container: CTN-EP-261003',1167,'2026-11-25 05:52:50.501204','2026-11-25 05:52:51.073195',1019,'JPN',NULL,NULL,NULL,NULL,NULL,NULL),(883,83,2,32,'10100',NULL,NULL,'Used',809340.00,809340.00,'Passed',NULL,'Tên đàn: ELECTRIC ORGAN; Sản phẩm giao ngoài PO; Container: CTN-EP-261003',1168,'2026-11-25 05:52:50.503506','2026-11-25 05:52:51.078142',1020,'JPN',NULL,NULL,NULL,NULL,NULL,NULL),(884,83,6,105,'6770',NULL,NULL,'Used',971208.00,971208.00,'Passed',NULL,'Tên đàn: ELECTRIC ORGAN; Sản phẩm giao ngoài PO; Container: CTN-EP-261003',1169,'2026-11-25 05:52:50.517088','2026-11-25 05:52:51.083133',1021,'JPN',NULL,NULL,NULL,NULL,NULL,NULL),(885,83,2,33,'16093',NULL,NULL,'Used',1618680.00,1618680.00,'Passed',NULL,'Tên đàn: ELECTRIC ORGAN; Sản phẩm giao ngoài PO; Container: CTN-EP-261003',1170,'2026-11-25 05:52:50.533742','2026-11-25 05:52:51.090886',1022,'JPN',NULL,NULL,NULL,NULL,NULL,NULL),(886,83,6,106,'JCZL01083',NULL,NULL,'Used',3237360.00,3237360.00,'Passed',NULL,'Tên đàn: ELECTRIC ORGAN; Sản phẩm giao ngoài PO; Container: CTN-EP-261003',1171,'2026-11-25 05:52:50.547916','2026-11-25 05:52:51.097223',1023,'IND',NULL,NULL,NULL,NULL,NULL,NULL),(887,83,2,35,'JAKP01956',NULL,NULL,'Used',2589888.00,2589888.00,'Passed',NULL,'Tên đàn: ELECTRIC ORGAN; Sản phẩm giao ngoài PO; Container: CTN-EP-261003',1172,'2026-11-25 05:52:50.565353','2026-11-25 05:52:51.105794',1024,'JPN',NULL,NULL,NULL,NULL,NULL,NULL),(888,83,2,36,'JAKP01511',NULL,NULL,'Used',4532304.00,4532304.00,'Passed',NULL,'Tên đàn: ELECTRIC ORGAN; Sản phẩm giao ngoài PO; Container: CTN-EP-261003',1173,'2026-11-25 05:52:50.587664','2026-11-25 05:52:51.113861',1025,'JPN',NULL,NULL,NULL,NULL,NULL,NULL),(889,83,2,107,'I002435',NULL,NULL,'Used',809340.00,809340.00,'Passed',NULL,'Tên đàn: DIGITAL PIANO; Sản phẩm giao ngoài PO; Container: CTN-EP-261003',1174,'2026-11-25 05:52:50.607936','2026-11-25 05:52:51.120076',1015,'JPN',NULL,NULL,NULL,NULL,NULL,NULL),(890,83,2,108,'8100783',NULL,NULL,'Used',971208.00,971208.00,'Passed',NULL,'Tên đàn: DIGITAL PIANO; Sản phẩm giao ngoài PO; Container: CTN-EP-261003',1175,'2026-11-25 05:52:50.637554','2026-11-25 05:52:51.126795',1012,'CHN',NULL,NULL,NULL,NULL,NULL,NULL),(891,83,2,109,'6100789',NULL,NULL,'Used',971208.00,971208.00,'Passed',NULL,'Tên đàn: DIGITAL PIANO; Sản phẩm giao ngoài PO; Container: CTN-EP-261003',1176,'2026-11-25 05:52:50.665232','2026-11-25 05:52:51.133103',1013,'CHN',NULL,NULL,NULL,NULL,NULL,NULL),(892,83,2,110,'6119823',NULL,NULL,'Used',809340.00,809340.00,'Passed',NULL,'Tên đàn: DIGITAL PIANO; Sản phẩm giao ngoài PO; Container: CTN-EP-261003',1177,'2026-11-25 05:52:50.695249','2026-11-25 05:52:51.142821',1014,'CHN',NULL,NULL,NULL,NULL,NULL,NULL),(893,83,2,111,'902BDC10K057670',NULL,NULL,'Used',971208.00,971208.00,'Passed',NULL,'Tên đàn: DIGITAL PIANO; Sản phẩm giao ngoài PO; Container: CTN-EP-261003',1178,'2026-11-25 05:52:50.732695','2026-11-25 05:52:51.151520',1016,'CHN',NULL,NULL,NULL,NULL,NULL,NULL),(894,83,2,112,'922EDC171157217',NULL,NULL,'Used',1294944.00,1294944.00,'Passed',NULL,'Tên đàn: DIGITAL PIANO; Sản phẩm giao ngoài PO; Container: CTN-EP-261003',1179,'2026-11-25 05:52:50.791010','2026-11-25 05:52:51.165934',1017,'CHN',NULL,NULL,NULL,NULL,NULL,NULL),(895,83,2,48,'940ADC115111870ACC',NULL,NULL,'Used',1456812.00,1456812.00,'Passed',NULL,'Tên đàn: DIGITAL PIANO; Sản phẩm giao ngoài PO; Container: CTN-EP-261003',1180,'2026-11-25 05:52:50.843455','2026-11-25 05:52:51.175594',1018,'CHN',NULL,NULL,NULL,NULL,NULL,NULL),(896,84,5,104,'E088208',NULL,NULL,'Unrepairable',3722964.00,3722964.00,'Failed',NULL,'Nhận đàn không thể sửa tận nơi từ đơn PXK-BG-20261125-5411 vào khu thanh lý.',1165,'2026-11-25 06:18:25.763845','2026-11-25 06:18:25.763845',1030,NULL,NULL,NULL,NULL,NULL,NULL,0),(897,85,5,103,'E053570',NULL,NULL,'Repaired',2428020.00,2428020.00,'Passed',NULL,'Hàng hoàn chờ KTV kiểm tra và sửa chữa.',1164,'2026-11-25 06:24:35.689679','2026-11-25 06:27:06.221287',1010,NULL,NULL,NULL,NULL,NULL,NULL,1),(898,86,1,31,'44706',NULL,NULL,'Unrepairable',2104284.00,2104284.00,'Failed',NULL,'Nhận đàn không thể sửa tận nơi từ đơn PXK-BG-20261125-6810 vào khu thanh lý.',1166,'2026-11-25 06:37:31.644845','2026-11-25 06:37:31.644845',1030,NULL,NULL,NULL,NULL,NULL,NULL,0),(899,87,2,33,'16093',NULL,NULL,'Repaired',1618680.00,1658680.00,'Passed',NULL,'Hàng hoàn chờ KTV kiểm tra và sửa chữa.',1170,'2026-11-25 07:42:48.643220','2026-11-25 07:44:47.990364',1011,NULL,NULL,NULL,NULL,NULL,NULL,1),(900,88,6,105,'6770',NULL,NULL,'Unrepairable',971208.00,971208.00,'Failed',NULL,'Nhận đàn không thể sửa tận nơi từ đơn PXK-BG-20261125-3266 vào khu thanh lý.',1169,'2026-11-25 07:50:17.291194','2026-11-25 07:50:17.291194',1030,NULL,NULL,NULL,NULL,NULL,NULL,0),(901,89,1,16,'203710',NULL,NULL,'Used',1294944.00,1294944.00,'Passed',NULL,'Tên đàn: UPRIGHT PIANO; Sản phẩm giao ngoài PO; Container: CTN-EP-260925',1181,'2026-11-25 07:54:08.366791','2026-11-25 07:54:08.473657',1009,'JPN',NULL,NULL,NULL,NULL,NULL,NULL),(902,89,1,124,'76954',NULL,NULL,'Used',1294944.00,1294944.00,'Passed',NULL,'Tên đàn: UPRIGHT PIANO; Sản phẩm giao ngoài PO; Container: CTN-EP-260925',1182,'2026-11-25 07:54:08.385715','2026-11-25 07:54:08.481444',1010,'JPN',NULL,NULL,NULL,NULL,NULL,NULL);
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
) ENGINE=InnoDB AUTO_INCREMENT=185 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `receivingquantityentries`
--

LOCK TABLES `receivingquantityentries` WRITE;
/*!40000 ALTER TABLE `receivingquantityentries` DISABLE KEYS */;
INSERT INTO `receivingquantityentries` VALUES (167,83,5,103,'CTN-EP-261003',1,NULL,'2026-11-25 05:52:50.397586',3,'2026-11-25 05:52:50.414281','DIGITAL UPRIGHT PIANO',1009,2428020.00,NULL),(168,83,5,104,'CTN-EP-261003',1,NULL,'2026-11-25 05:52:50.462562',3,'2026-11-25 05:52:50.464169','DIGITAL UPRIGHT PIANO',1010,3722964.00,NULL),(169,83,1,31,'CTN-EP-261003',1,NULL,'2026-11-25 05:52:50.482827',3,'2026-11-25 05:52:50.483714','DIGITAL UPRIGHT PIANO',1011,2104284.00,NULL),(170,83,2,32,'CTN-EP-261003',2,NULL,'2026-11-25 05:52:50.497523',3,'2026-11-25 05:52:50.499609','ELECTRIC ORGAN',1019,809340.00,NULL),(171,83,6,105,'CTN-EP-261003',1,NULL,'2026-11-25 05:52:50.514779',3,'2026-11-25 05:52:50.515670','ELECTRIC ORGAN',1021,971208.00,NULL),(172,83,2,33,'CTN-EP-261003',1,NULL,'2026-11-25 05:52:50.531357',3,'2026-11-25 05:52:50.532190','ELECTRIC ORGAN',1022,1618680.00,NULL),(173,83,6,106,'CTN-EP-261003',1,NULL,'2026-11-25 05:52:50.544996',3,'2026-11-25 05:52:50.546201','ELECTRIC ORGAN',1023,3237360.00,NULL),(174,83,2,35,'CTN-EP-261003',1,NULL,'2026-11-25 05:52:50.562821',3,'2026-11-25 05:52:50.563834','ELECTRIC ORGAN',1024,2589888.00,NULL),(175,83,2,36,'CTN-EP-261003',1,NULL,'2026-11-25 05:52:50.582229',3,'2026-11-25 05:52:50.584771','ELECTRIC ORGAN',1025,4532304.00,NULL),(176,83,2,107,'CTN-EP-261003',1,NULL,'2026-11-25 05:52:50.604364',3,'2026-11-25 05:52:50.605886','DIGITAL PIANO',1015,809340.00,NULL),(177,83,2,108,'CTN-EP-261003',1,NULL,'2026-11-25 05:52:50.632966',3,'2026-11-25 05:52:50.634289','DIGITAL PIANO',1012,971208.00,NULL),(178,83,2,109,'CTN-EP-261003',1,NULL,'2026-11-25 05:52:50.662244',3,'2026-11-25 05:52:50.663292','DIGITAL PIANO',1013,971208.00,NULL),(179,83,2,110,'CTN-EP-261003',1,NULL,'2026-11-25 05:52:50.690851',3,'2026-11-25 05:52:50.692396','DIGITAL PIANO',1014,809340.00,NULL),(180,83,2,111,'CTN-EP-261003',1,NULL,'2026-11-25 05:52:50.729771',3,'2026-11-25 05:52:50.730989','DIGITAL PIANO',1016,971208.00,NULL),(181,83,2,112,'CTN-EP-261003',1,NULL,'2026-11-25 05:52:50.783776',3,'2026-11-25 05:52:50.788669','DIGITAL PIANO',1017,1294944.00,NULL),(182,83,2,48,'CTN-EP-261003',1,NULL,'2026-11-25 05:52:50.835053',3,'2026-11-25 05:52:50.841043','DIGITAL PIANO',1018,1456812.00,NULL),(183,89,1,16,'CTN-EP-260925',1,NULL,'2026-11-25 07:54:08.319085',3,'2026-11-25 07:54:08.340062','UPRIGHT PIANO',1009,1294944.00,NULL),(184,89,1,124,'CTN-EP-260925',1,NULL,'2026-11-25 07:54:08.381963',3,'2026-11-25 07:54:08.383049','UPRIGHT PIANO',1010,1294944.00,NULL);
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
) ENGINE=InnoDB AUTO_INCREMENT=90 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `receivingrecords`
--

LOCK TABLES `receivingrecords` WRITE;
/*!40000 ALTER TABLE `receivingrecords` DISABLE KEYS */;
INSERT INTO `receivingrecords` VALUES (83,'RCV-20261124-0001',NULL,'Nhập kho từ Commercial Invoice EP-261003 - Hợp đồng EP-261003 | [Khấu trừ hàng thiếu] Nhà cung cấp giao thiếu 66 sản phẩm. Đã khấu trừ ¥814,000 vào tổng giá trị thực tế.','Completed',3,'2026-11-24 17:00:00.000000','2026-11-25 05:52:50.340522','2026-11-25 05:52:51.239021',186000.000000000000000000000000000000,NULL,NULL,NULL,NULL,NULL,'EP-261003','EP-261003',NULL),(84,'RCV-ONSITE-000029-7',NULL,'Nhận đàn không thể sửa tận nơi từ đơn PXK-BG-20261125-5411 vào khu thanh lý.','Completed',4,'2026-11-25 06:18:25.763845','2026-11-25 06:18:25.763845','2026-11-25 06:18:25.763845',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),(85,'RTN-DSP-29-11',NULL,'Nhận hoàn từ PXK-BG-20261125-5411, chờ sửa chữa và cất hàng.','Completed',3,'2026-11-25 06:24:35.689679','2026-11-25 06:24:35.689679','2026-11-25 06:24:35.689679',NULL,NULL,NULL,NULL,NULL,4,NULL,NULL,NULL),(86,'RCV-ONSITE-000030-6',NULL,'Nhận đàn không thể sửa tận nơi từ đơn PXK-BG-20261125-6810 vào khu thanh lý.','Completed',10,'2026-11-25 06:37:31.644845','2026-11-25 06:37:31.644845','2026-11-25 06:37:31.644845',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),(87,'RTN-DSP-31-8',NULL,'Nhận hoàn từ PXK-BG-20261125-8211, chờ sửa chữa và cất hàng.','Completed',3,'2026-11-25 07:42:48.643220','2026-11-25 07:42:48.643220','2026-11-25 07:42:48.643220',NULL,NULL,NULL,NULL,NULL,4,NULL,NULL,NULL),(88,'RCV-ONSITE-000032-7',NULL,'Nhận đàn không thể sửa tận nơi từ đơn PXK-BG-20261125-3266 vào khu thanh lý.','Completed',4,'2026-11-25 07:50:17.291194','2026-11-25 07:50:17.291194','2026-11-25 07:50:17.291194',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),(89,'RCV-20261124-0002',NULL,'Nhập kho từ Commercial Invoice EP-260925 - Hợp đồng EP-260925 | [Khấu trừ hàng thiếu] Nhà cung cấp giao thiếu 106 sản phẩm. Đã khấu trừ ¥1,734,000 vào tổng giá trị thực tế.','Completed',3,'2026-11-24 17:00:00.000000','2026-11-25 07:54:08.273636','2026-11-25 07:54:08.539935',16000.000000000000000000000000000000,NULL,NULL,NULL,NULL,NULL,'EP-260925','EP-260925',NULL);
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
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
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
) ENGINE=InnoDB AUTO_INCREMENT=136 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `repairdetails`
--

LOCK TABLES `repairdetails` WRITE;
/*!40000 ALTER TABLE `repairdetails` DISABLE KEYS */;
INSERT INTO `repairdetails` VALUES (124,158,'INSPECTION_PASS','1','COMPLETED','Kết luận kiểm định: Đàn ổn định, không cần sửa chữa hoặc tân trang.','2026-11-25 05:55:44.053664','2026-11-25 05:56:14.597550'),(125,157,'REPAIRABLE','1','COMPLETED','Kiểm định chuẩn bị xuất kho cho đơn PXK-BG-20261125-5411.','2026-11-25 05:55:47.268478','2026-11-25 05:56:25.017008'),(126,159,'REPAIRABLE','ok','COMPLETED','[AFTER_SALES_RETURN:29] Hoàn hàng từ PXK-BG-20261125-5411. Khách hàng từ chối tiếp nhận hàng/sửa chữa, yêu cầu hoàn hàng trực tiếp','2026-11-25 06:25:01.737660','2026-11-25 06:25:21.153288'),(127,162,'INSPECTION_PASS','1','COMPLETED','Kết luận kiểm định: Đàn ổn định, không cần sửa chữa hoặc tân trang.','2026-11-25 06:34:55.518042','2026-11-25 06:35:12.704814'),(128,161,'INSPECTION_PASS','1','COMPLETED','Kết luận kiểm định: Đàn ổn định, không cần sửa chữa hoặc tân trang.','2026-11-25 06:34:59.240656','2026-11-25 06:35:15.837218'),(129,160,'INSPECTION_PASS','1','COMPLETED','Kết luận kiểm định: Đàn ổn định, không cần sửa chữa hoặc tân trang.','2026-11-25 06:35:04.139754','2026-11-25 06:35:18.686422'),(130,163,'INSPECTION_PASS','Đàn đã sửa chữa, kiểm định đạt và không cần sửa chữa lại.','COMPLETED','Báo cáo kiểm định chuẩn bị xuất kho: Không cần sửa chữa lại.','2026-11-25 07:36:27.998739','2026-11-25 07:38:10.634482'),(131,164,'REPAIRABLE','thay phím','COMPLETED','Kiểm định chuẩn bị xuất kho cho đơn PXK-BG-20261125-8211.','2026-11-25 07:36:44.920891','2026-11-25 07:38:05.483619'),(132,165,'INSPECTION_PASS','không cần','COMPLETED','Kết luận kiểm định: Đàn ổn định, không cần sửa chữa hoặc tân trang.','2026-11-25 07:43:42.919072','2026-11-25 07:43:49.729018'),(133,166,'INSPECTION_PASS','ok','COMPLETED','Kết luận kiểm định: Đàn ổn định, không cần sửa chữa hoặc tân trang.','2026-11-25 07:48:08.223906','2026-11-25 07:48:14.552765'),(134,168,'INSPECTION_PASS','1','COMPLETED','Kết luận kiểm định: Đàn ổn định, không cần sửa chữa hoặc tân trang.','2026-11-30 08:02:23.924693','2026-11-30 08:02:40.088223'),(135,167,'INSPECTION_PASS','1','COMPLETED','Kết luận kiểm định: Đàn ổn định, không cần sửa chữa hoặc tân trang.','2026-11-30 08:02:29.099968','2026-11-30 08:02:35.287412');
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
) ENGINE=InnoDB AUTO_INCREMENT=37 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `repairmaterialallocations`
--

LOCK TABLES `repairmaterialallocations` WRITE;
/*!40000 ALTER TABLE `repairmaterialallocations` DISABLE KEYS */;
INSERT INTO `repairmaterialallocations` VALUES (36,51,118,5,10000.00,1,1,4);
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
) ENGINE=InnoDB AUTO_INCREMENT=169 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `repairorders`
--

LOCK TABLES `repairorders` WRITE;
/*!40000 ALTER TABLE `repairorders` DISABLE KEYS */;
INSERT INTO `repairorders` VALUES (157,1164,4,'COMPLETED','2026-11-25 05:55:52.463299','2026-11-25 05:56:51.730056','Kiểm định chuẩn bị xuất kho cho đơn PXK-BG-20261125-5411.','2026-11-25 05:55:29.788663','2026-11-25 05:56:51.740945',1,'2026-11-25 05:55:52.443387',4),(158,1165,4,'COMPLETED','2026-11-25 05:56:14.544111','2026-11-25 05:56:51.730056','Kiểm định chuẩn bị xuất kho cho đơn PXK-BG-20261125-5411.\n\n[KẾT LUẬN KIỂM ĐỊNH: KHÔNG CẦN SỬA CHỮA HOẶC TÂN TRANG]\n1\n[OWNER DUYỆT]: Đàn đã sửa chữa, kiểm định đạt và không cần sửa chữa lại.','2026-11-25 05:55:29.788663','2026-11-25 05:56:51.760871',0,NULL,NULL),(159,1164,4,'COMPLETED','2026-11-25 06:25:03.552408','2026-11-25 06:25:21.051000','[AFTER_SALES_RETURN:29] Hoàn hàng từ PXK-BG-20261125-5411. Khách hàng từ chối tiếp nhận hàng/sửa chữa, yêu cầu hoàn hàng trực tiếp','2026-11-25 06:24:35.689679','2026-11-25 06:25:21.091620',1,'2026-11-25 06:25:03.534796',4),(160,1166,4,'COMPLETED','2026-11-25 06:35:18.668838','2026-11-25 06:35:37.259054','Kiểm định chuẩn bị xuất kho cho đơn PXK-BG-20261125-6810.\n\n[KẾT LUẬN KIỂM ĐỊNH: KHÔNG CẦN SỬA CHỮA HOẶC TÂN TRANG]\n1\n[OWNER DUYỆT]: Đàn đã sửa chữa, kiểm định đạt và không cần sửa chữa lại.','2026-11-25 06:32:17.298177','2026-11-25 06:35:37.269423',0,NULL,NULL),(161,1167,4,'COMPLETED','2026-11-25 06:35:15.824448','2026-11-25 06:35:37.259054','Kiểm định chuẩn bị xuất kho cho đơn PXK-BG-20261125-6810.\n\n[KẾT LUẬN KIỂM ĐỊNH: KHÔNG CẦN SỬA CHỮA HOẶC TÂN TRANG]\n1\n[OWNER DUYỆT]: Đàn đã sửa chữa, kiểm định đạt và không cần sửa chữa lại.','2026-11-25 06:32:17.298177','2026-11-25 06:35:37.278558',0,NULL,NULL),(162,1168,4,'COMPLETED','2026-11-25 06:35:12.692413','2026-11-25 06:35:37.259054','Kiểm định chuẩn bị xuất kho cho đơn PXK-BG-20261125-6810.\n\n[KẾT LUẬN KIỂM ĐỊNH: KHÔNG CẦN SỬA CHỮA HOẶC TÂN TRANG]\n1\n[OWNER DUYỆT]: Đàn đã sửa chữa, kiểm định đạt và không cần sửa chữa lại.','2026-11-25 06:32:17.298177','2026-11-25 06:35:37.286396',0,NULL,NULL),(163,1164,4,'COMPLETED','2026-11-25 07:38:10.623157','2026-11-25 07:38:37.574913','Kiểm định chuẩn bị xuất kho cho đơn PXK-BG-20261125-8211.\n\n[KẾT LUẬN KIỂM ĐỊNH: KHÔNG CẦN SỬA CHỮA LẠI]\nĐàn đã sửa chữa, kiểm định đạt và không cần sửa chữa lại.\n[OWNER DUYỆT]: Đàn đã sửa chữa, kiểm định đạt và không cần sửa chữa lại.','2026-11-25 07:36:15.215452','2026-11-25 07:38:37.584792',0,NULL,NULL),(164,1170,4,'COMPLETED','2026-11-25 07:37:48.689775','2026-11-25 07:38:37.574913','Kiểm định chuẩn bị xuất kho cho đơn PXK-BG-20261125-8211.','2026-11-25 07:36:15.215452','2026-11-25 07:38:37.594390',1,'2026-11-25 07:37:48.634760',4),(165,1170,4,'COMPLETED','2026-11-25 07:43:49.699890','2026-11-25 07:43:49.699891','[AFTER_SALES_RETURN:31] Hoàn hàng từ PXK-BG-20261125-8211. Khách hàng từ chối tiếp nhận hàng/sửa chữa, yêu cầu hoàn hàng trực tiếp\n\n[KẾT LUẬN KIỂM ĐỊNH: KHÔNG CẦN SỬA CHỮA HOẶC TÂN TRANG]\nkhông cần\n[OWNER DUYỆT]: Đàn đã sửa chữa, kiểm định đạt và không cần sửa chữa lại.','2026-11-25 07:42:48.643220','2026-11-25 07:43:49.700930',0,NULL,NULL),(166,1169,4,'COMPLETED','2026-11-25 07:48:14.530722','2026-11-25 07:48:53.122777','Kiểm định chuẩn bị xuất kho cho đơn PXK-BG-20261125-3266.\n\n[KẾT LUẬN KIỂM ĐỊNH: KHÔNG CẦN SỬA CHỮA HOẶC TÂN TRANG]\nok\n[OWNER DUYỆT]: Đàn đã sửa chữa, kiểm định đạt và không cần sửa chữa lại.','2026-11-25 07:47:11.493878','2026-11-25 07:48:53.138862',0,NULL,NULL),(167,1171,4,'COMPLETED','2026-11-30 08:02:35.181825','2026-11-30 08:02:35.181826','Kiểm định chuẩn bị xuất kho cho đơn PXK-BG-20261130-8643.\n\n[KẾT LUẬN KIỂM ĐỊNH: KHÔNG CẦN SỬA CHỮA HOẶC TÂN TRANG]\n1\n[OWNER DUYỆT]: Đàn đã sửa chữa, kiểm định đạt và không cần sửa chữa lại.','2026-11-30 08:02:07.501641','2026-11-30 08:02:35.191963',0,NULL,NULL),(168,1172,4,'COMPLETED','2026-11-30 08:02:40.052204','2026-11-30 08:02:40.052205','Kiểm định chuẩn bị xuất kho cho đơn PXK-BG-20261130-8643.\n\n[KẾT LUẬN KIỂM ĐỊNH: KHÔNG CẦN SỬA CHỮA HOẶC TÂN TRANG]\n1\n[OWNER DUYỆT]: Đàn đã sửa chữa, kiểm định đạt và không cần sửa chữa lại.','2026-11-30 08:02:07.501641','2026-11-30 08:02:40.053972',0,NULL,NULL);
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
) ENGINE=InnoDB AUTO_INCREMENT=52 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `repairparts`
--

LOCK TABLES `repairparts` WRITE;
/*!40000 ALTER TABLE `repairparts` DISABLE KEYS */;
INSERT INTO `repairparts` VALUES (51,131,'Phím đàn trắng',4.000,10000.00,40000.00,NULL,'2026-11-25 07:36:44.920891','2026-11-25 07:37:52.585649',89);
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
INSERT INTO `rolepermissions` VALUES (1,1),(3,1),(5,1),(6,1),(11,1),(12,1),(13,1),(1,3),(3,3),(5,3),(6,3),(11,3),(12,3),(13,3),(3,9),(1,10),(3,10),(5,10),(6,10),(13,10),(1,12),(3,12),(5,12),(6,12),(13,12),(1,14),(3,14),(6,14),(13,14),(1,15),(3,15),(1,17),(3,17),(1,18),(3,18),(1,19),(3,19),(1,20),(3,20),(5,20),(1,21),(3,21),(5,21),(1,22),(3,22),(1,23),(3,23),(5,23),(6,23),(1,24),(3,24),(5,24),(6,24),(1,25),(3,25),(1,26),(3,26),(6,26),(1,27),(3,27),(6,27),(1,28),(3,28),(6,28),(1,29),(3,29),(1,30),(3,30),(1,31),(3,31),(1,32),(3,32),(1,33),(3,33),(1,34),(3,34),(1,35),(3,35),(1,36),(3,36),(1,37),(3,37),(1,38),(3,38),(1,39),(3,39),(1,40),(3,40),(1,41),(3,41),(1,42),(3,42),(1,43),(3,43),(1,44),(3,44),(1,45),(3,45),(1,46),(3,46),(1,47),(3,47),(1,48),(3,48),(1,50),(3,50),(5,50),(1,51),(3,51),(5,51),(1,52),(3,52),(1,53),(3,53),(1,54),(3,54),(5,54),(1,55),(3,55),(1,56),(3,56),(5,56),(1,57),(3,57),(5,57),(1,58),(3,58),(1,59),(3,59),(5,59),(1,60),(3,60),(5,60),(1,61),(3,61),(5,61),(1,62),(3,62),(5,62),(1,63),(3,63),(5,63),(1,64),(3,64),(5,64),(1,65),(3,65),(1,66),(3,66),(1,67),(3,67),(1,68),(3,68),(1,69),(3,69),(1,70),(3,70),(5,70),(1,71),(3,71),(5,71),(1,72),(3,72),(5,72),(1,73),(3,73),(5,73),(1,74),(3,74),(1,75),(3,75),(5,75),(6,75),(1,76),(3,76),(5,76),(6,76),(1,77),(3,77),(5,77),(6,77),(1,78),(3,78),(5,78),(6,78),(1,79),(3,79),(5,79),(1,80),(3,80),(1,81),(3,81),(1,82),(3,82),(1,83),(3,83),(1,84),(3,84),(1,85),(3,85),(1,86),(3,86),(1,87),(3,87),(5,87),(1,88),(3,88),(5,88),(1,89),(3,89),(6,89),(1,90),(3,90),(6,90),(1,91),(3,91),(1,92),(3,92),(1,93),(3,93),(1,94),(3,94),(5,94),(6,94),(13,94),(1,95),(3,95),(5,95),(6,95),(13,95),(1,96),(3,96),(6,96),(13,96),(1,97),(3,97),(1,98),(3,98),(1,99),(3,99),(1,100),(3,100);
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
INSERT INTO `roles` VALUES (1,'ADMIN','Administrator','Development administrator role',1),(3,'BUSINESS_OWNER','Business Owner','Development business owner role',1),(5,'WAREHOUSE_STAFF','Warehouse Staff','Development warehouse staff role',1),(6,'REPAIR_TECHNICIAN','Repair Technician','Development repair technician role',1),(11,'SALE_STAFF','Sale Staff','Sales staff creating order handovers',1),(12,'ACCOUNTANT','Accountant','Cash, payroll and financial reports',1),(13,'STAFF','Staff','Legacy development role from KAN-25',1);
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
) ENGINE=InnoDB AUTO_INCREMENT=36 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sales_contracts`
--

LOCK TABLES `sales_contracts` WRITE;
/*!40000 ALTER TABLE `sales_contracts` DISABLE KEYS */;
INSERT INTO `sales_contracts` VALUES (35,'EP-260925','2026-09-14 17:00:00.000000','EPCO INC.','1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN','81-48-954-7577','81-48-954-7584','SUNRISE IMPORT EXPORT TRADING DEVELOPMENT LIMITED COMPANY','Lot GH 17, Tan Vien Resettlement Area, An Thang Commune, An Lao District, Hai Phong City, Vietnam','+84-0326630975','0202185970','YOKOHAMA','CAT LAI','100%TT ADVANCED PAYMENT','October , 2026',108,1750000.00,'JPY','40ftHQ CONTAINER','Completed','Đối chiếu Invoice [EP-260925]: Thiếu thông tin (1 sản phẩm thiếu số Serial)','{\"payingBank\":\"MUFG BANK, LTD.\",\"branch\":\"SOKA BRANCH\",\"address\":\"2-7-1, TAKASAGO, SOKA-SHI, SAITAMA, 340-0015 JAPAN\",\"swiftCode\":\"BOTKJPJT\",\"accountNumber\":\"291-1496330\",\"beneficiaryName\":\"EPCO Inc.\",\"beneficiaryAddress\":\"1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN\"}','[{\"no\":1,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"BALLINDAMM\",\"modelNo\":\"BU50\",\"serialNo\":\"203710\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":8000},{\"no\":2,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"ETERNA\",\"modelNo\":\"1\",\"serialNo\":\"76954\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":8000},{\"no\":3,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAISER\",\"modelNo\":\"K35H\",\"serialNo\":\"777948\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":8000},{\"no\":4,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"BL31\",\"serialNo\":\"951836\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":14000},{\"no\":5,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"BL51\",\"serialNo\":\"K990353\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":14000},{\"no\":6,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"BL51\",\"serialNo\":\"K924132\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":14000},{\"no\":7,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"DS60B\",\"serialNo\":\"1774800\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":28000},{\"no\":8,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"DS65\",\"serialNo\":\"1996213\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":28000},{\"no\":9,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"NS15\",\"serialNo\":\"1623745\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":20000},{\"no\":10,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"ROSENSTOCK\",\"modelNo\":\"R-2\",\"serialNo\":\"24237\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":8000},{\"no\":11,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U1E\",\"serialNo\":\"727256\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":18000},{\"no\":12,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U1E\",\"serialNo\":\"835898\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":18000},{\"no\":13,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U1E\",\"serialNo\":\"855318\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":18000},{\"no\":14,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U1H\",\"serialNo\":\"3026539\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":36000},{\"no\":15,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U1H\",\"serialNo\":\"2390379\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":32000},{\"no\":16,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U1H\",\"serialNo\":\"2370814\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":32000},{\"no\":17,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U3E\",\"serialNo\":\"602077\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":24000},{\"no\":18,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U3E\",\"serialNo\":\"754548\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":24000},{\"no\":19,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U3H\",\"serialNo\":\"2008571\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":54000},{\"no\":20,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"U3H\",\"serialNo\":\"2209582\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":54000},{\"no\":21,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"UX\",\"serialNo\":\"2119225\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":45000},{\"no\":22,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"UX\",\"serialNo\":\"2217403\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":45000},{\"no\":23,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"UX\",\"serialNo\":\"2236513\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":45000},{\"no\":24,\"usedInstrument\":\"UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"W102B\",\"serialNo\":\"3566414\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":52000},{\"no\":25,\"usedInstrument\":\"DIGITAL UPRIGHT PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"DUP7\",\"serialNo\":\"41200\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":14000},{\"no\":26,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"EL500\",\"serialNo\":\"19164\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":5000},{\"no\":27,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"EL900\",\"serialNo\":\"22389\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":9000},{\"no\":28,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELB01\",\"serialNo\":\"JCMJ01899\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":5000},{\"no\":29,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELB01\",\"serialNo\":\"JCMX01219\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":5000},{\"no\":30,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELB01\",\"serialNo\":\"JCML01200\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":5000},{\"no\":31,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01\",\"serialNo\":\"JALMO2192\",\"quantity\":1,\"year\":2013,\"origin\":\"JPN\",\"price\":16000},{\"no\":32,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01C\",\"serialNo\":\"JAOM1104\",\"quantity\":1,\"year\":2017,\"origin\":\"JPN\",\"price\":28000},{\"no\":33,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01C\",\"serialNo\":\"JAKO02432\",\"quantity\":1,\"year\":2005,\"origin\":\"JPN\",\"price\":28000},{\"no\":34,\"usedInstrument\":\"ELECTRIC ORGAN\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"ELS01U\",\"serialNo\":\"JARX01016\",\"quantity\":1,\"year\":2006,\"origin\":\"JPN\",\"price\":16000},{\"no\":35,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"AP200\",\"serialNo\":\"8017456AER\",\"quantity\":1,\"year\":1993,\"origin\":\"CHN\",\"price\":6000},{\"no\":36,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"AP26\",\"serialNo\":\"6102935\",\"quantity\":1,\"year\":2003,\"origin\":\"CHN\",\"price\":6000},{\"no\":37,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"AP420BN\",\"serialNo\":\"906BDC113018663\",\"quantity\":1,\"year\":2016,\"origin\":\"CHN\",\"price\":8000},{\"no\":38,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"AP450BN\",\"serialNo\":\"926BDC136013888\",\"quantity\":1,\"year\":2005,\"origin\":\"CHN\",\"price\":8000},{\"no\":39,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"AP470BN\",\"serialNo\":\"943BDC129007022DED\",\"quantity\":1,\"year\":2006,\"origin\":\"CHN\",\"price\":10000},{\"no\":40,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"AP700BK\",\"serialNo\":\"934ADC174003140\",\"quantity\":1,\"year\":2012,\"origin\":\"CHN\",\"price\":7000},{\"no\":41,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"LK516\",\"serialNo\":\"873BDC19K058122ABB\",\"quantity\":1,\"year\":2007,\"origin\":\"CHN\",\"price\":1000},{\"no\":42,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX700\",\"serialNo\":\"6035435R\",\"quantity\":1,\"year\":2006,\"origin\":\"CHN\",\"price\":6000},{\"no\":43,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX700\",\"serialNo\":\"6010018\",\"quantity\":1,\"year\":2009,\"origin\":\"CHN\",\"price\":6000},{\"no\":44,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX700\",\"serialNo\":\"6024756R\",\"quantity\":1,\"year\":1995,\"origin\":\"CHN\",\"price\":6000},{\"no\":45,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX720\",\"serialNo\":\"8061017BLR\",\"quantity\":1,\"year\":2011,\"origin\":\"CHN\",\"price\":6000},{\"no\":46,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX730BK\",\"serialNo\":\"902ADC108051992\",\"quantity\":1,\"year\":2011,\"origin\":\"CHN\",\"price\":6000},{\"no\":47,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX730BK\",\"serialNo\":\"902ADC111064710\",\"quantity\":1,\"year\":null,\"origin\":\"CHN\",\"price\":6000},{\"no\":48,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX770BK\",\"serialNo\":\"940ADC128148703BEF\",\"quantity\":1,\"year\":2010,\"origin\":\"CHN\",\"price\":9000},{\"no\":49,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"CASIO\",\"modelNo\":\"PX800\",\"serialNo\":\"8101947\",\"quantity\":1,\"year\":2004,\"origin\":\"CHN\",\"price\":6000},{\"no\":50,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CA48A\",\"serialNo\":\"Y025723\",\"quantity\":1,\"year\":2007,\"origin\":\"CHN\",\"price\":24000},{\"no\":51,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CA4900GPW\",\"serialNo\":\"E238469\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":28000},{\"no\":52,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CA49A\",\"serialNo\":\"Y042884\",\"quantity\":1,\"year\":2016,\"origin\":\"CHN\",\"price\":28000},{\"no\":53,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CA49A\",\"serialNo\":\"Y078912\",\"quantity\":1,\"year\":2021,\"origin\":\"CHN\",\"price\":28000},{\"no\":54,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CA58A\",\"serialNo\":\"E196177\",\"quantity\":1,\"year\":1994,\"origin\":\"IND\",\"price\":28000},{\"no\":55,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CA65R\",\"serialNo\":\"E115705\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":16000},{\"no\":56,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CL25C\",\"serialNo\":\"9943195\",\"quantity\":1,\"year\":2003,\"origin\":\"IND\",\"price\":8000},{\"no\":57,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CN201R\",\"serialNo\":\"Y089799\",\"quantity\":1,\"year\":2002,\"origin\":\"JPN\",\"price\":23000},{\"no\":58,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CN22R\",\"serialNo\":\"EO12812\",\"quantity\":1,\"year\":1994,\"origin\":\"IND\",\"price\":9000},{\"no\":59,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CN22R\",\"serialNo\":\"E010711\",\"quantity\":1,\"year\":2017,\"origin\":\"IND\",\"price\":9000},{\"no\":60,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CN23R\",\"serialNo\":\"EO56994\",\"quantity\":1,\"year\":1999,\"origin\":\"IND\",\"price\":10000},{\"no\":61,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CN33B\",\"serialNo\":\"EO48523\",\"quantity\":1,\"year\":2000,\"origin\":\"IND\",\"price\":11000},{\"no\":62,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"CN370GPMB\",\"serialNo\":\"E178631\",\"quantity\":1,\"year\":2000,\"origin\":\"IND\",\"price\":15000},{\"no\":63,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"KDP120R\",\"serialNo\":\"Y110453\",\"quantity\":1,\"year\":2005,\"origin\":\"CHN\",\"price\":14000},{\"no\":64,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KAWAI\",\"modelNo\":\"PN290C\",\"serialNo\":\"9464928\",\"quantity\":1,\"year\":1999,\"origin\":\"JPN\",\"price\":6000},{\"no\":65,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KORG\",\"modelNo\":\"LP380\",\"serialNo\":\"61116\",\"quantity\":1,\"year\":2001,\"origin\":\"JPN\",\"price\":7000},{\"no\":66,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"KORG\",\"modelNo\":\"LP380\",\"serialNo\":\"625\",\"quantity\":1,\"year\":2003,\"origin\":\"JPN\",\"price\":7000},{\"no\":67,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP 307\",\"serialNo\":\"ZZ10727\",\"quantity\":1,\"year\":2002,\"origin\":\"JPN\",\"price\":15000},{\"no\":68,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP103DCL\",\"serialNo\":\"ZT52117\",\"quantity\":1,\"year\":2012,\"origin\":\"JPN\",\"price\":11000},{\"no\":69,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP1800V\",\"serialNo\":\"ZF20844\",\"quantity\":1,\"year\":2018,\"origin\":\"JPN\",\"price\":5000},{\"no\":70,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP203-LC\",\"serialNo\":\"ZW11857\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":9000},{\"no\":71,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP207\",\"serialNo\":\"ZV50286\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":11000},{\"no\":72,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP3800\",\"serialNo\":\"ZH33069\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":6000},{\"no\":73,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP504\",\"serialNo\":\"Z7E1313\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":19000},{\"no\":74,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP506GP\",\"serialNo\":\"Z7E3351\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":23000},{\"no\":75,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HP555G\",\"serialNo\":\"ZK80413\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":7000},{\"no\":76,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HPI-6S-MH\",\"serialNo\":\"ZW10250\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":13000},{\"no\":77,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"HPi7FRW\",\"serialNo\":\"ZOB1297\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":13000},{\"no\":78,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"ROLAND\",\"modelNo\":\"RP501R\",\"serialNo\":\"Z9L8051\",\"quantity\":1,\"year\":null,\"origin\":\"MYS\",\"price\":15000},{\"no\":79,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP133\",\"serialNo\":\"2318\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":8000},{\"no\":80,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP133\",\"serialNo\":\"15397\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":8000},{\"no\":81,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP158\",\"serialNo\":\"2224\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":8000},{\"no\":82,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP170\",\"serialNo\":\"606368\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":13000},{\"no\":83,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP230\",\"serialNo\":\"JCOX01032\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":14000},{\"no\":84,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP230M\",\"serialNo\":\"JCMM01117\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":14000},{\"no\":85,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP340\",\"serialNo\":\"JCQZ01114\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":15000},{\"no\":86,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP340\",\"serialNo\":\"JCOI01061\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":15000},{\"no\":87,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP340\",\"serialNo\":\"JCPK1040\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":15000},{\"no\":88,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP545B\",\"serialNo\":\"JCWJ01010\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":25000},{\"no\":89,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP575B\",\"serialNo\":\"JCWK001075\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":27000},{\"no\":90,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP675WA\",\"serialNo\":\"JCYH01200\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":35000},{\"no\":91,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP711\",\"serialNo\":\"12775\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":6000},{\"no\":92,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP820\",\"serialNo\":\"\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":4000},{\"no\":93,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP911\",\"serialNo\":\"2938\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":8000},{\"no\":94,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLP970C\",\"serialNo\":\"602447\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":7000},{\"no\":95,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CLPS406\",\"serialNo\":\"JCTK01030\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":20000},{\"no\":96,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"CVP92\",\"serialNo\":\"13340\",\"quantity\":1,\"year\":null,\"origin\":\"JPN\",\"price\":5000},{\"no\":97,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"SCLP5450\",\"serialNo\":\"JCVJ01051\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":24000},{\"no\":98,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"SCLP6350\",\"serialNo\":\"JCXM01103\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":26000},{\"no\":99,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"SCLP7450\",\"serialNo\":\"JCAN01038\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":32000},{\"no\":100,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP-S34WA\",\"serialNo\":\"JCZL01643\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":15000},{\"no\":101,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP131\",\"serialNo\":\"JBMY01162\",\"quantity\":1,\"year\":null,\"origin\":\"CHN\",\"price\":11000},{\"no\":102,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP151\",\"serialNo\":\"JCNN1160\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":11000},{\"no\":103,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP151C\",\"serialNo\":\"JCLP01954\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":11000},{\"no\":104,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP162\",\"serialNo\":\"JCW01209\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":13000},{\"no\":105,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP162R\",\"serialNo\":\"JCVI01559\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":13000},{\"no\":106,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP165WH\",\"serialNo\":\"JCCM01098\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":19000},{\"no\":107,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDP223\",\"serialNo\":\"604788\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":6000},{\"no\":108,\"usedInstrument\":\"DIGITAL PIANO\",\"condition\":\"Used\",\"maker\":\"YAMAHA\",\"modelNo\":\"YDPS35WH\",\"serialNo\":\"JCCK1022\",\"quantity\":1,\"year\":null,\"origin\":\"IND\",\"price\":29000},{\"no\":109,\"usedInstrument\":\"PIANO BENCH\",\"condition\":\"Used\",\"maker\":\"\",\"modelNo\":\"\",\"serialNo\":\"\",\"quantity\":60,\"year\":null,\"origin\":\"\",\"price\":0}]','2026-11-25 07:51:34.301827','2026-11-25 07:54:08.539935');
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
) ENGINE=InnoDB AUTO_INCREMENT=17 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `spare_part_purchase_receipts`
--

LOCK TABLES `spare_part_purchase_receipts` WRITE;
/*!40000 ALTER TABLE `spare_part_purchase_receipts` DISABLE KEYS */;
INSERT INTO `spare_part_purchase_receipts` VALUES (15,'b43923b0-3336-4479-ae8b-b700ed8b9ac1','BB0BB9030E5352211743B05CB45A1E1CCBF2013888859012B20B2ED646504041','PN-LK-20261125-0D4BEB7F','Shopee',NULL,'2026-11-25 05:00:00.000000','2026-11-25 05:47:58.945452',3,0.00,2000000.00,2000000.00,'{\"notes\":null,\"lines\":[{\"sparePartId\":89,\"partCode\":\"LK3008C8C38E17\",\"partName\":\"Ph\\u00EDm \\u0111\\u00E0n tr\\u1EAFng\",\"unit\":\"C\\u00E1i\",\"previousQuantity\":0,\"previousValue\":0,\"receivedQuantity\":200,\"goodsAmount\":2000000,\"shippingAllocation\":0,\"receivedUnitCost\":10000,\"averageUnitCost\":10000,\"stockAfter\":200,\"boxes\":[{\"boxCode\":\"PN-LK-20261125-0D4BEB7F-1-B1\",\"quantity\":100,\"purchasePrice\":1000000,\"locationId\":999,\"locationLabel\":\"Khu v\\u1EF1c Linh ki\\u1EC7n \\u203A LK1 \\u203A 1 (WL-BF46F18497B7-001)\"},{\"boxCode\":\"PN-LK-20261125-0D4BEB7F-1-B2\",\"quantity\":100,\"purchasePrice\":1000000,\"locationId\":999,\"locationLabel\":\"Khu v\\u1EF1c Linh ki\\u1EC7n \\u203A LK1 \\u203A 1 (WL-BF46F18497B7-001)\"}],\"itemType\":\"SPARE_PART\",\"accessoryId\":null}]}'),(16,'b27fd792-fd0c-44f5-8877-2410b3dbbb07','5592F261DF235AD81AB964AE23992977177513B5CEDB06390DABF7495F295BDA','PN-LK-20261125-3E00BD18','Shopee',NULL,'2026-11-25 05:00:00.000000','2026-11-25 05:48:22.473531',3,0.00,1000000.00,1000000.00,'{\"notes\":null,\"lines\":[{\"sparePartId\":0,\"partCode\":\"PK93E4F584740B\",\"partName\":\"Tai nghe d\\u00E2y\",\"unit\":\"C\\u00E1i\",\"previousQuantity\":0,\"previousValue\":0,\"receivedQuantity\":100,\"goodsAmount\":1000000,\"shippingAllocation\":0,\"receivedUnitCost\":10000,\"averageUnitCost\":10000,\"stockAfter\":100,\"boxes\":[{\"boxCode\":\"PN-LK-20261125-3E00BD18-PK1-L1\",\"quantity\":100,\"purchasePrice\":1000000,\"locationId\":1029,\"locationLabel\":\"Khu v\\u1EF1c Ph\\u1EE5 ki\\u1EC7n \\u203A  \\u203A  (PK-31e9745b2b9b40148491b484c201ecab)\"}],\"itemType\":\"ACCESSORY\",\"accessoryId\":21}]}');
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
) ENGINE=InnoDB AUTO_INCREMENT=120 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sparepartlots`
--

LOCK TABLES `sparepartlots` WRITE;
/*!40000 ALTER TABLE `sparepartlots` DISABLE KEYS */;
INSERT INTO `sparepartlots` VALUES (118,89,NULL,'PN-LK-20261125-0D4BEB7F-1-B1',10000.00,100,96,999,'2026-11-25 05:00:00.000000',6),(119,89,NULL,'PN-LK-20261125-0D4BEB7F-1-B2',10000.00,100,100,999,'2026-11-25 05:00:00.000000',0);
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
) ENGINE=InnoDB AUTO_INCREMENT=90 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `spareparts`
--

LOCK TABLES `spareparts` WRITE;
/*!40000 ALTER TABLE `spareparts` DISABLE KEYS */;
INSERT INTO `spareparts` VALUES (89,'LK3008C8C38E17','Phím đàn trắng',NULL,'Khác','Cái',196,10000.000000000000000000000000000000,'2026-11-25 05:47:58.903497','2026-11-25 07:50:13.665404',5,999);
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
INSERT INTO `suppliers` VALUES (1,'SUP-DEMO-001','Ho Chi Minh Piano Supply','0900000001','supply1@pianobeauty.local','District 1, Ho Chi Minh City','Active','2026-09-27 09:57:28.720128','2026-09-27 09:57:28.720128'),(2,'SUP-DEMO-002','Hanoi Music Equipment','0900000002','supply2@pianobeauty.local','Cau Giay, Hanoi','Active','2026-09-27 09:57:28.720128','2026-09-27 09:57:28.720128'),(3,'NCC-EI-995','EPCO INC.','81-48-954-7577',NULL,'1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN','Active','2026-10-23 05:38:04.723428','2026-10-23 05:38:04.723557');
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
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES (1,'Admin','admin@pianobeauty.local','$2a$11$rQAR6EpufAcY5AL7SpFDwuZ9LJ3M5Z5C2tiH0Za/UROX9RXnpimJy','Local Administrator','0987654321',1,1,'2026-09-26 20:15:10.565000','2026-11-21 15:16:00.943451',0,NULL,1,NULL,NULL,NULL,NULL,NULL,NULL,NULL),(2,'staff','hstd1000@gmail.com','$2a$11$rQAR6EpufAcY5AL7SpFDwuZ9LJ3M5Z5C2tiH0Za/UROX9RXnpimJy','Local Warehouse Staff','0987654322',5,1,'2026-09-26 20:15:10.898394','2026-10-29 17:07:13.647008',5,'2026-10-29 17:33:42.426009',1,NULL,NULL,NULL,'2026-10-14 02:11:32.021345',NULL,NULL,NULL),(3,'owner','hoangdo171004@gmail.com','$2a$11$rQAR6EpufAcY5AL7SpFDwuZ9LJ3M5Z5C2tiH0Za/UROX9RXnpimJy','Lê Văn Sáu',NULL,3,1,'2026-09-27 09:38:15.562739','2026-12-15 09:42:25.759350',0,NULL,0,NULL,NULL,NULL,NULL,NULL,NULL,NULL),(4,'technician','technician@pianobeauty.local','$2a$11$rQAR6EpufAcY5AL7SpFDwuZ9LJ3M5Z5C2tiH0Za/UROX9RXnpimJy','Nguyễn Văn Sửa (KTV Trưởng)','0901234561',6,1,'2026-09-27 09:38:15.916434','2026-11-30 08:01:37.728211',0,NULL,0,NULL,NULL,NULL,NULL,NULL,NULL,NULL),(5,'kan27test.updated','kan27test@pianobeauty.local','$2a$11$rQAR6EpufAcY5AL7SpFDwuZ9LJ3M5Z5C2tiH0Za/UROX9RXnpimJy','KAN27 Updated User','0900000028',3,1,'2026-09-27 15:32:26.671938','2026-10-15 01:31:56.741992',0,NULL,0,NULL,NULL,'2026-10-14 01:29:02.006539','2026-10-14 01:29:01.771391',NULL,NULL,NULL),(6,'nhân viên','staff@pianobeauty.local','$2a$11$rQAR6EpufAcY5AL7SpFDwuZ9LJ3M5Z5C2tiH0Za/UROX9RXnpimJy','Nhân Viên','0900000027',5,1,'2026-09-27 15:52:34.986604','2026-11-30 08:01:27.268644',0,NULL,0,NULL,NULL,NULL,NULL,NULL,NULL,NULL),(7,'tech.nam','tech.nam@pianobeauty.local','$2a$11$rQAR6EpufAcY5AL7SpFDwuZ9LJ3M5Z5C2tiH0Za/UROX9RXnpimJy','Trần Văn Nam (KTV Phím & Máy Cơ)','0901234562',6,1,'2026-10-12 19:39:57.048657','2026-10-12 12:41:13.865617',0,NULL,0,NULL,NULL,NULL,NULL,NULL,NULL,NULL),(8,'tech.hung','tech.hung@pianobeauty.local','$2a$11$rQAR6EpufAcY5AL7SpFDwuZ9LJ3M5Z5C2tiH0Za/UROX9RXnpimJy','Lê Quang Hùng (KTV Lên Dây & Âm Thanh)','0901234563',6,1,'2026-10-12 19:39:57.048657','2026-10-12 19:39:57.048657',0,NULL,0,NULL,NULL,NULL,NULL,NULL,NULL,NULL),(9,'tech.minh','tech.minh@pianobeauty.local','$2a$11$rQAR6EpufAcY5AL7SpFDwuZ9LJ3M5Z5C2tiH0Za/UROX9RXnpimJy','Phạm Hoàng Minh (KTV Vỏ Gỗ & Sơn Bóng)','0901234564',6,1,'2026-10-12 19:39:57.048657','2026-10-12 19:39:57.048657',0,NULL,0,NULL,NULL,NULL,NULL,NULL,NULL,NULL),(10,'tech.duc','tech.duc@pianobeauty.local','$2a$11$rQAR6EpufAcY5AL7SpFDwuZ9LJ3M5Z5C2tiH0Za/UROX9RXnpimJy','Vũ Anh Đức (KTV Búa Đàn & Dây Kim Loại)','0901234565',6,1,'2026-10-12 19:39:57.048657','2026-11-25 06:37:11.679188',0,NULL,0,NULL,NULL,NULL,NULL,NULL,NULL,NULL),(11,'sale','sale@pianobeauty.local','$2a$11$rQAR6EpufAcY5AL7SpFDwuZ9LJ3M5Z5C2tiH0Za/UROX9RXnpimJy','Nguyễn Văn Bán Hàng (Sale)',NULL,11,1,'2026-10-28 12:21:43.753623','2026-12-03 12:43:08.937319',0,NULL,0,NULL,NULL,NULL,NULL,NULL,NULL,NULL),(12,'manager','manager@pianobeauty.local','$2a$11$rQAR6EpufAcY5AL7SpFDwuZ9LJ3M5Z5C2tiH0Za/UROX9RXnpimJy','Local Warehouse Manager',NULL,3,1,'2026-11-03 16:08:30.315288','2026-11-20 06:03:55.253166',1,NULL,0,NULL,NULL,NULL,NULL,NULL,NULL,NULL);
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
INSERT INTO `warehouse_floor_plans` VALUES (1,'551126c9d884429984eda54eb0a36cf2','{\"revision\":\"551126c9d884429984eda54eb0a36cf2\",\"width\":1200,\"height\":800,\"showGrid\":true,\"snapToGrid\":true,\"gridSize\":20,\"walls\":[],\"tags\":[],\"areas\":[{\"points\":[{\"x\":40,\"y\":80},{\"x\":40,\"y\":280},{\"x\":300,\"y\":280},{\"x\":300,\"y\":80}],\"name\":\"Khu v\\u1EF1c \\u0110\\u00E0n c\\u01A1\",\"category\":\"ACOUSTIC\",\"x\":40,\"y\":80,\"width\":260,\"height\":200,\"id\":\"c1145230-c775-42dd-9ed8-8d9446edbc33\"},{\"points\":[{\"x\":40,\"y\":300},{\"x\":40,\"y\":500},{\"x\":300,\"y\":500},{\"x\":300,\"y\":300}],\"name\":\"Khu v\\u1EF1c \\u0110\\u00E0n \\u0111i\\u1EC7n\",\"category\":\"ELECTRIC\",\"x\":40,\"y\":300,\"width\":260,\"height\":200,\"id\":\"33d0f8cc-7ebe-495d-af1d-982d83ad6b9e\"},{\"points\":[{\"x\":340,\"y\":80},{\"x\":340,\"y\":280},{\"x\":560,\"y\":280},{\"x\":560,\"y\":80}],\"name\":\"Khu v\\u1EF1c Ph\\u1EE5 ki\\u1EC7n\",\"category\":\"ACCESSORY\",\"x\":340,\"y\":80,\"width\":220,\"height\":200,\"id\":\"b3763db4-c1dc-4c67-80f9-f4cea9e24691\"},{\"points\":[{\"x\":340,\"y\":300},{\"x\":340,\"y\":500},{\"x\":560,\"y\":500},{\"x\":560,\"y\":300}],\"name\":\"Khu v\\u1EF1c \\u0110\\u00E0n thanh l\\u00FD\",\"category\":\"LIQUIDATION\",\"x\":340,\"y\":300,\"width\":220,\"height\":200,\"id\":\"d94e0b04-0e4f-4d4e-81e8-d1605116d33e\"},{\"points\":[{\"x\":600,\"y\":80},{\"x\":600,\"y\":280},{\"x\":820,\"y\":280},{\"x\":820,\"y\":80}],\"name\":\"Khu v\\u1EF1c Linh ki\\u1EC7n\",\"category\":\"SPARE_PART\",\"x\":600,\"y\":80,\"width\":220,\"height\":200,\"id\":\"db855058-fc65-495d-9f3c-7b83ceaa26ae\"},{\"points\":[{\"x\":600,\"y\":300},{\"x\":600,\"y\":500},{\"x\":820,\"y\":500},{\"x\":820,\"y\":300}],\"name\":\"Khu v\\u1EF1c l\\u00E0m \\u0111\\u00E0n c\\u01A1\",\"category\":\"WORK_ACOUSTIC\",\"x\":600,\"y\":300,\"width\":220,\"height\":200,\"id\":\"62bdf642-50d4-437c-af43-7392a2c84e69\"},{\"points\":[{\"x\":840,\"y\":300},{\"x\":840,\"y\":500},{\"x\":1020,\"y\":500},{\"x\":1020,\"y\":300}],\"name\":\"Khu v\\u1EF1c l\\u00E0m \\u0111\\u00E0n \\u0111i\\u1EC7n\",\"category\":\"WORK_ELECTRIC\",\"x\":840,\"y\":300,\"width\":180,\"height\":200,\"id\":\"1125e51e-d2da-423b-9434-35015a5c6380\"}],\"rows\":[{\"name\":\"LK1\",\"areaId\":\"db855058-fc65-495d-9f3c-7b83ceaa26ae\",\"locationIds\":[999,1000,1001,1002,1003,1004,1005,1006,1007,1008],\"count\":10,\"capacity\":10,\"sourceType\":\"SPARE_PART\",\"x\":620,\"y\":180,\"width\":160,\"height\":80,\"id\":\"d4433f96-1867-4782-a6c2-44e2b971de0d\"},{\"name\":\"A1\",\"areaId\":\"c1145230-c775-42dd-9ed8-8d9446edbc33\",\"locationIds\":[1009,1010,1011,1012,1013,1014,1015,1016,1017,1018],\"count\":10,\"capacity\":10,\"sourceType\":\"INSTRUMENT\",\"x\":60,\"y\":140,\"width\":160,\"height\":80,\"id\":\"2a74a58f-37c6-4da1-a79f-7d8ee235a807\"},{\"name\":\"D1\",\"areaId\":\"33d0f8cc-7ebe-495d-af1d-982d83ad6b9e\",\"locationIds\":[1019,1020,1021,1022,1023,1024,1025,1026,1027,1028],\"count\":10,\"capacity\":10,\"sourceType\":\"INSTRUMENT\",\"x\":60,\"y\":380,\"width\":160,\"height\":80,\"id\":\"b36107d5-7ea5-4956-a270-192b4c383e82\"}]}','2026-11-25 05:47:15.560447');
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
) ENGINE=InnoDB AUTO_INCREMENT=1033 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `warehouselocations`
--

LOCK TABLES `warehouselocations` WRITE;
/*!40000 ALTER TABLE `warehouselocations` DISABLE KEYS */;
INSERT INTO `warehouselocations` VALUES (999,'WL-BF46F18497B7-001','Kệ 1 - LK1','[cat:SPARE_PART]',1,'SPARE_PART','Khu vực Linh kiện','LK1','1',NULL,10),(1000,'WL-BF46F18497B7-002','Kệ 2 - LK1','[cat:SPARE_PART]',1,'SPARE_PART','Khu vực Linh kiện','LK1','2',NULL,10),(1001,'WL-BF46F18497B7-003','Kệ 3 - LK1','[cat:SPARE_PART]',1,'SPARE_PART','Khu vực Linh kiện','LK1','3',NULL,10),(1002,'WL-BF46F18497B7-004','Kệ 4 - LK1','[cat:SPARE_PART]',1,'SPARE_PART','Khu vực Linh kiện','LK1','4',NULL,10),(1003,'WL-BF46F18497B7-005','Kệ 5 - LK1','[cat:SPARE_PART]',1,'SPARE_PART','Khu vực Linh kiện','LK1','5',NULL,10),(1004,'WL-BF46F18497B7-006','Kệ 6 - LK1','[cat:SPARE_PART]',1,'SPARE_PART','Khu vực Linh kiện','LK1','6',NULL,10),(1005,'WL-BF46F18497B7-007','Kệ 7 - LK1','[cat:SPARE_PART]',1,'SPARE_PART','Khu vực Linh kiện','LK1','7',NULL,10),(1006,'WL-BF46F18497B7-008','Kệ 8 - LK1','[cat:SPARE_PART]',1,'SPARE_PART','Khu vực Linh kiện','LK1','8',NULL,10),(1007,'WL-BF46F18497B7-009','Kệ 9 - LK1','[cat:SPARE_PART]',1,'SPARE_PART','Khu vực Linh kiện','LK1','9',NULL,10),(1008,'WL-BF46F18497B7-010','Kệ 10 - LK1','[cat:SPARE_PART]',1,'SPARE_PART','Khu vực Linh kiện','LK1','10',NULL,10),(1009,'WL-38C4BF06F691-001','Ô 1 - A1','[cat:ACOUSTIC] [grid:0,0]',1,'INSTRUMENT','Khu vực Đàn cơ','A1','1',NULL,NULL),(1010,'WL-38C4BF06F691-002','Ô 2 - A1','[cat:ACOUSTIC] [grid:0,1]',1,'INSTRUMENT','Khu vực Đàn cơ','A1','2',NULL,NULL),(1011,'WL-38C4BF06F691-003','Ô 3 - A1','[cat:ACOUSTIC] [grid:1,0]',1,'INSTRUMENT','Khu vực Đàn cơ','A1','3',NULL,NULL),(1012,'WL-38C4BF06F691-004','Ô 4 - A1','[cat:ACOUSTIC] [grid:1,1]',1,'INSTRUMENT','Khu vực Đàn cơ','A1','4',NULL,NULL),(1013,'WL-38C4BF06F691-005','Ô 5 - A1','[cat:ACOUSTIC] [grid:2,0]',1,'INSTRUMENT','Khu vực Đàn cơ','A1','5',NULL,NULL),(1014,'WL-38C4BF06F691-006','Ô 6 - A1','[cat:ACOUSTIC] [grid:2,1]',1,'INSTRUMENT','Khu vực Đàn cơ','A1','6',NULL,NULL),(1015,'WL-38C4BF06F691-007','Ô 7 - A1','[cat:ACOUSTIC] [grid:3,0]',1,'INSTRUMENT','Khu vực Đàn cơ','A1','7',NULL,NULL),(1016,'WL-38C4BF06F691-008','Ô 8 - A1','[cat:ACOUSTIC] [grid:3,1]',1,'INSTRUMENT','Khu vực Đàn cơ','A1','8',NULL,NULL),(1017,'WL-38C4BF06F691-009','Ô 9 - A1','[cat:ACOUSTIC] [grid:4,0]',1,'INSTRUMENT','Khu vực Đàn cơ','A1','9',NULL,NULL),(1018,'WL-38C4BF06F691-010','Ô 10 - A1','[cat:ACOUSTIC] [grid:4,1]',1,'INSTRUMENT','Khu vực Đàn cơ','A1','10',NULL,NULL),(1019,'WL-EC04D96F1ED3-001','Ô 1 - D1','[cat:ELECTRIC] [grid:0,0]',1,'INSTRUMENT','Khu vực Đàn điện','D1','1',NULL,NULL),(1020,'WL-EC04D96F1ED3-002','Ô 2 - D1','[cat:ELECTRIC] [grid:0,1]',1,'INSTRUMENT','Khu vực Đàn điện','D1','2',NULL,NULL),(1021,'WL-EC04D96F1ED3-003','Ô 3 - D1','[cat:ELECTRIC] [grid:1,0]',1,'INSTRUMENT','Khu vực Đàn điện','D1','3',NULL,NULL),(1022,'WL-EC04D96F1ED3-004','Ô 4 - D1','[cat:ELECTRIC] [grid:1,1]',1,'INSTRUMENT','Khu vực Đàn điện','D1','4',NULL,NULL),(1023,'WL-EC04D96F1ED3-005','Ô 5 - D1','[cat:ELECTRIC] [grid:2,0]',1,'INSTRUMENT','Khu vực Đàn điện','D1','5',NULL,NULL),(1024,'WL-EC04D96F1ED3-006','Ô 6 - D1','[cat:ELECTRIC] [grid:2,1]',1,'INSTRUMENT','Khu vực Đàn điện','D1','6',NULL,NULL),(1025,'WL-EC04D96F1ED3-007','Ô 7 - D1','[cat:ELECTRIC] [grid:3,0]',1,'INSTRUMENT','Khu vực Đàn điện','D1','7',NULL,NULL),(1026,'WL-EC04D96F1ED3-008','Ô 8 - D1','[cat:ELECTRIC] [grid:3,1]',1,'INSTRUMENT','Khu vực Đàn điện','D1','8',NULL,NULL),(1027,'WL-EC04D96F1ED3-009','Ô 9 - D1','[cat:ELECTRIC] [grid:4,0]',1,'INSTRUMENT','Khu vực Đàn điện','D1','9',NULL,NULL),(1028,'WL-EC04D96F1ED3-010','Ô 10 - D1','[cat:ELECTRIC] [grid:4,1]',1,'INSTRUMENT','Khu vực Đàn điện','D1','10',NULL,NULL),(1029,'PK-31e9745b2b9b40148491b484c201ecab','Khu vực Phụ kiện','[cat:ACCESSORY] [floor-area:E4BE3E6EF9A2BA42A1BF86DBBC7E45A44DD639961C08F50BDB8AE833BDB363B8]',1,'ACCESSORY','Khu vực Phụ kiện',NULL,NULL,NULL,NULL),(1030,'TL-fabaad2c32a74cb28473ac8af530ebd7','Khu vực Đàn thanh lý','[cat:LIQUIDATION] [floor-area:EC35BA759DDA53CFFE30099147DC49173246FA4D182C3EAEC859698810D28FAD]',1,'INSTRUMENT','Khu vực Đàn thanh lý',NULL,NULL,NULL,NULL),(1031,'WORK_ACOUSTIC','Khu vực sửa đàn cơ',NULL,1,'REPAIR_WORKSPACE','Khu vực sửa đàn cơ',NULL,NULL,NULL,NULL),(1032,'WORK_ELECTRIC','Khu vực sửa đàn điện',NULL,1,'REPAIR_WORKSPACE','Khu vực sửa đàn điện',NULL,NULL,NULL,NULL);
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

-- Dump completed on 2026-12-15 16:42:49
