-- MySQL dump 10.13  Distrib 8.0.46, for Win64 (x86_64)
--
-- Host: 127.0.0.1    Database: pmims_repair_web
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
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `accessories`
--

LOCK TABLES `accessories` WRITE;
/*!40000 ALTER TABLE `accessories` DISABLE KEYS */;
INSERT INTO `accessories` VALUES (1,'DEMO-ACC-BENCH','Ghế đàn piano tăng chỉnh','Ghế đàn','Yamaha','Cái',12,1200000.00,1850000.00,171,'Phụ kiện demo để kiểm thử xuất kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(2,'DEMO-ACC-COVER-U','Khăn phủ đàn Upright','Bảo quản','PianoBeauty','Cái',20,350000.00,650000.00,171,'Phụ kiện demo để kiểm thử xuất kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(3,'DEMO-ACC-COVER-G','Khăn phủ đàn Grand','Bảo quản','PianoBeauty','Cái',8,700000.00,1200000.00,171,'Phụ kiện demo để kiểm thử xuất kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(4,'DEMO-ACC-METRONOME','Máy đập nhịp cơ','Luyện tập','Nikko','Cái',15,650000.00,1050000.00,171,'Phụ kiện demo để kiểm thử xuất kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(5,'DEMO-ACC-HEATER','Ống sấy chống ẩm piano','Bảo quản','Dampp-Chaser','Cái',18,450000.00,850000.00,171,'Phụ kiện demo để kiểm thử xuất kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(6,'DEMO-ACC-CASTER','Chén kê chân đàn','Kê đàn','PianoBeauty','Bộ',25,280000.00,500000.00,171,'Phụ kiện demo để kiểm thử xuất kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(7,'DEMO-ACC-HEADPHONE','Tai nghe piano điện','Âm thanh','Roland','Cái',10,900000.00,1450000.00,171,'Phụ kiện demo để kiểm thử xuất kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(8,'DEMO-ACC-PEDAL','Bộ pedal piano điện ba chân','Pedal','Yamaha','Bộ',7,1300000.00,2100000.00,171,'Phụ kiện demo để kiểm thử xuất kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357');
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
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `brands`
--

LOCK TABLES `brands` WRITE;
/*!40000 ALTER TABLE `brands` DISABLE KEYS */;
INSERT INTO `brands` VALUES (1,'Yamaha','Thương hiệu Yamaha Nhật Bản',1,'2026-12-10 04:51:38.540959','2026-12-10 04:51:38.541065'),(2,'Kawai','Thương hiệu Kawai Nhật Bản',1,'2026-12-10 04:51:38.541146','2026-12-10 04:51:38.541147'),(3,'Steinway & Sons','Thương hiệu Steinway & Sons',1,'2026-12-10 04:51:38.541147','2026-12-10 04:51:38.541147');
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `businessauditentries`
--

LOCK TABLES `businessauditentries` WRITE;
/*!40000 ALTER TABLE `businessauditentries` DISABLE KEYS */;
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
  `final_total_amount` decimal(18,2) DEFAULT NULL,
  `shortage_resolution` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `shortage_deducted_amount` decimal(18,2) DEFAULT NULL,
  `exchange_rate` decimal(18,4) DEFAULT NULL,
  `receiving_record_id` bigint DEFAULT NULL,
  `receiving_code` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `compensation_status` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `compensation_note` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `receiving_record_json` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  PRIMARY KEY (`invoice_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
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
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `dispatchorders`
--

LOCK TABLES `dispatchorders` WRITE;
/*!40000 ALTER TABLE `dispatchorders` DISABLE KEYS */;
INSERT INTO `dispatchorders` VALUES (1,2,'Delivering','Paid',0.00,0,'2026-12-10 04:51:43.011233','2026-12-10 04:51:43.011233',NULL,NULL,NULL,NULL),(2,3,'Delivered','Paid',0.00,0,'2026-12-10 04:51:43.011233','2026-12-10 04:51:43.011233',NULL,NULL,NULL,NULL);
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
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `instrumentmodels`
--

LOCK TABLES `instrumentmodels` WRITE;
/*!40000 ALTER TABLE `instrumentmodels` DISABLE KEYS */;
INSERT INTO `instrumentmodels` VALUES (1,1,2,'U3','Yamaha U3 Upright Piano',1,'2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(2,1,2,'U1','Yamaha U1 Upright Piano',1,'2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(3,2,2,'K-300','Kawai K-300 Upright Piano',1,'2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(4,2,2,'K-500','Kawai K-500 Upright Piano',1,'2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(5,3,2,'K-132','Steinway & Sons K-132 Upright Piano',1,'2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357');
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
  `Year` int DEFAULT NULL,
  `Origin` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `Condition` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `WarrantyExpirationDate` date DEFAULT NULL,
  `PurchasePrice` decimal(18,2) NOT NULL,
  `CurrentCostPrice` decimal(18,2) NOT NULL,
  `CostBasisAdjustment` decimal(28,2) NOT NULL,
  `InstrumentPriceVersionId` bigint DEFAULT NULL,
  `IsSurplus` tinyint(1) NOT NULL,
  `IsUnrepairableReported` tinyint(1) NOT NULL,
  `ReceivedAt` datetime(6) DEFAULT NULL,
  `Status` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `LocationId` bigint DEFAULT NULL,
  `Notes` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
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
) ENGINE=InnoDB AUTO_INCREMENT=175 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `instruments`
--

LOCK TABLES `instruments` WRITE;
/*!40000 ALTER TABLE `instruments` DISABLE KEYS */;
INSERT INTO `instruments` VALUES (1,'PB-NEW-001',2,1,'U32023100001',2023,'Japan','New',NULL,79250000.00,79250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',1,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(2,'PB-NEW-002',2,2,'U12024100002',2024,'Japan','New',NULL,80500000.00,80500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',2,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(3,'PB-NEW-003',2,3,'K3002025100003',2025,'Japan','New',NULL,81750000.00,81750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',3,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(4,'PB-NEW-004',2,4,'K5002026100004',2026,'Japan','New',NULL,83000000.00,83000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',4,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(5,'PB-NEW-005',2,5,'K1322022100005',2022,'Japan','New',NULL,84250000.00,84250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',5,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(6,'PB-NEW-006',2,1,'U32023100006',2023,'Japan','New',NULL,85500000.00,85500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',6,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(7,'PB-NEW-007',2,2,'U12024100007',2024,'Japan','New',NULL,86750000.00,86750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',7,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(8,'PB-NEW-008',2,3,'K3002025100008',2025,'Japan','New',NULL,88000000.00,88000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',8,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(9,'PB-NEW-009',2,4,'K5002026100009',2026,'Japan','New',NULL,89250000.00,89250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',9,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(10,'PB-NEW-010',2,5,'K1322022100010',2022,'Japan','New',NULL,78000000.00,78000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',10,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(11,'PB-NEW-011',2,1,'U32023100011',2023,'Japan','New',NULL,79250000.00,79250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',11,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(12,'PB-NEW-012',2,2,'U12024100012',2024,'Japan','New',NULL,80500000.00,80500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',12,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(13,'PB-NEW-013',2,3,'K3002025100013',2025,'Japan','New',NULL,81750000.00,81750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',13,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(14,'PB-NEW-014',2,4,'K5002026100014',2026,'Japan','New',NULL,83000000.00,83000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',14,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(15,'PB-NEW-015',2,5,'K1322022100015',2022,'Japan','New',NULL,84250000.00,84250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',15,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(16,'PB-NEW-016',2,1,'U32023100016',2023,'Japan','New',NULL,85500000.00,85500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',16,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(17,'PB-NEW-017',2,2,'U12024100017',2024,'Japan','New',NULL,86750000.00,86750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',17,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(18,'PB-NEW-018',2,3,'K3002025100018',2025,'Japan','New',NULL,88000000.00,88000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',18,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(19,'PB-NEW-019',2,4,'K5002026100019',2026,'Japan','New',NULL,89250000.00,89250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',19,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(20,'PB-NEW-020',2,5,'K1322022100020',2022,'Japan','New',NULL,78000000.00,78000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',20,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(21,'PB-NEW-021',2,1,'U32023100021',2023,'Japan','New',NULL,79250000.00,79250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',21,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(22,'PB-NEW-022',2,2,'U12024100022',2024,'Japan','New',NULL,80500000.00,80500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',22,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(23,'PB-NEW-023',2,3,'K3002025100023',2025,'Japan','New',NULL,81750000.00,81750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',23,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(24,'PB-NEW-024',2,4,'K5002026100024',2026,'Japan','New',NULL,83000000.00,83000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',24,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(25,'PB-NEW-025',2,5,'K1322022100025',2022,'Japan','New',NULL,84250000.00,84250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',25,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(26,'PB-NEW-026',2,1,'U32023100026',2023,'Japan','New',NULL,85500000.00,85500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',26,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(27,'PB-NEW-027',2,2,'U12024100027',2024,'Japan','New',NULL,86750000.00,86750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',27,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(28,'PB-NEW-028',2,3,'K3002025100028',2025,'Japan','New',NULL,88000000.00,88000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',28,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(29,'PB-NEW-029',2,4,'K5002026100029',2026,'Japan','New',NULL,89250000.00,89250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',29,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(30,'PB-NEW-030',2,5,'K1322022100030',2022,'Japan','New',NULL,78000000.00,78000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',30,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(31,'PB-NEW-031',2,1,'U32023100031',2023,'Japan','New',NULL,79250000.00,79250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',31,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(32,'PB-NEW-032',2,2,'U12024100032',2024,'Japan','New',NULL,80500000.00,80500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',32,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(33,'PB-NEW-033',2,3,'K3002025100033',2025,'Japan','New',NULL,81750000.00,81750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',33,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(34,'PB-NEW-034',2,4,'K5002026100034',2026,'Japan','New',NULL,83000000.00,83000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',34,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(35,'PB-NEW-035',2,5,'K1322022100035',2022,'Japan','New',NULL,84250000.00,84250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',35,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(36,'PB-NEW-036',2,1,'U32023100036',2023,'Japan','New',NULL,85500000.00,85500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',36,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(37,'PB-NEW-037',2,2,'U12024100037',2024,'Japan','New',NULL,86750000.00,86750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',37,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(38,'PB-NEW-038',2,3,'K3002025100038',2025,'Japan','New',NULL,88000000.00,88000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',38,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(39,'PB-NEW-039',2,4,'K5002026100039',2026,'Japan','New',NULL,89250000.00,89250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',39,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(40,'PB-NEW-040',2,5,'K1322022100040',2022,'Japan','New',NULL,78000000.00,78000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',40,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(41,'PB-NEW-041',2,1,'U32023100041',2023,'Japan','New',NULL,79250000.00,79250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',41,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(42,'PB-NEW-042',2,2,'U12024100042',2024,'Japan','New',NULL,80500000.00,80500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',42,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(43,'PB-NEW-043',2,3,'K3002025100043',2025,'Japan','New',NULL,81750000.00,81750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',43,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(44,'PB-NEW-044',2,4,'K5002026100044',2026,'Japan','New',NULL,83000000.00,83000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',44,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(45,'PB-NEW-045',2,5,'K1322022100045',2022,'Japan','New',NULL,84250000.00,84250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',45,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(46,'PB-NEW-046',2,1,'U32023100046',2023,'Japan','New',NULL,85500000.00,85500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',46,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(47,'PB-NEW-047',2,2,'U12024100047',2024,'Japan','New',NULL,86750000.00,86750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',47,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(48,'PB-NEW-048',2,3,'K3002025100048',2025,'Japan','New',NULL,88000000.00,88000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',48,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(49,'PB-NEW-049',2,4,'K5002026100049',2026,'Japan','New',NULL,89250000.00,89250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',49,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(50,'PB-NEW-050',2,5,'K1322022100050',2022,'Japan','New',NULL,78000000.00,78000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',50,'Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(51,'PB-USED-001',2,1,'U32006200001',2006,'Japan','Used',NULL,39250000.00,39250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',51,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(52,'PB-USED-002',2,2,'U12007200002',2007,'Japan','Used',NULL,40500000.00,40500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',52,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(53,'PB-USED-003',2,3,'K3002008200003',2008,'Japan','Used',NULL,41750000.00,41750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',53,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(54,'PB-USED-004',2,4,'K5002009200004',2009,'Japan','Used',NULL,43000000.00,43000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',54,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(55,'PB-USED-005',2,5,'K1322010200005',2010,'Japan','Used',NULL,44250000.00,44250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',55,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(56,'PB-USED-006',2,1,'U32011200006',2011,'Japan','Used',NULL,45500000.00,45500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',56,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(57,'PB-USED-007',2,2,'U12012200007',2012,'Japan','Used',NULL,46750000.00,46750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',57,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(58,'PB-USED-008',2,3,'K3002013200008',2013,'Japan','Used',NULL,48000000.00,48000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',58,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(59,'PB-USED-009',2,4,'K5002014200009',2014,'Japan','Used',NULL,49250000.00,49250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',59,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(60,'PB-USED-010',2,5,'K1322015200010',2015,'Japan','Used',NULL,38000000.00,38000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',60,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(61,'PB-USED-011',2,1,'U32016200011',2016,'Japan','Used',NULL,39250000.00,39250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',61,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(62,'PB-USED-012',2,2,'U12017200012',2017,'Japan','Used',NULL,40500000.00,40500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',62,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(63,'PB-USED-013',2,3,'K3002018200013',2018,'Japan','Used',NULL,41750000.00,41750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',63,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(64,'PB-USED-014',2,4,'K5002019200014',2019,'Japan','Used',NULL,43000000.00,43000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',64,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(65,'PB-USED-015',2,5,'K1322020200015',2020,'Japan','Used',NULL,44250000.00,44250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',65,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(66,'PB-USED-016',2,1,'U32021200016',2021,'Japan','Used',NULL,45500000.00,45500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',66,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(67,'PB-USED-017',2,2,'U12022200017',2022,'Japan','Used',NULL,46750000.00,46750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',67,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(68,'PB-USED-018',2,3,'K3002005200018',2005,'Japan','Used',NULL,48000000.00,48000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',68,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(69,'PB-USED-019',2,4,'K5002006200019',2006,'Japan','Used',NULL,49250000.00,49250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',69,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(70,'PB-USED-020',2,5,'K1322007200020',2007,'Japan','Used',NULL,38000000.00,38000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',70,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(71,'PB-USED-021',2,1,'U32008200021',2008,'Japan','Used',NULL,39250000.00,39250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',71,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(72,'PB-USED-022',2,2,'U12009200022',2009,'Japan','Used',NULL,40500000.00,40500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',72,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(73,'PB-USED-023',2,3,'K3002010200023',2010,'Japan','Used',NULL,41750000.00,41750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',73,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(74,'PB-USED-024',2,4,'K5002011200024',2011,'Japan','Used',NULL,43000000.00,43000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',74,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(75,'PB-USED-025',2,5,'K1322012200025',2012,'Japan','Used',NULL,44250000.00,44250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',75,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(76,'PB-USED-026',2,1,'U32013200026',2013,'Japan','Used',NULL,45500000.00,45500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',76,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(77,'PB-USED-027',2,2,'U12014200027',2014,'Japan','Used',NULL,46750000.00,46750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',77,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(78,'PB-USED-028',2,3,'K3002015200028',2015,'Japan','Used',NULL,48000000.00,48000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',78,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(79,'PB-USED-029',2,4,'K5002016200029',2016,'Japan','Used',NULL,49250000.00,49250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',79,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(80,'PB-USED-030',2,5,'K1322017200030',2017,'Japan','Used',NULL,38000000.00,38000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',80,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(81,'PB-USED-031',2,1,'U32018200031',2018,'Japan','Used',NULL,39250000.00,39250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',81,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(82,'PB-USED-032',2,2,'U12019200032',2019,'Japan','Used',NULL,40500000.00,40500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',82,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(83,'PB-USED-033',2,3,'K3002020200033',2020,'Japan','Used',NULL,41750000.00,41750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',83,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(84,'PB-USED-034',2,4,'K5002021200034',2021,'Japan','Used',NULL,43000000.00,43000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',84,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(85,'PB-USED-035',2,5,'K1322022200035',2022,'Japan','Used',NULL,44250000.00,44250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',85,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(86,'PB-USED-036',2,1,'U32005200036',2005,'Japan','Used',NULL,45500000.00,45500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',86,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(87,'PB-USED-037',2,2,'U12006200037',2006,'Japan','Used',NULL,46750000.00,46750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',87,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(88,'PB-USED-038',2,3,'K3002007200038',2007,'Japan','Used',NULL,48000000.00,48000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',88,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(89,'PB-USED-039',2,4,'K5002008200039',2008,'Japan','Used',NULL,49250000.00,49250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',89,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(90,'PB-USED-040',2,5,'K1322009200040',2009,'Japan','Used',NULL,38000000.00,38000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',90,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(91,'PB-USED-041',2,1,'U32010200041',2010,'Japan','Used',NULL,39250000.00,39250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',91,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(92,'PB-USED-042',2,2,'U12011200042',2011,'Japan','Used',NULL,40500000.00,40500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',92,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(93,'PB-USED-043',2,3,'K3002012200043',2012,'Japan','Used',NULL,41750000.00,41750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',93,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(94,'PB-USED-044',2,4,'K5002013200044',2013,'Japan','Used',NULL,43000000.00,43000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',94,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(95,'PB-USED-045',2,5,'K1322014200045',2014,'Japan','Used',NULL,44250000.00,44250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',95,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(96,'PB-USED-046',2,1,'U32015200046',2015,'Japan','Used',NULL,45500000.00,45500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',96,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(97,'PB-USED-047',2,2,'U12016200047',2016,'Japan','Used',NULL,46750000.00,46750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',97,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(98,'PB-USED-048',2,3,'K3002017200048',2017,'Japan','Used',NULL,48000000.00,48000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',98,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(99,'PB-USED-049',2,4,'K5002018200049',2018,'Japan','Used',NULL,49250000.00,49250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',99,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(100,'PB-USED-050',2,5,'K1322019200050',2019,'Japan','Used',NULL,38000000.00,38000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Available',100,'Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(101,'PB-REPAIRED-001',2,1,'U31996300001',1996,'Japan','Repaired',NULL,46250000.00,46250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',101,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(102,'PB-REPAIRED-002',2,2,'U11997300002',1997,'Japan','Repaired',NULL,47500000.00,47500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',102,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(103,'PB-REPAIRED-003',2,3,'K3001998300003',1998,'Japan','Repaired',NULL,48750000.00,48750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',103,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(104,'PB-REPAIRED-004',2,4,'K5001999300004',1999,'Japan','Repaired',NULL,50000000.00,50000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',104,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(105,'PB-REPAIRED-005',2,5,'K1322000300005',2000,'Japan','Repaired',NULL,51250000.00,51250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',105,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(106,'PB-REPAIRED-006',2,1,'U32001300006',2001,'Japan','Repaired',NULL,52500000.00,52500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',106,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(107,'PB-REPAIRED-007',2,2,'U12002300007',2002,'Japan','Repaired',NULL,53750000.00,53750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',107,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(108,'PB-REPAIRED-008',2,3,'K3002003300008',2003,'Japan','Repaired',NULL,55000000.00,55000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',108,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(109,'PB-REPAIRED-009',2,4,'K5002004300009',2004,'Japan','Repaired',NULL,56250000.00,56250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',109,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(110,'PB-REPAIRED-010',2,5,'K1322005300010',2005,'Japan','Repaired',NULL,45000000.00,45000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',110,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(111,'PB-REPAIRED-011',2,1,'U32006300011',2006,'Japan','Repaired',NULL,46250000.00,46250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',111,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(112,'PB-REPAIRED-012',2,2,'U12007300012',2007,'Japan','Repaired',NULL,47500000.00,47500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',112,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(113,'PB-REPAIRED-013',2,3,'K3002008300013',2008,'Japan','Repaired',NULL,48750000.00,48750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',113,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(114,'PB-REPAIRED-014',2,4,'K5002009300014',2009,'Japan','Repaired',NULL,50000000.00,50000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',114,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(115,'PB-REPAIRED-015',2,5,'K1322010300015',2010,'Japan','Repaired',NULL,51250000.00,51250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',115,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(116,'PB-REPAIRED-016',2,1,'U32011300016',2011,'Japan','Repaired',NULL,52500000.00,52500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',116,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(117,'PB-REPAIRED-017',2,2,'U12012300017',2012,'Japan','Repaired',NULL,53750000.00,53750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',117,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(118,'PB-REPAIRED-018',2,3,'K3002013300018',2013,'Japan','Repaired',NULL,55000000.00,55000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',118,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(119,'PB-REPAIRED-019',2,4,'K5002014300019',2014,'Japan','Repaired',NULL,56250000.00,56250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',119,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(120,'PB-REPAIRED-020',2,5,'K1322015300020',2015,'Japan','Repaired',NULL,45000000.00,45000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',120,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(121,'PB-REPAIRED-021',2,1,'U32016300021',2016,'Japan','Repaired',NULL,46250000.00,46250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',121,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(122,'PB-REPAIRED-022',2,2,'U12017300022',2017,'Japan','Repaired',NULL,47500000.00,47500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',122,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(123,'PB-REPAIRED-023',2,3,'K3002018300023',2018,'Japan','Repaired',NULL,48750000.00,48750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',123,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(124,'PB-REPAIRED-024',2,4,'K5002019300024',2019,'Japan','Repaired',NULL,50000000.00,50000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',124,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(125,'PB-REPAIRED-025',2,5,'K1322020300025',2020,'Japan','Repaired',NULL,51250000.00,51250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',125,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(126,'PB-REPAIRED-026',2,1,'U31995300026',1995,'Japan','Repaired',NULL,52500000.00,52500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',126,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(127,'PB-REPAIRED-027',2,2,'U11996300027',1996,'Japan','Repaired',NULL,53750000.00,53750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',127,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(128,'PB-REPAIRED-028',2,3,'K3001997300028',1997,'Japan','Repaired',NULL,55000000.00,55000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',128,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(129,'PB-REPAIRED-029',2,4,'K5001998300029',1998,'Japan','Repaired',NULL,56250000.00,56250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',129,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(130,'PB-REPAIRED-030',2,5,'K1321999300030',1999,'Japan','Repaired',NULL,45000000.00,45000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',130,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(131,'PB-REPAIRED-031',2,1,'U32000300031',2000,'Japan','Repaired',NULL,46250000.00,46250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',131,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(132,'PB-REPAIRED-032',2,2,'U12001300032',2001,'Japan','Repaired',NULL,47500000.00,47500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',132,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(133,'PB-REPAIRED-033',2,3,'K3002002300033',2002,'Japan','Repaired',NULL,48750000.00,48750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',133,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(134,'PB-REPAIRED-034',2,4,'K5002003300034',2003,'Japan','Repaired',NULL,50000000.00,50000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',134,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(135,'PB-REPAIRED-035',2,5,'K1322004300035',2004,'Japan','Repaired',NULL,51250000.00,51250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',135,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(136,'PB-REPAIRED-036',2,1,'U32005300036',2005,'Japan','Repaired',NULL,52500000.00,52500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',136,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(137,'PB-REPAIRED-037',2,2,'U12006300037',2006,'Japan','Repaired',NULL,53750000.00,53750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',137,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(138,'PB-REPAIRED-038',2,3,'K3002007300038',2007,'Japan','Repaired',NULL,55000000.00,55000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',138,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(139,'PB-REPAIRED-039',2,4,'K5002008300039',2008,'Japan','Repaired',NULL,56250000.00,56250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',139,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(140,'PB-REPAIRED-040',2,5,'K1322009300040',2009,'Japan','Repaired',NULL,45000000.00,45000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',140,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(141,'PB-REPAIRED-041',2,1,'U32010300041',2010,'Japan','Repaired',NULL,46250000.00,46250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',141,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(142,'PB-REPAIRED-042',2,2,'U12011300042',2011,'Japan','Repaired',NULL,47500000.00,47500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',142,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(143,'PB-REPAIRED-043',2,3,'K3002012300043',2012,'Japan','Repaired',NULL,48750000.00,48750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',143,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(144,'PB-REPAIRED-044',2,4,'K5002013300044',2013,'Japan','Repaired',NULL,50000000.00,50000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',144,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(145,'PB-REPAIRED-045',2,5,'K1322014300045',2014,'Japan','Repaired',NULL,51250000.00,51250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',145,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(146,'PB-REPAIRED-046',2,1,'U32015300046',2015,'Japan','Repaired',NULL,52500000.00,52500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',146,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(147,'PB-REPAIRED-047',2,2,'U12016300047',2016,'Japan','Repaired',NULL,53750000.00,53750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',147,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(148,'PB-REPAIRED-048',2,3,'K3002017300048',2017,'Japan','Repaired',NULL,55000000.00,55000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',148,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(149,'PB-REPAIRED-049',2,4,'K5002018300049',2018,'Japan','Repaired',NULL,56250000.00,56250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',149,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(150,'PB-REPAIRED-050',2,5,'K1322019300050',2019,'Japan','Repaired',NULL,45000000.00,45000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','Repaired',150,'Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(151,'PB-UNREPAIRABLE-001',2,1,'U31981400001',1981,'Japan','Unrepairable',NULL,19250000.00,19250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','PendingDisposal',151,'Đàn hư hỏng nặng, chờ xử lý thanh lý','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(152,'PB-UNREPAIRABLE-002',2,2,'U11982400002',1982,'Japan','Unrepairable',NULL,20500000.00,20500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','PendingDisposal',152,'Đàn hư hỏng nặng, chờ xử lý thanh lý','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(153,'PB-UNREPAIRABLE-003',2,3,'K3001983400003',1983,'Japan','Unrepairable',NULL,21750000.00,21750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','PendingDisposal',153,'Đàn hư hỏng nặng, chờ xử lý thanh lý','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(154,'PB-UNREPAIRABLE-004',2,4,'K5001984400004',1984,'Japan','Unrepairable',NULL,23000000.00,23000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','PendingDisposal',154,'Đàn hư hỏng nặng, chờ xử lý thanh lý','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(155,'PB-UNREPAIRABLE-005',2,5,'K1321985400005',1985,'Japan','Unrepairable',NULL,24250000.00,24250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','PendingDisposal',155,'Đàn hư hỏng nặng, chờ xử lý thanh lý','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(156,'PB-UNREPAIRABLE-006',2,1,'U31986400006',1986,'Japan','Unrepairable',NULL,25500000.00,25500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','PendingDisposal',156,'Đàn hư hỏng nặng, chờ xử lý thanh lý','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(157,'PB-UNREPAIRABLE-007',2,2,'U11987400007',1987,'Japan','Unrepairable',NULL,26750000.00,26750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','PendingDisposal',157,'Đàn hư hỏng nặng, chờ xử lý thanh lý','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(158,'PB-UNREPAIRABLE-008',2,3,'K3001988400008',1988,'Japan','Unrepairable',NULL,28000000.00,28000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','PendingDisposal',158,'Đàn hư hỏng nặng, chờ xử lý thanh lý','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(159,'PB-UNREPAIRABLE-009',2,4,'K5001989400009',1989,'Japan','Unrepairable',NULL,29250000.00,29250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','PendingDisposal',159,'Đàn hư hỏng nặng, chờ xử lý thanh lý','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(160,'PB-UNREPAIRABLE-010',2,5,'K1321990400010',1990,'Japan','Unrepairable',NULL,18000000.00,18000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','PendingDisposal',160,'Đàn hư hỏng nặng, chờ xử lý thanh lý','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(161,'PB-UNREPAIRABLE-011',2,1,'U31991400011',1991,'Japan','Unrepairable',NULL,19250000.00,19250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','PendingDisposal',161,'Đàn hư hỏng nặng, chờ xử lý thanh lý','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(162,'PB-UNREPAIRABLE-012',2,2,'U11992400012',1992,'Japan','Unrepairable',NULL,20500000.00,20500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','PendingDisposal',162,'Đàn hư hỏng nặng, chờ xử lý thanh lý','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(163,'PB-UNREPAIRABLE-013',2,3,'K3001993400013',1993,'Japan','Unrepairable',NULL,21750000.00,21750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','PendingDisposal',163,'Đàn hư hỏng nặng, chờ xử lý thanh lý','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(164,'PB-UNREPAIRABLE-014',2,4,'K5001994400014',1994,'Japan','Unrepairable',NULL,23000000.00,23000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','PendingDisposal',164,'Đàn hư hỏng nặng, chờ xử lý thanh lý','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(165,'PB-UNREPAIRABLE-015',2,5,'K1321995400015',1995,'Japan','Unrepairable',NULL,24250000.00,24250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','PendingDisposal',165,'Đàn hư hỏng nặng, chờ xử lý thanh lý','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(166,'PB-UNREPAIRABLE-016',2,1,'U31996400016',1996,'Japan','Unrepairable',NULL,25500000.00,25500000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','PendingDisposal',166,'Đàn hư hỏng nặng, chờ xử lý thanh lý','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(167,'PB-UNREPAIRABLE-017',2,2,'U11997400017',1997,'Japan','Unrepairable',NULL,26750000.00,26750000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','PendingDisposal',167,'Đàn hư hỏng nặng, chờ xử lý thanh lý','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(168,'PB-UNREPAIRABLE-018',2,3,'K3001998400018',1998,'Japan','Unrepairable',NULL,28000000.00,28000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','PendingDisposal',168,'Đàn hư hỏng nặng, chờ xử lý thanh lý','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(169,'PB-UNREPAIRABLE-019',2,4,'K5001999400019',1999,'Japan','Unrepairable',NULL,29250000.00,29250000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','PendingDisposal',169,'Đàn hư hỏng nặng, chờ xử lý thanh lý','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(170,'PB-UNREPAIRABLE-020',2,5,'K1322000400020',2000,'Japan','Unrepairable',NULL,18000000.00,18000000.00,0.00,NULL,0,0,'2026-06-10 04:51:38.623357','PendingDisposal',170,'Đàn hư hỏng nặng, chờ xử lý thanh lý','2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(171,'E2E-OWNER',2,1,'E2E-OWNER',NULL,NULL,'Used',NULL,0.00,0.00,0.00,NULL,0,0,NULL,'Under-repair',1,NULL,'2026-12-10 04:51:43.011233','2026-12-10 04:51:43.011233'),(172,'E2E-OUTBOUND',2,1,'E2E-OUTBOUND',NULL,NULL,'Used',NULL,0.00,0.00,0.00,NULL,0,0,NULL,'Under-repair',1,NULL,'2026-12-10 04:51:43.011233','2026-12-10 04:51:43.011233'),(173,'E2E-ONSITE',2,1,'E2E-ONSITE',NULL,NULL,'Used',NULL,0.00,0.00,0.00,NULL,0,0,NULL,'Dispatching',1,NULL,'2026-12-10 04:51:43.011233','2026-12-10 04:51:43.011233'),(174,'E2E-WARRANTY',2,1,'E2E-WARRANTY',NULL,NULL,'Used','2027-12-10',0.00,0.00,0.00,NULL,0,0,NULL,'Sold',1,NULL,'2026-12-10 04:51:43.011233','2026-12-10 04:51:43.011233');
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
  `Condition` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `SellingPrice` decimal(18,2) NOT NULL,
  `Revision` int NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  `ConfiguredBy` bigint NOT NULL,
  PRIMARY KEY (`InstrumentSellingPriceGroupId`),
  UNIQUE KEY `IX_InstrumentSellingPriceGroups_ModelId_Condition` (`ModelId`,`Condition`),
  KEY `IX_InstrumentSellingPriceGroups_ConfiguredBy` (`ConfiguredBy`),
  CONSTRAINT `FK_InstrumentSellingPriceGroups_InstrumentModels_ModelId` FOREIGN KEY (`ModelId`) REFERENCES `instrumentmodels` (`ModelId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_InstrumentSellingPriceGroups_Users_ConfiguredBy` FOREIGN KEY (`ConfiguredBy`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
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
INSERT INTO `instrumentsellingpriceoverrides` VALUES (1,99500000.00,0,'2026-12-10 04:51:38.623357',1),(2,101000000.00,0,'2026-12-10 04:51:38.623357',1),(3,102500000.00,0,'2026-12-10 04:51:38.623357',1),(4,104000000.00,0,'2026-12-10 04:51:38.623357',1),(5,105500000.00,0,'2026-12-10 04:51:38.623357',1),(6,107000000.00,0,'2026-12-10 04:51:38.623357',1),(7,108500000.00,0,'2026-12-10 04:51:38.623357',1),(8,110000000.00,0,'2026-12-10 04:51:38.623357',1),(9,111500000.00,0,'2026-12-10 04:51:38.623357',1),(10,98000000.00,0,'2026-12-10 04:51:38.623357',1),(11,99500000.00,0,'2026-12-10 04:51:38.623357',1),(12,101000000.00,0,'2026-12-10 04:51:38.623357',1),(13,102500000.00,0,'2026-12-10 04:51:38.623357',1),(14,104000000.00,0,'2026-12-10 04:51:38.623357',1),(15,105500000.00,0,'2026-12-10 04:51:38.623357',1),(16,107000000.00,0,'2026-12-10 04:51:38.623357',1),(17,108500000.00,0,'2026-12-10 04:51:38.623357',1),(18,110000000.00,0,'2026-12-10 04:51:38.623357',1),(19,111500000.00,0,'2026-12-10 04:51:38.623357',1),(20,98000000.00,0,'2026-12-10 04:51:38.623357',1),(21,99500000.00,0,'2026-12-10 04:51:38.623357',1),(22,101000000.00,0,'2026-12-10 04:51:38.623357',1),(23,102500000.00,0,'2026-12-10 04:51:38.623357',1),(24,104000000.00,0,'2026-12-10 04:51:38.623357',1),(25,105500000.00,0,'2026-12-10 04:51:38.623357',1),(26,107000000.00,0,'2026-12-10 04:51:38.623357',1),(27,108500000.00,0,'2026-12-10 04:51:38.623357',1),(28,110000000.00,0,'2026-12-10 04:51:38.623357',1),(29,111500000.00,0,'2026-12-10 04:51:38.623357',1),(30,98000000.00,0,'2026-12-10 04:51:38.623357',1),(31,99500000.00,0,'2026-12-10 04:51:38.623357',1),(32,101000000.00,0,'2026-12-10 04:51:38.623357',1),(33,102500000.00,0,'2026-12-10 04:51:38.623357',1),(34,104000000.00,0,'2026-12-10 04:51:38.623357',1),(35,105500000.00,0,'2026-12-10 04:51:38.623357',1),(36,107000000.00,0,'2026-12-10 04:51:38.623357',1),(37,108500000.00,0,'2026-12-10 04:51:38.623357',1),(38,110000000.00,0,'2026-12-10 04:51:38.623357',1),(39,111500000.00,0,'2026-12-10 04:51:38.623357',1),(40,98000000.00,0,'2026-12-10 04:51:38.623357',1),(41,99500000.00,0,'2026-12-10 04:51:38.623357',1),(42,101000000.00,0,'2026-12-10 04:51:38.623357',1),(43,102500000.00,0,'2026-12-10 04:51:38.623357',1),(44,104000000.00,0,'2026-12-10 04:51:38.623357',1),(45,105500000.00,0,'2026-12-10 04:51:38.623357',1),(46,107000000.00,0,'2026-12-10 04:51:38.623357',1),(47,108500000.00,0,'2026-12-10 04:51:38.623357',1),(48,110000000.00,0,'2026-12-10 04:51:38.623357',1),(49,111500000.00,0,'2026-12-10 04:51:38.623357',1),(50,98000000.00,0,'2026-12-10 04:51:38.623357',1),(51,56500000.00,0,'2026-12-10 04:51:38.623357',1),(52,58000000.00,0,'2026-12-10 04:51:38.623357',1),(53,59500000.00,0,'2026-12-10 04:51:38.623357',1),(54,61000000.00,0,'2026-12-10 04:51:38.623357',1),(55,62500000.00,0,'2026-12-10 04:51:38.623357',1),(56,64000000.00,0,'2026-12-10 04:51:38.623357',1),(57,65500000.00,0,'2026-12-10 04:51:38.623357',1),(58,67000000.00,0,'2026-12-10 04:51:38.623357',1),(59,68500000.00,0,'2026-12-10 04:51:38.623357',1),(60,55000000.00,0,'2026-12-10 04:51:38.623357',1),(61,56500000.00,0,'2026-12-10 04:51:38.623357',1),(62,58000000.00,0,'2026-12-10 04:51:38.623357',1),(63,59500000.00,0,'2026-12-10 04:51:38.623357',1),(64,61000000.00,0,'2026-12-10 04:51:38.623357',1),(65,62500000.00,0,'2026-12-10 04:51:38.623357',1),(66,64000000.00,0,'2026-12-10 04:51:38.623357',1),(67,65500000.00,0,'2026-12-10 04:51:38.623357',1),(68,67000000.00,0,'2026-12-10 04:51:38.623357',1),(69,68500000.00,0,'2026-12-10 04:51:38.623357',1),(70,55000000.00,0,'2026-12-10 04:51:38.623357',1),(71,56500000.00,0,'2026-12-10 04:51:38.623357',1),(72,58000000.00,0,'2026-12-10 04:51:38.623357',1),(73,59500000.00,0,'2026-12-10 04:51:38.623357',1),(74,61000000.00,0,'2026-12-10 04:51:38.623357',1),(75,62500000.00,0,'2026-12-10 04:51:38.623357',1),(76,64000000.00,0,'2026-12-10 04:51:38.623357',1),(77,65500000.00,0,'2026-12-10 04:51:38.623357',1),(78,67000000.00,0,'2026-12-10 04:51:38.623357',1),(79,68500000.00,0,'2026-12-10 04:51:38.623357',1),(80,55000000.00,0,'2026-12-10 04:51:38.623357',1),(81,56500000.00,0,'2026-12-10 04:51:38.623357',1),(82,58000000.00,0,'2026-12-10 04:51:38.623357',1),(83,59500000.00,0,'2026-12-10 04:51:38.623357',1),(84,61000000.00,0,'2026-12-10 04:51:38.623357',1),(85,62500000.00,0,'2026-12-10 04:51:38.623357',1),(86,64000000.00,0,'2026-12-10 04:51:38.623357',1),(87,65500000.00,0,'2026-12-10 04:51:38.623357',1),(88,67000000.00,0,'2026-12-10 04:51:38.623357',1),(89,68500000.00,0,'2026-12-10 04:51:38.623357',1),(90,55000000.00,0,'2026-12-10 04:51:38.623357',1),(91,56500000.00,0,'2026-12-10 04:51:38.623357',1),(92,58000000.00,0,'2026-12-10 04:51:38.623357',1),(93,59500000.00,0,'2026-12-10 04:51:38.623357',1),(94,61000000.00,0,'2026-12-10 04:51:38.623357',1),(95,62500000.00,0,'2026-12-10 04:51:38.623357',1),(96,64000000.00,0,'2026-12-10 04:51:38.623357',1),(97,65500000.00,0,'2026-12-10 04:51:38.623357',1),(98,67000000.00,0,'2026-12-10 04:51:38.623357',1),(99,68500000.00,0,'2026-12-10 04:51:38.623357',1),(100,55000000.00,0,'2026-12-10 04:51:38.623357',1),(101,67500000.00,0,'2026-12-10 04:51:38.623357',1),(102,69000000.00,0,'2026-12-10 04:51:38.623357',1),(103,70500000.00,0,'2026-12-10 04:51:38.623357',1),(104,72000000.00,0,'2026-12-10 04:51:38.623357',1),(105,73500000.00,0,'2026-12-10 04:51:38.623357',1),(106,75000000.00,0,'2026-12-10 04:51:38.623357',1),(107,76500000.00,0,'2026-12-10 04:51:38.623357',1),(108,78000000.00,0,'2026-12-10 04:51:38.623357',1),(109,79500000.00,0,'2026-12-10 04:51:38.623357',1),(110,66000000.00,0,'2026-12-10 04:51:38.623357',1),(111,67500000.00,0,'2026-12-10 04:51:38.623357',1),(112,69000000.00,0,'2026-12-10 04:51:38.623357',1),(113,70500000.00,0,'2026-12-10 04:51:38.623357',1),(114,72000000.00,0,'2026-12-10 04:51:38.623357',1),(115,73500000.00,0,'2026-12-10 04:51:38.623357',1),(116,75000000.00,0,'2026-12-10 04:51:38.623357',1),(117,76500000.00,0,'2026-12-10 04:51:38.623357',1),(118,78000000.00,0,'2026-12-10 04:51:38.623357',1),(119,79500000.00,0,'2026-12-10 04:51:38.623357',1),(120,66000000.00,0,'2026-12-10 04:51:38.623357',1),(121,67500000.00,0,'2026-12-10 04:51:38.623357',1),(122,69000000.00,0,'2026-12-10 04:51:38.623357',1),(123,70500000.00,0,'2026-12-10 04:51:38.623357',1),(124,72000000.00,0,'2026-12-10 04:51:38.623357',1),(125,73500000.00,0,'2026-12-10 04:51:38.623357',1),(126,75000000.00,0,'2026-12-10 04:51:38.623357',1),(127,76500000.00,0,'2026-12-10 04:51:38.623357',1),(128,78000000.00,0,'2026-12-10 04:51:38.623357',1),(129,79500000.00,0,'2026-12-10 04:51:38.623357',1),(130,66000000.00,0,'2026-12-10 04:51:38.623357',1),(131,67500000.00,0,'2026-12-10 04:51:38.623357',1),(132,69000000.00,0,'2026-12-10 04:51:38.623357',1),(133,70500000.00,0,'2026-12-10 04:51:38.623357',1),(134,72000000.00,0,'2026-12-10 04:51:38.623357',1),(135,73500000.00,0,'2026-12-10 04:51:38.623357',1),(136,75000000.00,0,'2026-12-10 04:51:38.623357',1),(137,76500000.00,0,'2026-12-10 04:51:38.623357',1),(138,78000000.00,0,'2026-12-10 04:51:38.623357',1),(139,79500000.00,0,'2026-12-10 04:51:38.623357',1),(140,66000000.00,0,'2026-12-10 04:51:38.623357',1),(141,67500000.00,0,'2026-12-10 04:51:38.623357',1),(142,69000000.00,0,'2026-12-10 04:51:38.623357',1),(143,70500000.00,0,'2026-12-10 04:51:38.623357',1),(144,72000000.00,0,'2026-12-10 04:51:38.623357',1),(145,73500000.00,0,'2026-12-10 04:51:38.623357',1),(146,75000000.00,0,'2026-12-10 04:51:38.623357',1),(147,76500000.00,0,'2026-12-10 04:51:38.623357',1),(148,78000000.00,0,'2026-12-10 04:51:38.623357',1),(149,79500000.00,0,'2026-12-10 04:51:38.623357',1),(150,66000000.00,0,'2026-12-10 04:51:38.623357',1);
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
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `instrumenttypes`
--

LOCK TABLES `instrumenttypes` WRITE;
/*!40000 ALTER TABLE `instrumenttypes` DISABLE KEYS */;
INSERT INTO `instrumenttypes` VALUES (1,'Grand Piano','Đàn Grand Piano (Đại dương cầm)',1,'2026-12-10 04:51:38.458923','2026-12-10 04:51:38.458968'),(2,'Upright Piano','Đàn Upright Piano (Đàn đứng)',1,'2026-12-10 04:51:38.459011','2026-12-10 04:51:38.459011'),(3,'Digital Piano','Đàn Piano điện',1,'2026-12-10 04:51:38.459011','2026-12-10 04:51:38.459011');
/*!40000 ALTER TABLE `instrumenttypes` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `inventory_audit_stock_applications`
--

DROP TABLE IF EXISTS `inventory_audit_stock_applications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `inventory_audit_stock_applications` (
  `report_id` varchar(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `task_id` varchar(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `applied_by` bigint NOT NULL,
  `applied_at` datetime(6) NOT NULL,
  `changes_json` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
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
  `task_id` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `title` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `staff_id` bigint NOT NULL,
  `created_by_id` bigint NOT NULL,
  `status` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `deadline` datetime(6) NOT NULL,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `task_json` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `reports_json` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  PRIMARY KEY (`task_id`),
  KEY `ix_audit_task_creator` (`created_by_id`),
  KEY `ix_audit_task_staff_status` (`staff_id`,`status`),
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `inventorytransactions`
--

LOCK TABLES `inventorytransactions` WRITE;
/*!40000 ALTER TABLE `inventorytransactions` DISABLE KEYS */;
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
-- Table structure for table `operational_states`
--

DROP TABLE IF EXISTS `operational_states`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `operational_states` (
  `state_key` varchar(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `payload_json` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `revision` bigint NOT NULL,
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
-- Table structure for table `orderhandoveritems`
--

DROP TABLE IF EXISTS `orderhandoveritems`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `orderhandoveritems` (
  `OrderHandoverItemId` bigint NOT NULL AUTO_INCREMENT,
  `OrderHandoverId` bigint NOT NULL,
  `InstrumentId` bigint DEFAULT NULL,
  `AccessoryId` bigint DEFAULT NULL,
  `Quantity` int NOT NULL DEFAULT '1',
  `SalePrice` decimal(18,2) DEFAULT NULL,
  `Notes` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  PRIMARY KEY (`OrderHandoverItemId`),
  KEY `IX_orderhandoveritems_AccessoryId` (`AccessoryId`),
  KEY `IX_orderhandoveritems_InstrumentId` (`InstrumentId`),
  KEY `IX_orderhandoveritems_OrderHandoverId` (`OrderHandoverId`),
  CONSTRAINT `FK_orderhandoveritems_accessories_AccessoryId` FOREIGN KEY (`AccessoryId`) REFERENCES `accessories` (`AccessoryId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_orderhandoveritems_Instruments_InstrumentId` FOREIGN KEY (`InstrumentId`) REFERENCES `instruments` (`InstrumentId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_orderhandoveritems_orderhandovers_OrderHandoverId` FOREIGN KEY (`OrderHandoverId`) REFERENCES `orderhandovers` (`OrderHandoverId`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `orderhandoveritems`
--

LOCK TABLES `orderhandoveritems` WRITE;
/*!40000 ALTER TABLE `orderhandoveritems` DISABLE KEYS */;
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
  `HandoverCode` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `SaleStaffId` bigint NOT NULL,
  `CustomerName` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `CustomerPhone` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `DeliveryAddress` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `SalesChannel` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ExpectedDeliveryDate` datetime(6) DEFAULT NULL,
  `Status` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Notes` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `OutboundOrderId` bigint DEFAULT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`OrderHandoverId`),
  UNIQUE KEY `IX_orderhandovers_HandoverCode` (`HandoverCode`),
  KEY `IX_orderhandovers_OutboundOrderId` (`OutboundOrderId`),
  KEY `IX_orderhandovers_SaleStaffId` (`SaleStaffId`),
  KEY `IX_orderhandovers_Status` (`Status`),
  CONSTRAINT `FK_orderhandovers_OutboundOrders_OutboundOrderId` FOREIGN KEY (`OutboundOrderId`) REFERENCES `outboundorders` (`OutboundOrderId`) ON DELETE SET NULL,
  CONSTRAINT `FK_orderhandovers_Users_SaleStaffId` FOREIGN KEY (`SaleStaffId`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `orderhandovers`
--

LOCK TABLES `orderhandovers` WRITE;
/*!40000 ALTER TABLE `orderhandovers` DISABLE KEYS */;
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
  `RepairOrderId` bigint DEFAULT NULL,
  `Status` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `SalePrice` decimal(18,2) DEFAULT NULL,
  `CostPrice` decimal(18,2) DEFAULT NULL,
  `WasIssued` tinyint(1) NOT NULL,
  `IssuedCondition` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Notes` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `ReplacedByItemId` bigint DEFAULT NULL,
  PRIMARY KEY (`OutboundOrderItemId`),
  UNIQUE KEY `IX_OutboundOrderItems_OutboundOrderId_InstrumentId` (`OutboundOrderId`,`InstrumentId`),
  KEY `IX_OutboundOrderItems_InstrumentId` (`InstrumentId`),
  KEY `IX_OutboundOrderItems_InventoryTransactionId` (`InventoryTransactionId`),
  KEY `IX_OutboundOrderItems_RepairOrderId` (`RepairOrderId`),
  KEY `IX_OutboundOrderItems_ReplacedByItemId` (`ReplacedByItemId`),
  CONSTRAINT `FK_OutboundOrderItems_Instruments_InstrumentId` FOREIGN KEY (`InstrumentId`) REFERENCES `instruments` (`InstrumentId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_OutboundOrderItems_InventoryTransactions_InventoryTransactio~` FOREIGN KEY (`InventoryTransactionId`) REFERENCES `inventorytransactions` (`InventoryTransactionId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_OutboundOrderItems_OutboundOrderItems_ReplacedByItemId` FOREIGN KEY (`ReplacedByItemId`) REFERENCES `outboundorderitems` (`OutboundOrderItemId`) ON DELETE SET NULL,
  CONSTRAINT `FK_OutboundOrderItems_OutboundOrders_OutboundOrderId` FOREIGN KEY (`OutboundOrderId`) REFERENCES `outboundorders` (`OutboundOrderId`) ON DELETE CASCADE,
  CONSTRAINT `FK_OutboundOrderItems_RepairOrders_RepairOrderId` FOREIGN KEY (`RepairOrderId`) REFERENCES `repairorders` (`RepairOrderId`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `outboundorderitems`
--

LOCK TABLES `outboundorderitems` WRITE;
/*!40000 ALTER TABLE `outboundorderitems` DISABLE KEYS */;
INSERT INTO `outboundorderitems` VALUES (1,2,173,1,NULL,NULL,'pass',NULL,NULL,1,'Used',NULL,NULL),(2,3,174,1,NULL,NULL,'pass',NULL,NULL,1,'Used',NULL,NULL),(3,1,172,1,NULL,2,NULL,NULL,NULL,0,NULL,NULL,NULL);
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
  `CustomerBankAccountNumber` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `CustomerBankName` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `PaymentMethod` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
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
  `SalesChannel` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `IsLiquidation` tinyint(1) NOT NULL,
  `DeliveredAt` datetime(6) DEFAULT NULL,
  `IsBusinessCompleted` tinyint(1) NOT NULL,
  `Revision` int NOT NULL,
  `WorkflowData` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `CreatedBy` bigint NOT NULL,
  `AssignedTo` bigint DEFAULT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`OutboundOrderId`),
  UNIQUE KEY `IX_OutboundOrders_OrderCode` (`OrderCode`),
  KEY `IX_OutboundOrders_AssignedTo` (`AssignedTo`),
  KEY `IX_OutboundOrders_CreatedBy` (`CreatedBy`),
  KEY `IX_OutboundOrders_OutboundDate` (`OutboundDate`),
  CONSTRAINT `FK_OutboundOrders_Users_AssignedTo` FOREIGN KEY (`AssignedTo`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_OutboundOrders_Users_CreatedBy` FOREIGN KEY (`CreatedBy`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `outboundorders`
--

LOCK TABLES `outboundorders` WRITE;
/*!40000 ALTER TABLE `outboundorders` DISABLE KEYS */;
INSERT INTO `outboundorders` VALUES (1,'E2E-REPAIR-OUT','2026-12-10 04:51:43.011233','Assigned','Unclassified',0,NULL,0,0,NULL,5,NULL,'2026-12-10 04:51:43.011233','2026-12-10 04:51:43.011233'),(2,'E2E-ONSITE','2026-12-10 04:51:43.011233','Dispatched','Unclassified',0,NULL,0,0,'[DELIVERY_INFO:{\"customerReceivedAt\":\"2026-12-10T03:51:43.0112334Z\"}:DELIVERY_INFO]',5,NULL,'2026-12-10 04:51:43.011233','2026-12-10 04:51:43.011233'),(3,'E2E-WARRANTY','2026-12-10 04:51:43.011233','Completed','Unclassified',0,NULL,0,0,'[DELIVERY_INFO:{\"customerReceivedAt\":\"2026-12-10T03:51:43.0112334Z\"}:DELIVERY_INFO]',5,NULL,'2026-12-10 04:51:43.011233','2026-12-10 04:51:43.011233');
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
-- Table structure for table `permissiongroups`
--

DROP TABLE IF EXISTS `permissiongroups`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `permissiongroups` (
  `PermissionGroupId` bigint NOT NULL AUTO_INCREMENT,
  `GroupCode` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `GroupName` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Description` varchar(300) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  PRIMARY KEY (`PermissionGroupId`),
  UNIQUE KEY `AK_PermissionGroups_GroupCode` (`GroupCode`),
  UNIQUE KEY `IX_PermissionGroups_GroupCode` (`GroupCode`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `permissiongroups`
--

LOCK TABLES `permissiongroups` WRITE;
/*!40000 ALTER TABLE `permissiongroups` DISABLE KEYS */;
/*!40000 ALTER TABLE `permissiongroups` ENABLE KEYS */;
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
  `GroupCode` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  PRIMARY KEY (`PermissionId`),
  UNIQUE KEY `IX_Permissions_PermissionCode` (`PermissionCode`),
  KEY `IX_Permissions_GroupCode` (`GroupCode`),
  CONSTRAINT `FK_Permissions_PermissionGroups_GroupCode` FOREIGN KEY (`GroupCode`) REFERENCES `permissiongroups` (`GroupCode`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=17 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `permissions`
--

LOCK TABLES `permissions` WRITE;
/*!40000 ALTER TABLE `permissions` DISABLE KEYS */;
INSERT INTO `permissions` VALUES (1,'master-data.read','Read master data','View master data and reference records',NULL),(2,'master-data.write','Write master data','Create, update and delete master data',NULL),(3,'inventory.read','Read inventory','View instruments and inventory records',NULL),(4,'inventory.write','Write inventory','Create, update and delete inventory records',NULL),(5,'inventory.adjustment.approve','Approve stock adjustments','Approve or reject one-off stock adjustments (UC-66, UC-67)',NULL),(6,'inspection.read','Read inspections','View inspection records and inspection items',NULL),(7,'inspection.write','Write inspections','Create and update inspection records and items',NULL),(8,'repair.read','Read repairs','View repair orders and repair details',NULL),(9,'repair.write','Write repairs','Create and update repair orders and repair details',NULL),(10,'repair.complete','Complete repairs','Complete repair orders and recalculate instrument cost',NULL),(11,'user.manage','Manage users','Create, update, deactivate and assign roles to users',NULL),(12,'role.manage','Manage roles','Create, update and delete roles and their permissions',NULL),(13,'permission.manage','Manage permissions','Create, update and delete permissions',NULL),(14,'spare-part-note.manage','Manage spare-part notes','Create, update and delete Spare Part notes',NULL),(15,'sales-contract.read','Xem hợp đồng mua bán','Xem danh sách và chi tiết Sales Contract',NULL),(16,'sales-contract.manage','Quản lý hợp đồng mua bán','Tạo, cập nhật và xóa Sales Contract',NULL);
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
  `Year` int DEFAULT NULL,
  `Origin` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `LocationId` bigint DEFAULT NULL,
  `Condition` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `PurchasePrice` decimal(18,2) NOT NULL,
  `CurrentCostPrice` decimal(18,2) NOT NULL,
  `InspectionResult` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `DiscrepancyReason` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Notes` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `IsRepairable` tinyint(1) DEFAULT NULL,
  `MaterialisedInstrumentId` bigint DEFAULT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`ReceivingInstrumentId`),
  KEY `IX_ReceivingInstruments_InstrumentTypeId` (`InstrumentTypeId`),
  KEY `IX_ReceivingInstruments_LocationId` (`LocationId`),
  KEY `IX_ReceivingInstruments_MaterialisedInstrumentId` (`MaterialisedInstrumentId`),
  KEY `IX_ReceivingInstruments_ModelId` (`ModelId`),
  KEY `IX_ReceivingInstruments_ReceivingRecordId` (`ReceivingRecordId`),
  KEY `IX_ReceivingInstruments_ReceivingRecordId_SerialNumber` (`ReceivingRecordId`,`SerialNumber`),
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
  `InstrumentTypeId` bigint NOT NULL,
  `ModelId` bigint NOT NULL,
  `LocationId` bigint DEFAULT NULL,
  `InstrumentName` varchar(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ContainerName` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Quantity` int NOT NULL,
  `PurchaseUnitPrice` decimal(18,2) DEFAULT NULL,
  `Notes` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `ReceivedAt` datetime(6) NOT NULL,
  `CreatedBy` bigint NOT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`ReceivingQuantityEntryId`),
  KEY `IX_ReceivingQuantityEntries_CreatedBy` (`CreatedBy`),
  KEY `IX_ReceivingQuantityEntries_InstrumentTypeId` (`InstrumentTypeId`),
  KEY `IX_ReceivingQuantityEntries_LocationId` (`LocationId`),
  KEY `IX_ReceivingQuantityEntries_ModelId` (`ModelId`),
  KEY `IX_ReceivingQuantityEntries_ReceivingRecordId` (`ReceivingRecordId`),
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
  `InvoiceNo` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `ContractNo` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Notes` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Status` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `CreatedBy` bigint NOT NULL,
  `ReceivedDate` datetime(6) NOT NULL,
  `PortOfLoading` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `PortOfDischarge` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `ContainerName` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `CifTotal` decimal(65,30) DEFAULT NULL,
  `AssignedTechnicianId` bigint DEFAULT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`ReceivingRecordId`),
  UNIQUE KEY `IX_ReceivingRecords_ReceivingCode` (`ReceivingCode`),
  KEY `IX_ReceivingRecords_AssignedTechnicianId` (`AssignedTechnicianId`),
  KEY `IX_ReceivingRecords_CreatedBy` (`CreatedBy`),
  KEY `IX_ReceivingRecords_InvoiceNo` (`InvoiceNo`),
  KEY `IX_ReceivingRecords_ReceivedDate` (`ReceivedDate`),
  KEY `IX_ReceivingRecords_Status` (`Status`),
  KEY `IX_ReceivingRecords_SupplierId` (`SupplierId`),
  CONSTRAINT `FK_ReceivingRecords_Suppliers_SupplierId` FOREIGN KEY (`SupplierId`) REFERENCES `suppliers` (`SupplierId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_ReceivingRecords_Users_AssignedTechnicianId` FOREIGN KEY (`AssignedTechnicianId`) REFERENCES `users` (`UserId`) ON DELETE SET NULL,
  CONSTRAINT `FK_ReceivingRecords_Users_CreatedBy` FOREIGN KEY (`CreatedBy`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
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
  CONSTRAINT `FK_RepairAssignmentItems_RepairAssignments_RepairAssignmentId` FOREIGN KEY (`RepairAssignmentId`) REFERENCES `repairassignments` (`RepairAssignmentId`) ON DELETE CASCADE,
  CONSTRAINT `FK_RepairAssignmentItems_RepairOrders_RepairOrderId` FOREIGN KEY (`RepairOrderId`) REFERENCES `repairorders` (`RepairOrderId`) ON DELETE CASCADE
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
  `OverdueReason` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `OverdueRequestedAt` datetime(6) DEFAULT NULL,
  `OverdueRequestedBy` bigint DEFAULT NULL,
  `UnassignedAt` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`RepairAssignmentId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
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
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `repairdetails`
--

LOCK TABLES `repairdetails` WRITE;
/*!40000 ALTER TABLE `repairdetails` DISABLE KEYS */;
INSERT INTO `repairdetails` VALUES (1,1,'REPAIRABLE','Kiểm thử OWNER','APPROVED',NULL,'2026-12-10 04:51:43.011233','2026-12-10 04:51:43.011233'),(2,2,'REPAIRABLE','Kiểm thử OUTBOUND','APPROVED',NULL,'2026-12-10 04:51:43.011233','2026-12-10 04:51:43.011233');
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
  `IsMaterialsIssued` tinyint(1) NOT NULL,
  `MaterialsIssuedBy` bigint DEFAULT NULL,
  `MaterialsIssuedAt` datetime(6) DEFAULT NULL,
  `StartDate` datetime(6) DEFAULT NULL,
  `CompletionDate` datetime(6) DEFAULT NULL,
  `Notes` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`RepairOrderId`),
  KEY `IX_RepairOrders_InstrumentId` (`InstrumentId`),
  KEY `IX_RepairOrders_Status` (`Status`),
  KEY `IX_RepairOrders_TechnicianId` (`TechnicianId`),
  CONSTRAINT `FK_RepairOrders_Instruments_InstrumentId` FOREIGN KEY (`InstrumentId`) REFERENCES `instruments` (`InstrumentId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_RepairOrders_Users_TechnicianId` FOREIGN KEY (`TechnicianId`) REFERENCES `users` (`UserId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `repairorders`
--

LOCK TABLES `repairorders` WRITE;
/*!40000 ALTER TABLE `repairorders` DISABLE KEYS */;
INSERT INTO `repairorders` VALUES (1,171,4,'APPROVED',0,NULL,NULL,NULL,NULL,NULL,'2026-12-10 04:51:43.011233','2026-12-10 04:51:43.011233'),(2,172,4,'APPROVED',0,NULL,NULL,NULL,NULL,NULL,'2026-12-10 04:51:43.011233','2026-12-10 04:51:43.011233');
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
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `repairparts`
--

LOCK TABLES `repairparts` WRITE;
/*!40000 ALTER TABLE `repairparts` DISABLE KEYS */;
INSERT INTO `repairparts` VALUES (1,1,'Linh kiện kiểm thử phiếu xuất',2.000,20000.00,40000.00,NULL,'2026-12-10 04:51:43.011233','2026-12-10 04:51:43.011233',11),(2,2,'Linh kiện kiểm thử phiếu xuất',2.000,20000.00,40000.00,NULL,'2026-12-10 04:51:43.011233','2026-12-10 04:51:43.011233',11);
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
INSERT INTO `rolepermissions` VALUES (1,1),(2,1),(3,1),(4,1),(5,1),(1,2),(2,2),(1,3),(2,3),(3,3),(4,3),(5,3),(1,4),(2,4),(3,4),(4,4),(1,5),(2,5),(1,6),(2,6),(3,6),(4,6),(1,7),(2,7),(3,7),(4,7),(1,8),(2,8),(3,8),(4,8),(1,9),(2,9),(4,9),(1,10),(2,10),(4,10),(1,11),(2,11),(1,12),(2,12),(1,13),(2,13),(1,14),(2,14),(1,15),(2,15),(1,16),(2,16);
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
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `roles`
--

LOCK TABLES `roles` WRITE;
/*!40000 ALTER TABLE `roles` DISABLE KEYS */;
INSERT INTO `roles` VALUES (1,'ADMIN','Administrator','Development administrator role'),(2,'BUSINESS_OWNER','Owner','Business owner and warehouse management'),(3,'WAREHOUSE_STAFF','Warehouse Staff','Development warehouse staff role'),(4,'REPAIR_TECHNICIAN','Repair Technician','Development repair technician role'),(5,'SALE_STAFF','Sale Staff','Sales staff creating order handovers');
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
-- Table structure for table `sales_contract_original_pdfs`
--

DROP TABLE IF EXISTS `sales_contract_original_pdfs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sales_contract_original_pdfs` (
  `contract_id` bigint NOT NULL,
  `file_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `content_type` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `content` longblob NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  PRIMARY KEY (`contract_id`),
  CONSTRAINT `FK_sales_contract_original_pdfs_sales_contracts_contract_id` FOREIGN KEY (`contract_id`) REFERENCES `sales_contracts` (`contract_id`) ON DELETE CASCADE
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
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
  `request_id` varchar(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `request_hash` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `receipt_code` varchar(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `source_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `order_reference` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `received_at` datetime(6) NOT NULL,
  `created_at` datetime(6) NOT NULL,
  `created_by` bigint NOT NULL,
  `shipping_cost` decimal(18,2) NOT NULL,
  `goods_total` decimal(18,2) NOT NULL,
  `total_cost` decimal(18,2) NOT NULL,
  `details_json` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `ux_part_purchase_code` (`receipt_code`),
  UNIQUE KEY `ux_part_purchase_request` (`request_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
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
  `SparePartIssueItemId` bigint DEFAULT NULL,
  `SparePartLotId` bigint DEFAULT NULL,
  `LocationId` bigint DEFAULT NULL,
  `Quantity` int NOT NULL,
  `UsedQuantity` int DEFAULT NULL,
  `ReturnedQuantity` int NOT NULL,
  `Revision` int NOT NULL,
  `UnitCost` decimal(18,2) NOT NULL,
  `AllocationSource` varchar(12) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `RepairPartId` bigint DEFAULT NULL,
  PRIMARY KEY (`SparePartIssueAllocationId`),
  KEY `IX_SparePartIssueAllocations_RepairPartId` (`RepairPartId`),
  KEY `IX_SparePartIssueAllocations_SparePartIssueItemId` (`SparePartIssueItemId`),
  KEY `IX_SparePartIssueAllocations_SparePartLotId` (`SparePartLotId`),
  CONSTRAINT `FK_SparePartIssueAllocations_RepairParts_RepairPartId` FOREIGN KEY (`RepairPartId`) REFERENCES `repairparts` (`RepairPartId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_SparePartIssueAllocations_SparePartIssueItems_SparePartIssue~` FOREIGN KEY (`SparePartIssueItemId`) REFERENCES `sparepartissueitems` (`SparePartIssueItemId`) ON DELETE RESTRICT,
  CONSTRAINT `FK_SparePartIssueAllocations_SparePartLots_SparePartLotId` FOREIGN KEY (`SparePartLotId`) REFERENCES `sparepartlots` (`SparePartLotId`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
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
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sparepartissueitems`
--

LOCK TABLES `sparepartissueitems` WRITE;
/*!40000 ALTER TABLE `sparepartissueitems` DISABLE KEYS */;
INSERT INTO `sparepartissueitems` VALUES (1,'2b9b561760884827a98e1bbf947155a1',11,1,2.00,0),(2,'426caf1c711b4bccb5d00bb29e09919a',11,2,2.00,0);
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
INSERT INTO `sparepartissues` VALUES ('2b9b561760884827a98e1bbf947155a1','XK-LK-1','Workshop','PendingIssue',1,NULL,NULL,5,NULL,4,'2026-12-10 04:51:43.577702',NULL,0),('426caf1c711b4bccb5d00bb29e09919a','XK-LK-2','Workshop','PendingIssue',2,NULL,NULL,5,NULL,4,'2026-12-10 04:51:43.670574',NULL,0);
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
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sparepartlots`
--

LOCK TABLES `sparepartlots` WRITE;
/*!40000 ALTER TABLE `sparepartlots` DISABLE KEYS */;
INSERT INTO `sparepartlots` VALUES (1,1,NULL,'BOX-DEMO-SP-STRING-BASS',420000.00,30,30,172,'2026-11-10 04:51:38.623357',0),(2,2,NULL,'BOX-DEMO-SP-STRING-TREBLE',180000.00,60,60,172,'2026-11-10 04:51:38.623357',0),(3,3,NULL,'BOX-DEMO-SP-HAMMER',95000.00,88,88,172,'2026-11-10 04:51:38.623357',0),(4,4,NULL,'BOX-DEMO-SP-KEY-WHITE',140000.00,40,40,172,'2026-11-10 04:51:38.623357',0),(5,5,NULL,'BOX-DEMO-SP-KEY-BLACK',125000.00,25,25,172,'2026-11-10 04:51:38.623357',0),(6,6,NULL,'BOX-DEMO-SP-DAMPER',55000.00,70,70,172,'2026-11-10 04:51:38.623357',0),(7,7,NULL,'BOX-DEMO-SP-FELT',1800000.00,12,12,172,'2026-11-10 04:51:38.623357',0),(8,8,NULL,'BOX-DEMO-SP-PEDAL',2400000.00,9,9,172,'2026-11-10 04:51:38.623357',0),(9,9,NULL,'BOX-DEMO-SP-PIN',38000.00,120,120,172,'2026-11-10 04:51:38.623357',0),(10,10,NULL,'BOX-DEMO-SP-ACTION-SPRING',22000.00,100,100,172,'2026-11-10 04:51:38.623357',0),(11,11,NULL,'E2E-BOX',20000.00,20,20,172,'2026-12-10 04:51:43.011233',0);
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
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`SparePartNoteId`),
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
  `MinStockThreshold` int NOT NULL,
  `UnitPrice` decimal(65,30) NOT NULL,
  `LocationId` bigint DEFAULT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`SparePartId`),
  KEY `IX_SpareParts_LocationId` (`LocationId`),
  CONSTRAINT `FK_SpareParts_WarehouseLocations_LocationId` FOREIGN KEY (`LocationId`) REFERENCES `warehouselocations` (`LocationId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `spareparts`
--

LOCK TABLES `spareparts` WRITE;
/*!40000 ALTER TABLE `spareparts` DISABLE KEYS */;
INSERT INTO `spareparts` VALUES (1,'DEMO-SP-STRING-BASS','Dây đàn bass piano','Linh kiện thay thế demo để kiểm thử sửa chữa','Dây đàn','Sợi',30,8,420000.000000000000000000000000000000,172,'2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(2,'DEMO-SP-STRING-TREBLE','Dây đàn treble piano','Linh kiện thay thế demo để kiểm thử sửa chữa','Dây đàn','Sợi',60,15,180000.000000000000000000000000000000,172,'2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(3,'DEMO-SP-HAMMER','Búa đàn piano','Linh kiện thay thế demo để kiểm thử sửa chữa','Bộ máy','Cái',88,20,95000.000000000000000000000000000000,172,'2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(4,'DEMO-SP-KEY-WHITE','Phím trắng piano','Linh kiện thay thế demo để kiểm thử sửa chữa','Bàn phím','Cái',40,10,140000.000000000000000000000000000000,172,'2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(5,'DEMO-SP-KEY-BLACK','Phím đen piano','Linh kiện thay thế demo để kiểm thử sửa chữa','Bàn phím','Cái',25,8,125000.000000000000000000000000000000,172,'2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(6,'DEMO-SP-DAMPER','Nỉ chặn âm','Linh kiện thay thế demo để kiểm thử sửa chữa','Bộ máy','Cái',70,15,55000.000000000000000000000000000000,172,'2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(7,'DEMO-SP-FELT','Nỉ búa đàn','Linh kiện thay thế demo để kiểm thử sửa chữa','Búa đàn','Bộ',12,5,1800000.000000000000000000000000000000,172,'2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(8,'DEMO-SP-PEDAL','Cụm pedal cơ piano','Linh kiện thay thế demo để kiểm thử sửa chữa','Pedal','Bộ',9,3,2400000.000000000000000000000000000000,172,'2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(9,'DEMO-SP-PIN','Chốt lên dây piano','Linh kiện thay thế demo để kiểm thử sửa chữa','Khung dây','Cái',120,30,38000.000000000000000000000000000000,172,'2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(10,'DEMO-SP-ACTION-SPRING','Lò xo bộ máy piano','Linh kiện thay thế demo để kiểm thử sửa chữa','Bộ máy','Cái',100,25,22000.000000000000000000000000000000,172,'2026-12-10 04:51:38.623357','2026-12-10 04:51:38.623357'),(11,'LK-E2E','Linh kiện kiểm thử phiếu xuất',NULL,NULL,'Cái',20,0,20000.000000000000000000000000000000,172,'2026-12-10 04:51:43.011233','2026-12-10 04:51:43.011233');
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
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
  `FailedLoginAttempts` int NOT NULL DEFAULT '0',
  `LockedUntil` datetime(6) DEFAULT NULL,
  `CreatedAt` datetime(6) NOT NULL,
  `UpdatedAt` datetime(6) NOT NULL,
  PRIMARY KEY (`UserId`),
  UNIQUE KEY `IX_Users_Username` (`Username`),
  UNIQUE KEY `IX_Users_Email` (`Email`),
  KEY `IX_Users_RoleId` (`RoleId`),
  CONSTRAINT `FK_Users_Roles_RoleId` FOREIGN KEY (`RoleId`) REFERENCES `roles` (`RoleId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES (1,'admin','admin@pianobeauty.local','$2a$11$QNTIc7wBeaen7X3DMNjCuOUIfRCxmwsylsmj3.cpH/hQXY003N4DG','Local Administrator',NULL,1,1,0,NULL,'2026-12-10 04:51:36.530728','2026-12-10 04:51:36.530728'),(2,'staff','staff@pianobeauty.local','$2a$11$F6bcBkwDJ0b4vSR40XBupuBxbNsIhxzYYb4.DlZlZSgT8aU3m3nre','Local Warehouse Staff',NULL,3,1,0,NULL,'2026-12-10 04:51:37.209617','2026-12-10 04:51:37.209617'),(3,'manager','manager@pianobeauty.local','$2a$11$.pbC1yPiyarHGJEea.mzHuTaVf4TkyHQOROtTD/WtF7EIuQnACL3G','Local Warehouse Manager',NULL,2,1,0,NULL,'2026-12-10 04:51:37.592529','2026-12-10 04:53:50.669076'),(4,'technician','technician@pianobeauty.local','$2a$11$Bg6R08sNJtr8xkJJnoFK8.OPYBCLXJiVvNjy1wJU1yKihaPl8e9Em','Local Repair Technician',NULL,4,1,0,NULL,'2026-12-10 04:51:37.934254','2026-12-10 04:51:37.934254'),(5,'sale','sale@pianobeauty.local','$2a$11$bHj7NQ56fRjiJ3LafJLcBeb6hlpj6tHhWrhrJR1yWOSNvXbL5zNAC','Nguyễn Văn Bán Hàng (Sale)',NULL,5,1,0,NULL,'2026-12-10 04:51:38.128649','2026-12-10 04:51:38.128649');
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
  `revision` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `document_json` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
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
  `LocationType` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'INSTRUMENT',
  `Zone` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Aisle` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `Rack` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `QuantityBox` int DEFAULT NULL,
  `IsActive` tinyint(1) NOT NULL,
  PRIMARY KEY (`LocationId`),
  UNIQUE KEY `IX_WarehouseLocations_LocationCode` (`LocationCode`)
) ENGINE=InnoDB AUTO_INCREMENT=173 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `warehouselocations`
--

LOCK TABLES `warehouselocations` WRITE;
/*!40000 ALTER TABLE `warehouselocations` DISABLE KEYS */;
INSERT INTO `warehouselocations` VALUES (1,'INS-NEW-001','Vị trí khu đàn mới 001',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(2,'INS-NEW-002','Vị trí khu đàn mới 002',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(3,'INS-NEW-003','Vị trí khu đàn mới 003',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(4,'INS-NEW-004','Vị trí khu đàn mới 004',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(5,'INS-NEW-005','Vị trí khu đàn mới 005',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(6,'INS-NEW-006','Vị trí khu đàn mới 006',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(7,'INS-NEW-007','Vị trí khu đàn mới 007',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(8,'INS-NEW-008','Vị trí khu đàn mới 008',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(9,'INS-NEW-009','Vị trí khu đàn mới 009',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(10,'INS-NEW-010','Vị trí khu đàn mới 010',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(11,'INS-NEW-011','Vị trí khu đàn mới 011',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(12,'INS-NEW-012','Vị trí khu đàn mới 012',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(13,'INS-NEW-013','Vị trí khu đàn mới 013',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(14,'INS-NEW-014','Vị trí khu đàn mới 014',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(15,'INS-NEW-015','Vị trí khu đàn mới 015',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(16,'INS-NEW-016','Vị trí khu đàn mới 016',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(17,'INS-NEW-017','Vị trí khu đàn mới 017',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(18,'INS-NEW-018','Vị trí khu đàn mới 018',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(19,'INS-NEW-019','Vị trí khu đàn mới 019',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(20,'INS-NEW-020','Vị trí khu đàn mới 020',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(21,'INS-NEW-021','Vị trí khu đàn mới 021',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(22,'INS-NEW-022','Vị trí khu đàn mới 022',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(23,'INS-NEW-023','Vị trí khu đàn mới 023',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(24,'INS-NEW-024','Vị trí khu đàn mới 024',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(25,'INS-NEW-025','Vị trí khu đàn mới 025',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(26,'INS-NEW-026','Vị trí khu đàn mới 026',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(27,'INS-NEW-027','Vị trí khu đàn mới 027',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(28,'INS-NEW-028','Vị trí khu đàn mới 028',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(29,'INS-NEW-029','Vị trí khu đàn mới 029',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(30,'INS-NEW-030','Vị trí khu đàn mới 030',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(31,'INS-NEW-031','Vị trí khu đàn mới 031',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(32,'INS-NEW-032','Vị trí khu đàn mới 032',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(33,'INS-NEW-033','Vị trí khu đàn mới 033',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(34,'INS-NEW-034','Vị trí khu đàn mới 034',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(35,'INS-NEW-035','Vị trí khu đàn mới 035',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(36,'INS-NEW-036','Vị trí khu đàn mới 036',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(37,'INS-NEW-037','Vị trí khu đàn mới 037',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(38,'INS-NEW-038','Vị trí khu đàn mới 038',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(39,'INS-NEW-039','Vị trí khu đàn mới 039',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(40,'INS-NEW-040','Vị trí khu đàn mới 040',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(41,'INS-NEW-041','Vị trí khu đàn mới 041',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(42,'INS-NEW-042','Vị trí khu đàn mới 042',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(43,'INS-NEW-043','Vị trí khu đàn mới 043',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(44,'INS-NEW-044','Vị trí khu đàn mới 044',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(45,'INS-NEW-045','Vị trí khu đàn mới 045',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(46,'INS-NEW-046','Vị trí khu đàn mới 046',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(47,'INS-NEW-047','Vị trí khu đàn mới 047',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(48,'INS-NEW-048','Vị trí khu đàn mới 048',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(49,'INS-NEW-049','Vị trí khu đàn mới 049',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(50,'INS-NEW-050','Vị trí khu đàn mới 050',NULL,'INSTRUMENT','Khu đàn mới',NULL,NULL,NULL,1),(51,'INS-USED-001','Vị trí khu đàn đã qua sử dụng 001',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(52,'INS-USED-002','Vị trí khu đàn đã qua sử dụng 002',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(53,'INS-USED-003','Vị trí khu đàn đã qua sử dụng 003',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(54,'INS-USED-004','Vị trí khu đàn đã qua sử dụng 004',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(55,'INS-USED-005','Vị trí khu đàn đã qua sử dụng 005',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(56,'INS-USED-006','Vị trí khu đàn đã qua sử dụng 006',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(57,'INS-USED-007','Vị trí khu đàn đã qua sử dụng 007',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(58,'INS-USED-008','Vị trí khu đàn đã qua sử dụng 008',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(59,'INS-USED-009','Vị trí khu đàn đã qua sử dụng 009',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(60,'INS-USED-010','Vị trí khu đàn đã qua sử dụng 010',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(61,'INS-USED-011','Vị trí khu đàn đã qua sử dụng 011',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(62,'INS-USED-012','Vị trí khu đàn đã qua sử dụng 012',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(63,'INS-USED-013','Vị trí khu đàn đã qua sử dụng 013',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(64,'INS-USED-014','Vị trí khu đàn đã qua sử dụng 014',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(65,'INS-USED-015','Vị trí khu đàn đã qua sử dụng 015',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(66,'INS-USED-016','Vị trí khu đàn đã qua sử dụng 016',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(67,'INS-USED-017','Vị trí khu đàn đã qua sử dụng 017',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(68,'INS-USED-018','Vị trí khu đàn đã qua sử dụng 018',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(69,'INS-USED-019','Vị trí khu đàn đã qua sử dụng 019',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(70,'INS-USED-020','Vị trí khu đàn đã qua sử dụng 020',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(71,'INS-USED-021','Vị trí khu đàn đã qua sử dụng 021',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(72,'INS-USED-022','Vị trí khu đàn đã qua sử dụng 022',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(73,'INS-USED-023','Vị trí khu đàn đã qua sử dụng 023',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(74,'INS-USED-024','Vị trí khu đàn đã qua sử dụng 024',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(75,'INS-USED-025','Vị trí khu đàn đã qua sử dụng 025',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(76,'INS-USED-026','Vị trí khu đàn đã qua sử dụng 026',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(77,'INS-USED-027','Vị trí khu đàn đã qua sử dụng 027',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(78,'INS-USED-028','Vị trí khu đàn đã qua sử dụng 028',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(79,'INS-USED-029','Vị trí khu đàn đã qua sử dụng 029',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(80,'INS-USED-030','Vị trí khu đàn đã qua sử dụng 030',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(81,'INS-USED-031','Vị trí khu đàn đã qua sử dụng 031',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(82,'INS-USED-032','Vị trí khu đàn đã qua sử dụng 032',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(83,'INS-USED-033','Vị trí khu đàn đã qua sử dụng 033',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(84,'INS-USED-034','Vị trí khu đàn đã qua sử dụng 034',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(85,'INS-USED-035','Vị trí khu đàn đã qua sử dụng 035',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(86,'INS-USED-036','Vị trí khu đàn đã qua sử dụng 036',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(87,'INS-USED-037','Vị trí khu đàn đã qua sử dụng 037',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(88,'INS-USED-038','Vị trí khu đàn đã qua sử dụng 038',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(89,'INS-USED-039','Vị trí khu đàn đã qua sử dụng 039',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(90,'INS-USED-040','Vị trí khu đàn đã qua sử dụng 040',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(91,'INS-USED-041','Vị trí khu đàn đã qua sử dụng 041',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(92,'INS-USED-042','Vị trí khu đàn đã qua sử dụng 042',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(93,'INS-USED-043','Vị trí khu đàn đã qua sử dụng 043',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(94,'INS-USED-044','Vị trí khu đàn đã qua sử dụng 044',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(95,'INS-USED-045','Vị trí khu đàn đã qua sử dụng 045',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(96,'INS-USED-046','Vị trí khu đàn đã qua sử dụng 046',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(97,'INS-USED-047','Vị trí khu đàn đã qua sử dụng 047',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(98,'INS-USED-048','Vị trí khu đàn đã qua sử dụng 048',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(99,'INS-USED-049','Vị trí khu đàn đã qua sử dụng 049',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(100,'INS-USED-050','Vị trí khu đàn đã qua sử dụng 050',NULL,'INSTRUMENT','Khu đàn đã qua sử dụng',NULL,NULL,NULL,1),(101,'INS-REPA-001','Vị trí khu đàn đã sửa chữa 001',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(102,'INS-REPA-002','Vị trí khu đàn đã sửa chữa 002',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(103,'INS-REPA-003','Vị trí khu đàn đã sửa chữa 003',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(104,'INS-REPA-004','Vị trí khu đàn đã sửa chữa 004',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(105,'INS-REPA-005','Vị trí khu đàn đã sửa chữa 005',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(106,'INS-REPA-006','Vị trí khu đàn đã sửa chữa 006',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(107,'INS-REPA-007','Vị trí khu đàn đã sửa chữa 007',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(108,'INS-REPA-008','Vị trí khu đàn đã sửa chữa 008',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(109,'INS-REPA-009','Vị trí khu đàn đã sửa chữa 009',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(110,'INS-REPA-010','Vị trí khu đàn đã sửa chữa 010',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(111,'INS-REPA-011','Vị trí khu đàn đã sửa chữa 011',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(112,'INS-REPA-012','Vị trí khu đàn đã sửa chữa 012',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(113,'INS-REPA-013','Vị trí khu đàn đã sửa chữa 013',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(114,'INS-REPA-014','Vị trí khu đàn đã sửa chữa 014',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(115,'INS-REPA-015','Vị trí khu đàn đã sửa chữa 015',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(116,'INS-REPA-016','Vị trí khu đàn đã sửa chữa 016',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(117,'INS-REPA-017','Vị trí khu đàn đã sửa chữa 017',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(118,'INS-REPA-018','Vị trí khu đàn đã sửa chữa 018',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(119,'INS-REPA-019','Vị trí khu đàn đã sửa chữa 019',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(120,'INS-REPA-020','Vị trí khu đàn đã sửa chữa 020',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(121,'INS-REPA-021','Vị trí khu đàn đã sửa chữa 021',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(122,'INS-REPA-022','Vị trí khu đàn đã sửa chữa 022',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(123,'INS-REPA-023','Vị trí khu đàn đã sửa chữa 023',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(124,'INS-REPA-024','Vị trí khu đàn đã sửa chữa 024',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(125,'INS-REPA-025','Vị trí khu đàn đã sửa chữa 025',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(126,'INS-REPA-026','Vị trí khu đàn đã sửa chữa 026',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(127,'INS-REPA-027','Vị trí khu đàn đã sửa chữa 027',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(128,'INS-REPA-028','Vị trí khu đàn đã sửa chữa 028',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(129,'INS-REPA-029','Vị trí khu đàn đã sửa chữa 029',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(130,'INS-REPA-030','Vị trí khu đàn đã sửa chữa 030',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(131,'INS-REPA-031','Vị trí khu đàn đã sửa chữa 031',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(132,'INS-REPA-032','Vị trí khu đàn đã sửa chữa 032',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(133,'INS-REPA-033','Vị trí khu đàn đã sửa chữa 033',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(134,'INS-REPA-034','Vị trí khu đàn đã sửa chữa 034',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(135,'INS-REPA-035','Vị trí khu đàn đã sửa chữa 035',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(136,'INS-REPA-036','Vị trí khu đàn đã sửa chữa 036',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(137,'INS-REPA-037','Vị trí khu đàn đã sửa chữa 037',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(138,'INS-REPA-038','Vị trí khu đàn đã sửa chữa 038',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(139,'INS-REPA-039','Vị trí khu đàn đã sửa chữa 039',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(140,'INS-REPA-040','Vị trí khu đàn đã sửa chữa 040',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(141,'INS-REPA-041','Vị trí khu đàn đã sửa chữa 041',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(142,'INS-REPA-042','Vị trí khu đàn đã sửa chữa 042',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(143,'INS-REPA-043','Vị trí khu đàn đã sửa chữa 043',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(144,'INS-REPA-044','Vị trí khu đàn đã sửa chữa 044',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(145,'INS-REPA-045','Vị trí khu đàn đã sửa chữa 045',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(146,'INS-REPA-046','Vị trí khu đàn đã sửa chữa 046',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(147,'INS-REPA-047','Vị trí khu đàn đã sửa chữa 047',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(148,'INS-REPA-048','Vị trí khu đàn đã sửa chữa 048',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(149,'INS-REPA-049','Vị trí khu đàn đã sửa chữa 049',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(150,'INS-REPA-050','Vị trí khu đàn đã sửa chữa 050',NULL,'INSTRUMENT','Khu đàn đã sửa chữa',NULL,NULL,NULL,1),(151,'INS-UNRE-001','Vị trí khu chờ thanh lý 001',NULL,'INSTRUMENT','Khu chờ thanh lý',NULL,NULL,NULL,1),(152,'INS-UNRE-002','Vị trí khu chờ thanh lý 002',NULL,'INSTRUMENT','Khu chờ thanh lý',NULL,NULL,NULL,1),(153,'INS-UNRE-003','Vị trí khu chờ thanh lý 003',NULL,'INSTRUMENT','Khu chờ thanh lý',NULL,NULL,NULL,1),(154,'INS-UNRE-004','Vị trí khu chờ thanh lý 004',NULL,'INSTRUMENT','Khu chờ thanh lý',NULL,NULL,NULL,1),(155,'INS-UNRE-005','Vị trí khu chờ thanh lý 005',NULL,'INSTRUMENT','Khu chờ thanh lý',NULL,NULL,NULL,1),(156,'INS-UNRE-006','Vị trí khu chờ thanh lý 006',NULL,'INSTRUMENT','Khu chờ thanh lý',NULL,NULL,NULL,1),(157,'INS-UNRE-007','Vị trí khu chờ thanh lý 007',NULL,'INSTRUMENT','Khu chờ thanh lý',NULL,NULL,NULL,1),(158,'INS-UNRE-008','Vị trí khu chờ thanh lý 008',NULL,'INSTRUMENT','Khu chờ thanh lý',NULL,NULL,NULL,1),(159,'INS-UNRE-009','Vị trí khu chờ thanh lý 009',NULL,'INSTRUMENT','Khu chờ thanh lý',NULL,NULL,NULL,1),(160,'INS-UNRE-010','Vị trí khu chờ thanh lý 010',NULL,'INSTRUMENT','Khu chờ thanh lý',NULL,NULL,NULL,1),(161,'INS-UNRE-011','Vị trí khu chờ thanh lý 011',NULL,'INSTRUMENT','Khu chờ thanh lý',NULL,NULL,NULL,1),(162,'INS-UNRE-012','Vị trí khu chờ thanh lý 012',NULL,'INSTRUMENT','Khu chờ thanh lý',NULL,NULL,NULL,1),(163,'INS-UNRE-013','Vị trí khu chờ thanh lý 013',NULL,'INSTRUMENT','Khu chờ thanh lý',NULL,NULL,NULL,1),(164,'INS-UNRE-014','Vị trí khu chờ thanh lý 014',NULL,'INSTRUMENT','Khu chờ thanh lý',NULL,NULL,NULL,1),(165,'INS-UNRE-015','Vị trí khu chờ thanh lý 015',NULL,'INSTRUMENT','Khu chờ thanh lý',NULL,NULL,NULL,1),(166,'INS-UNRE-016','Vị trí khu chờ thanh lý 016',NULL,'INSTRUMENT','Khu chờ thanh lý',NULL,NULL,NULL,1),(167,'INS-UNRE-017','Vị trí khu chờ thanh lý 017',NULL,'INSTRUMENT','Khu chờ thanh lý',NULL,NULL,NULL,1),(168,'INS-UNRE-018','Vị trí khu chờ thanh lý 018',NULL,'INSTRUMENT','Khu chờ thanh lý',NULL,NULL,NULL,1),(169,'INS-UNRE-019','Vị trí khu chờ thanh lý 019',NULL,'INSTRUMENT','Khu chờ thanh lý',NULL,NULL,NULL,1),(170,'INS-UNRE-020','Vị trí khu chờ thanh lý 020',NULL,'INSTRUMENT','Khu chờ thanh lý',NULL,NULL,NULL,1),(171,'DEMO-ACC-01','Kệ phụ kiện demo',NULL,'ACCESSORY','Khu phụ kiện demo',NULL,NULL,NULL,1),(172,'DEMO-SP-01','Kệ linh kiện demo',NULL,'SPARE_PART','Khu linh kiện demo',NULL,NULL,NULL,1);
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
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-10 11:57:18
