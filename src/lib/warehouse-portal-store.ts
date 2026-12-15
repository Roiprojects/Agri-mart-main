import fs from 'fs';
import path from 'path';
import { devDb, readDb, writeDb } from './dev-db';
import { calculateDistanceKm } from './warehouse-assignment';

export type StaffRole =
  | 'CENTRAL_ADMIN'
  | 'WAREHOUSE_MANAGER'
  | 'DISPATCH_STAFF'
  | 'RECEIVING_STAFF'
  | 'FRANCHISEE_MANAGER'
  | 'FRANCHISEE_DELIVERY';

export type LocationKind = 'WAREHOUSE' | 'FRANCHISEE';
export type WarehouseTier = 'MAIN' | 'BRANCH';
export type TransportMethod = 'OWN_VEHICLE' | 'DELIVERY_PARTNER';
export type TransferPurpose = 'REPLENISHMENT' | 'ORDER_PACKAGES' | 'MIXED';
export type TransferStatus =
  | 'DRAFT'
  | 'PREPARED'
  | 'IN_TRANSIT'
  | 'PARTIAL_RECEIPT'
  | 'RECEIVED'
  | 'PENDING_SIGNED_COPY'
  | 'CANCELLED';

export type RoutePattern =
  | 'FRANCHISEE_DIRECT'
  | 'WAREHOUSE_TO_FRANCHISEE'
  | 'BRANCH_RELAY'
  | 'CARRIER_DIRECT';

export type ExceptionType =
  | 'ALLOCATION_REVIEW'
  | 'PARTIAL_RECEIPT'
  | 'DAMAGED_HELD'
  | 'PENDING_SIGNED_COPY'
  | 'DELIVERY_FAILED'
  | 'CANCELLED_RETURN';

export interface WarehouseDriver {
  id: string;
  name: string;
  phone: string;
  licenseNo?: string;
  vehicleNo?: string;
  loginId?: string;
  password?: string;
  isActive?: boolean;
}

export interface RentalLocationStock {
  id: string;
  warehouseId: string;
  rentalProductId: string;
  rentalProductName: string;
  onHand: number;
  rentedOut: number;
  openingStockSet: boolean;
  updatedAt: string;
}

export interface PortalWarehouseMeta {
  warehouseId: string;
  tier: WarehouseTier;
  district: string;
  operatingContact: string;
  contactNumber2?: string;
  zone?: string;
  city?: string;
  state?: string;
  stateCode?: string;
  pincode?: string;
  gstin?: string;
  pan?: string;
  billingAddress?: string;
  shippingAddress?: string;
  sameAsBilling?: boolean;
  // DMS Billing, Bank & Fleet Master Settings
  invoiceAutoGenerate?: boolean;
  invoicePrefix?: string;
  invoiceSequence?: number;
  ewayBillAutoGenerate?: boolean;
  defaultSupplyType?: 'B2B' | 'B2C' | 'SEZ' | 'DEEMED_EXPORT';
  bankName?: string;
  bankAccountName?: string;
  bankAccountNumber?: string;
  bankIfsc?: string;
  bankBranch?: string;
  drivers?: WarehouseDriver[];
}

export type ShelfLifeBucket = 'FRESH_GT_90D' | 'MID_30_90D' | 'NEAR_EXPIRY_LT_30D' | 'NO_EXPIRY';

export interface BatchShelfSplit {
  shelfBucket: ShelfLifeBucket;
  quantity: number;
  binCode?: string;
}

export interface StockBatchRecord {
  id: string;
  locationId: string;
  locationKind: LocationKind;
  productId: string;
  variantId: string;
  productName: string;
  variantName: string;
  sku: string;
  inwardInvoiceId?: string;
  inwardInvoiceNumber?: string;
  batchNumber: string;
  manufacturingDate?: string;
  expiryDate?: string;
  billedQty: number;
  bonusQty: number;
  initialQty: number;
  remainingQty: number;
  shelfSplits: BatchShelfSplit[];
  createdAt: string;
  updatedAt: string;
}

export interface DmsInwardInvoiceItem {
  id: string;
  productId: string;
  variantId: string;
  productName: string;
  variantName: string;
  sku: string;
  hsnCode?: string;
  unit?: string;
  billedQty: number;
  bonusQty: number;
  totalQty: number;
  unitPrice: number;
  gstRate: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  lineTotal: number;
  batches: {
    batchNumber: string;
    manufacturingDate?: string;
    expiryDate?: string;
    quantity: number;
    shelfSplits: BatchShelfSplit[];
  }[];
}

export interface DmsInwardInvoice {
  id: string;
  invoiceNumber: string;
  sourceType: 'FACTORY' | 'VENDOR';
  warehouseId: string;
  warehouseName: string;
  supplierId?: string;
  supplierName: string;
  supplierGstin?: string;
  supplierStateCode?: string;
  linkedFactoryRequestId?: string;
  linkedFactoryRequestNumber?: string;
  grnNumber?: string;
  invoiceDate: string;
  dueDate: string;
  isInterState: boolean;
  items: DmsInwardInvoiceItem[];
  subTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  grandTotal: number;
  amountPaid: number;
  paymentStatus: 'PENDING' | 'PARTIAL' | 'PAID';
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface DmsOutboundPOItem {
  id: string;
  productId: string;
  variantId: string;
  productName: string;
  variantName: string;
  sku: string;
  hsnCode?: string;
  unit?: string;
  gstRate: number;
  orderedQty: number;
  dispatchedQty: number;
  unitPrice: number;
}

export interface DmsOutboundPO {
  id: string;
  poNumber: string;
  warehouseId: string;
  warehouseName: string;
  buyerType: 'VENDOR' | 'FRANCHISEE' | 'CHANNEL_PARTNER';
  buyerId: string;
  buyerName: string;
  buyerGstin?: string;
  buyerStateCode?: string;
  buyerPhone?: string;
  buyerEmail?: string;
  billingAddress: string;
  shippingAddress: string;
  destinationWarehouseName?: string;
  poDocumentName?: string;
  poDocumentDataUrl?: string;
  poDate: string;
  slaDueAt: string;
  items: DmsOutboundPOItem[];
  linkedInvoiceIds: string[];
  status: 'PENDING' | 'PARTIAL' | 'COMPLETED' | 'CANCELLED';
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface DmsSalesInvoiceItem {
  id: string;
  poItemId?: string;
  productId: string;
  variantId: string;
  productName: string;
  variantName: string;
  sku: string;
  hsnCode?: string;
  unit?: string;
  quantity: number;
  unitPrice: number;
  gstRate: number;
  taxableAmount: number;
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  lineTotal: number;
}

export interface DmsInvoiceEditEntry {
  id: string;
  editedAt: string;
  editedBy: string;
  reason: string;
  changes: {
    itemId: string;
    productName: string;
    variantName: string;
    sku: string;
    oldQty: number;
    newQty: number;
    diffQty: number;
  }[];
  oldGrandTotal: number;
  newGrandTotal: number;
}

export interface DmsSalesInvoice {
  id: string;
  invoiceNumber: string;
  invoiceNumberMode: 'AUTO' | 'MANUAL';
  invoiceDate: string;
  dueDate: string;
  warehouseId: string;
  warehouseName: string;
  sellerName: string;
  sellerGstin?: string;
  sellerPan?: string;
  sellerState?: string;
  sellerStateCode?: string;
  sellerAddress?: string;
  sellerBank?: {
    bankName?: string;
    accountName?: string;
    accountNumber?: string;
    ifsc?: string;
    branch?: string;
  };
  poId?: string;
  poNumber?: string;
  poDate?: string;
  trancheNumber: number;
  buyerType: 'VENDOR' | 'FRANCHISEE' | 'CHANNEL_PARTNER';
  buyerId: string;
  buyerName: string;
  buyerGstin?: string;
  buyerStateCode?: string;
  buyerPhone?: string;
  buyerEmail?: string;
  billingAddress: string;
  shippingAddress: string;
  consigneeName?: string;
  supplyType: 'B2B' | 'B2C' | 'SEZ' | 'DEEMED_EXPORT';
  isInterState: boolean;
  // Fleet / Part-B
  vehicleNumber?: string;
  driverName?: string;
  driverPhone?: string;
  driverLicenseNo?: string;
  dcNumber?: string;
  dispatchedThrough?: string;
  approxDistanceKm?: number;
  // Statutory e-Way Bill & E-Invoice
  ewayBillMode: 'AUTO' | 'MANUAL' | 'SKIPPED';
  ewayBillNumber?: string;
  irn?: string;
  ackNo?: string;
  ackDate?: string;
  ewayBillGeneratedAt?: string;
  ewayBillValidUpto: string;
  gstSynced: boolean;
  gstSyncedAt?: string;
  // Items & Totals
  items: DmsSalesInvoiceItem[];
  subTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  grandTotal: number;
  // 24h / Cutoff Stock Correction Audit
  isEdited: boolean;
  editHistory: DmsInvoiceEditEntry[];
  // Payments
  amountPaid: number;
  paymentStatus: 'PENDING' | 'PARTIAL' | 'PAID';
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface DmsReturnRecordItem {
  id: string;
  invoiceItemId: string;
  productId: string;
  variantId: string;
  productName: string;
  variantName: string;
  sku: string;
  invoicedQty: number;
  returnedQty: number;
  restockedQty: number;
  writtenOffQty: number;
  pendingInspectionQty: number;
  unitPrice: number;
}

export interface DmsReturnInspectionEntry {
  id: string;
  inspectedAt: string;
  inspectedBy: string;
  itemId: string;
  productName: string;
  action: 'RESTOCK' | 'WRITE_OFF';
  quantity: number;
  note?: string;
}

export interface DmsReturnRecord {
  id: string;
  returnNumber: string;
  warehouseId: string;
  warehouseName: string;
  salesInvoiceId: string;
  salesInvoiceNumber: string;
  poNumber?: string;
  buyerId: string;
  buyerName: string;
  reason: string;
  status: 'IN_RETURN_BUFFER' | 'PARTIALLY_PROCESSED' | 'COMPLETED';
  items: DmsReturnRecordItem[];
  inspections: DmsReturnInspectionEntry[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface DmsPaymentEvent {
  id: string;
  receiptNumber: string;
  invoiceKind: 'INWARD' | 'SALES';
  invoiceId: string;
  invoiceNumber: string;
  warehouseId: string;
  warehouseName: string;
  counterpartyName: string;
  amount: number;
  paymentMode: 'CASH' | 'UPI' | 'NEFT' | 'CHEQUE';
  paymentDate: string;
  referenceNo?: string;
  note?: string;
  recordedBy: string;
  createdAt: string;
}

export interface FranchiseeProfile {
  id: string;
  name: string;
  code: string;
  firmName?: string;
  ownerName?: string;
  email?: string;
  emergencyContact?: string;
  address: string;
  city?: string;
  district: string;
  state?: string;
  stateCode?: string;
  zone?: string;
  pincode?: string;
  gstin?: string;
  pan?: string;
  bankName?: string;
  bankAccountName?: string;
  bankAccountNumber?: string;
  bankIfsc?: string;
  bankBranch?: string;
  tradeLicenseNo?: string;
  creditLimit?: number;
  minStockThreshold?: number;
  maxStockThreshold?: number;
  invoicePrefix?: string;
  latitude: number;
  longitude: number;
  contact: string;
  linkedWarehouseIds: string[];
  mappedChannelPartnerIds?: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StaffAssignment {
  locationId: string;
  locationKind: LocationKind;
  roles: StaffRole[];
}

export interface PortalStaffUser {
  id: string;
  name: string;
  email: string;
  mobile: string;
  loginId?: string;
  password?: string;
  status: 'INVITED' | 'ACTIVE' | 'SUSPENDED';
  assignments: StaffAssignment[];
  invitedAt: string;
  activatedAt?: string;
}

export interface FranchiseeStockRequest {
  id: string;
  requestNumber: string;
  franchiseeId: string;
  franchiseeName: string;
  targetWarehouseId: string;
  targetWarehouseName: string;
  sourceKind?: LocationKind;
  sourceTier?: 'MAIN' | 'BRANCH' | 'FRANCHISEE';
  requestedByUserId: string;
  requestedByName: string;
  items: {
    productId: string;
    variantId: string;
    productName: string;
    variantName: string;
    sku: string;
    requestedQty: number;
  }[];
  notes: string;
  paymentTag?: 'PAID' | 'UNPAID';
  status: 'PENDING' | 'APPROVED' | 'DISPATCHED' | 'RECEIVED' | 'REJECTED';
  warehouseNote?: string;
  linkedTransferId?: string;
  linkedTransferNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeliveryCarrier {
  id: string;
  name: string;
  code: string;
  mode: 'MANUAL' | 'CONNECTED';
  partnerType?: 'courier' | 'dealer' | 'shop' | 'online_platform';
  channel?: 'online' | 'offline' | 'both';
  trackingUrlTemplate: string;
  contactPerson?: string;
  contactMobile: string;
  gstin?: string;
  pan?: string;
  city?: string;
  state?: string;
  pincode?: string;
  notes?: string;
  isActive: boolean;
}

export interface PortalVendor {
  id: string;
  name: string;
  code: string;
  vendorType?: 'PROCUREMENT' | 'DEALER_BUYER' | 'AGGREGATOR' | 'BOTH';
  contactPerson: string;
  phone: string;
  email: string;
  gstin: string;
  panNumber?: string;
  address: string;
  city?: string;
  state?: string;
  pincode?: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankIfsc?: string;
  paymentTerms?: string;
  loginUsername?: string;
  loginPassword?: string;
  notes?: string;
  isActive: boolean;
  createdAt: string;
}

export interface FactoryStockRequestItem {
  id: string;
  productId: string;
  variantId: string;
  productName: string;
  variantName: string;
  sku: string;
  requestedQty: number;
  dispatchedQty: number;
  receivedGoodQty: number;
  receivedDamagedQty: number;
}

export interface FactoryStockRequest {
  id: string;
  requestNumber: string;
  warehouseId: string;
  warehouseName: string;
  requestedByUserId: string;
  requestedByName: string;
  priority: 'NORMAL' | 'URGENT';
  notes: string;
  items: FactoryStockRequestItem[];
  status: 'PENDING' | 'DISPATCHED' | 'RECEIVED' | 'REJECTED';
  factoryNote?: string;
  dispatchedBy?: string;
  dispatchedAt?: string;
  challanNumber?: string;
  ewayBillNo?: string;
  batchNumber?: string;
  manufacturingDate?: string;
  expiryDate?: string;
  vehicleNumber?: string;
  driverName?: string;
  driverMobile?: string;
  receiptOtpCode?: string;
  grnNumber?: string;
  receivedBy?: string;
  receivedAt?: string;
  receiptNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface VendorOutboundItem {
  id: string;
  productId: string;
  variantId: string;
  productName: string;
  variantName: string;
  sku: string;
  hsnCode?: string;
  unit?: string;
  gstRate?: number;
  quantity: number;
  unitPrice: number;
}

export interface VendorOutboundDispatch {
  id: string;
  dispatchNumber: string;
  dispatchType: 'B2B_SALE' | 'RETURN_TO_VENDOR';
  sourceWarehouseId: string;
  sourceWarehouseName: string;
  vendorId: string;
  vendorName: string;
  vendorGstin?: string;
  vendorAddress?: string;
  vendorPhone?: string;
  transportMethod: TransportMethod;
  vehicleNumber?: string;
  driverName?: string;
  driverMobile?: string;
  carrierId?: string;
  carrierName?: string;
  waybillNumber?: string;
  ewayBillNo?: string;
  challanNumber: string;
  invoiceReference?: string;
  items: VendorOutboundItem[];
  totalAmount: number;
  status: 'DISPATCHED' | 'DELIVERED' | 'CANCELLED';
  notes?: string;
  createdBy: string;
  dispatchedAt: string;
  deliveredAt?: string;
  deliveredBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LocationVariantStock {
  id: string;
  locationId: string;
  locationKind: LocationKind;
  productId: string;
  variantId: string;
  onHand: number;
  reserved: number;
  held: number;
  returnedBuffer?: number;
  openingStockSet?: boolean;
  reorderThreshold: number;
  updatedAt: string;
}

export interface StockAdjustmentLog {
  id: string;
  locationId: string;
  locationName?: string;
  productId: string;
  variantId: string;
  productName: string;
  variantName: string;
  sku?: string;
  delta: number;
  balanceAfter?: number;
  type:
    | 'OPENING'
    | 'ADJUST'
    | 'STOCK_IN'
    | 'INWARD_INVOICE'
    | 'FACTORY_IN'
    | 'TRANSFER_PREPARE'
    | 'TRANSFER_OUT'
    | 'TRANSFER_IN'
    | 'VENDOR_OUT'
    | 'VENDOR_RETURN'
    | 'SALES_INVOICE_OUT'
    | 'STOCK_CORRECTION'
    | 'RETURN_BUFFER_IN'
    | 'RETURN_RESTOCK'
    | 'RETURN_WRITEOFF'
    | 'FRANCHISEE_SALE'
    | 'RENTAL_OPENING'
    | 'RENTAL_IN'
    | 'RENTAL_OUT'
    | 'RENTAL_RETURN'
    | 'ORDER_OUT'
    | 'HELD'
    | 'RELEASE'
    | 'RETURN_INSPECT';
  stockInMode?: 'IN_HOUSE' | 'VENDOR' | 'FACTORY';
  vendorId?: string;
  vendorName?: string;
  counterpartyName?: string;
  invoiceNumber?: string;
  invoiceDate?: string;
  invoiceAmount?: number;
  challanNumber?: string;
  ewayBillNumber?: string;
  manufacturingDate?: string;
  expiryDate?: string;
  batchNumber?: string;
  reason: string;
  referenceId?: string;
  performedBy: string;
  createdAt: string;
}

export interface TransferLineItem {
  id: string;
  productId: string;
  variantId: string;
  productName: string;
  variantName: string;
  sku: string;
  requestedQty: number;
  packedQty: number;
  receivedGoodQty: number;
  receivedDamagedQty: number;
  orderId?: string;
  orderNumber?: string;
  packageId: string;
}

export interface ChallanRecord {
  challanNumber: string;
  groupId: string;
  transferNumber: string;
  sourceLocationId: string;
  sourceName: string;
  destinationLocationId: string;
  destinationName: string;
  vehicleRegistration: string;
  vehicleType: string;
  driverName: string;
  driverReference: string;
  driverMobile: string;
  deliveryCopyIssued: boolean;
  acknowledgmentCopyIssued: boolean;
  signedCopyAttachment?: string;
  signedByName?: string;
  signedByRole?: string;
  signedAt?: string;
  issuedAt: string;
}

export interface ReceiptRecord {
  id: string;
  receiptNumber: string;
  transferId: string;
  groupId: string;
  locationId: string;
  locationName: string;
  receiverUserId: string;
  receiverName: string;
  receiverRole: string;
  receiptOtpVerified: boolean;
  signedCopyAttached: boolean;
  signedCopyAttachment?: string;
  notes: string;
  lines: {
    lineId: string;
    productName: string;
    variantName: string;
    goodQty: number;
    damagedQty: number;
    orderId?: string;
  }[];
  status: 'CONFIRMED' | 'PARTIAL' | 'PENDING_SIGNED_COPY';
  createdAt: string;
}

export interface DispatchGroup {
  id: string;
  destinationId: string;
  destinationKind: LocationKind;
  destinationName: string;
  transportMethod: TransportMethod;
  purpose: TransferPurpose;
  status: TransferStatus;
  items: TransferLineItem[];
  // Own vehicle fields
  assignedDriverId?: string;
  vehicleRegistration?: string;
  vehicleType?: string;
  driverName?: string;
  driverReference?: string;
  driverMobile?: string;
  driverAcknowledged?: boolean;
  driverSignedChallanUploaded?: boolean;
  driverDeliveredAt?: string;
  challan?: ChallanRecord;
  pickupOtpCode?: string;
  pickupOtpVerified?: boolean;
  // Delivery partner fields
  carrierId?: string;
  carrierName?: string;
  awbNumber?: string;
  trackingUrl?: string;
  carrierDocsNote?: string;
  courierRepName?: string;
  courierOtpCode?: string;
  courierOtpVerified?: boolean;
  // Receipt fields
  assignedReceiverId?: string;
  receiptOtpCode?: string;
  receipts: ReceiptRecord[];
  dispatchedAt?: string;
}

export interface StockTransfer {
  id: string;
  transferNumber: string;
  sourceWarehouseId: string;
  sourceWarehouseName: string;
  isBulkTrip: boolean;
  notes: string;
  groups: DispatchGroup[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderLegSummary {
  legIndex: number;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  transportMethod: TransportMethod;
  transferId?: string;
  transferNumber?: string;
  groupId?: string;
  challanNumber?: string;
  awbNumber?: string;
  carrierName?: string;
  status: string;
  signedCopyAttached?: boolean;
  receiverName?: string;
}

export interface OrderFulfillmentRecord {
  orderId: string;
  orderNumber: string;
  routePattern: RoutePattern;
  sourceLocationId: string;
  branchLocationId?: string;
  franchiseeId?: string;
  carrierId?: string;
  carrierName?: string;
  awbNumber?: string;
  trackingUrl?: string;
  courierOtpCode?: string;
  courierOtpVerified?: boolean;
  status:
    | 'UNALLOCATED'
    | 'ALLOCATION_REVIEW'
    | 'WAITING_FOR_STOCK'
    | 'READY_FOR_DISPATCH'
    | 'IN_TRANSIT'
    | 'READY_FOR_DELIVERY'
    | 'OUT_FOR_DELIVERY'
    | 'PARTIALLY_DELIVERED'
    | 'DELIVERED'
    | 'FAILED_ATTEMPT'
    | 'CANCELLED';
  assignedDeliveryStaffId?: string;
  assignedDeliveryStaffName?: string;
  assignedDriverId?: string;
  driverName?: string;
  driverMobile?: string;
  vehicleNumber?: string;
  assignedViaOutOfStockOverride?: boolean;
  carrierDeliveredManually?: boolean;
  carrierDeliveryNote?: string;
  customerOtpCode?: string;
  customerOtpVerified?: boolean;
  deliveryReceiptNumber?: string;
  deliveredAt?: string;
  failedAttempts: {
    id: string;
    reason: string;
    action: 'RETRY' | 'RESCHEDULE' | 'RETURN' | 'EXCEPTION';
    recordedBy: string;
    createdAt: string;
  }[];
  legs: OrderLegSummary[];
  updatedAt: string;
}

export interface PortalExceptionCase {
  id: string;
  type: ExceptionType;
  title: string;
  description: string;
  orderId?: string;
  orderNumber?: string;
  transferId?: string;
  transferNumber?: string;
  groupId?: string;
  locationId?: string;
  currentHolder: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  resolutionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WarehousePortalDb {
  warehouseMeta: PortalWarehouseMeta[];
  franchisees: FranchiseeProfile[];
  vendors?: PortalVendor[];
  staffUsers: PortalStaffUser[];
  carriers: DeliveryCarrier[];
  stocks: LocationVariantStock[];
  rentalStocks?: RentalLocationStock[];
  stockBatches?: StockBatchRecord[];
  inwardInvoices?: DmsInwardInvoice[];
  outboundPOs?: DmsOutboundPO[];
  salesInvoices?: DmsSalesInvoice[];
  returnRecords?: DmsReturnRecord[];
  paymentEvents?: DmsPaymentEvent[];
  adjustmentLogs: StockAdjustmentLog[];
  transfers: StockTransfer[];
  stockRequests?: FranchiseeStockRequest[];
  factoryRequests?: FactoryStockRequest[];
  vendorOutbounds?: VendorOutboundDispatch[];
  orderFulfillments: OrderFulfillmentRecord[];
  exceptions: PortalExceptionCase[];
}

const DB_PATH = path.join(process.cwd(), 'data', 'warehouse-portal-db.json');
const TMP_DB_PATH = path.join('/tmp', 'warehouse-portal-db.json');

const globalPortalState = globalThis as unknown as {
  __warehousePortalDb?: WarehousePortalDb;
};

function getActiveDbPath(): string {
  if (process.env.VERCEL) return TMP_DB_PATH;
  return DB_PATH;
}

function safeWriteFile(targetPath: string, payload: string) {
  try {
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(targetPath, payload, 'utf-8');
  } catch {
    try {
      const tmpDir = path.dirname(TMP_DB_PATH);
      if (!fs.existsSync(tmpDir)) {
        fs.mkdirSync(tmpDir, { recursive: true });
      }
      fs.writeFileSync(TMP_DB_PATH, payload, 'utf-8');
    } catch {
      // Fallback to in-memory cache if filesystem is completely read-only
    }
  }
}

function generateOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function buildInitialPortalDb(): WarehousePortalDb {
  const warehouses = devDb.getWarehouses();
  const products = devDb.getProducts();
  const variants = readDb().variants || [];
  const now = new Date().toISOString();

  const mainWh = warehouses[0];
  const branchWh = warehouses[1];

  const warehouseMeta: PortalWarehouseMeta[] = warehouses.map((w, idx) => ({
    warehouseId: w.id,
    tier: idx === 0 ? 'MAIN' : 'BRANCH',
    district: w.address.split(',').pop()?.trim() || 'Central District',
    operatingContact: w.contactNumber || '+91 94800 00000',
  }));

  const franchisees: FranchiseeProfile[] = [
    {
      id: 'fr-lake-01',
      name: 'Lake Agro Franchisee',
      code: 'FR-LAKE-01',
      address: 'Lake View Market Road, Sector 4',
      district: mainWh ? mainWh.address.split(',').pop()?.trim() || 'Hubballi' : 'Hubballi',
      latitude: mainWh ? mainWh.latitude + 0.04 : 15.4,
      longitude: mainWh ? mainWh.longitude + 0.03 : 75.15,
      contact: '+91 98450 11223',
      linkedWarehouseIds: [mainWh?.id, branchWh?.id].filter(Boolean) as string[],
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const staffUsers: PortalStaffUser[] = [
    {
      id: 'staff-central-01',
      name: 'Central Operations Admin',
      email: 'central.admin@agrimart.in',
      mobile: '9480100001',
      status: 'ACTIVE',
      assignments: mainWh
        ? [{ locationId: mainWh.id, locationKind: 'WAREHOUSE', roles: ['CENTRAL_ADMIN'] }]
        : [],
      invitedAt: now,
      activatedAt: now,
    },
    ...(mainWh
      ? [
          {
            id: 'staff-wh-mgr-01',
            name: mainWh.managerName || 'Main Warehouse Manager',
            email: 'main.manager@agrimart.in',
            mobile: '9480100002',
            status: 'ACTIVE' as const,
            assignments: [
              {
                locationId: mainWh.id,
                locationKind: 'WAREHOUSE' as const,
                roles: ['WAREHOUSE_MANAGER', 'DISPATCH_STAFF', 'RECEIVING_STAFF'] as StaffRole[],
              },
            ],
            invitedAt: now,
            activatedAt: now,
          },
        ]
      : []),
    {
      id: 'staff-fr-01',
      name: 'Lake Franchisee Operator',
      email: 'lake.franchisee@agrimart.in',
      mobile: '9845011223',
      loginId: 'lake.franchisee@agrimart.in',
      password: 'lake@123',
      status: 'ACTIVE',
      assignments: [
        {
          locationId: 'fr-lake-01',
          locationKind: 'FRANCHISEE',
          roles: ['FRANCHISEE_MANAGER', 'FRANCHISEE_DELIVERY'],
        },
      ],
      invitedAt: now,
      activatedAt: now,
    },
  ];

  const carriers: DeliveryCarrier[] = [
    {
      id: 'car-01',
      name: 'Delhivery Surface Cargo',
      code: 'DLV-SURF',
      mode: 'CONNECTED',
      trackingUrlTemplate: 'https://www.delhivery.com/track/package/{AWB}',
      contactMobile: '9880011223',
      isActive: true,
    },
    {
      id: 'car-02',
      name: 'Regional Parcel Express',
      code: 'RPX-MANUAL',
      mode: 'MANUAL',
      trackingUrlTemplate: 'https://track.regionalparcel.in/{AWB}',
      contactMobile: '9880044556',
      isActive: true,
    },
  ];

  // Seed variant stock rows from existing devDb warehouseStocks
  const coreDb = readDb();
  const stocks: LocationVariantStock[] = [];
  for (const ws of coreDb.warehouseStocks || []) {
    const prod = products.find((p) => p.id === ws.productId);
    const prodVariants = variants.filter((v) => v.productId === ws.productId);
    const variantId = ws.variantId || prodVariants[0]?.id || `default-${ws.productId}`;
    if (!prod) continue;
    stocks.push({
      id: `lvs-${ws.warehouseId}-${ws.productId}-${variantId}`,
      locationId: ws.warehouseId,
      locationKind: 'WAREHOUSE',
      productId: ws.productId,
      variantId,
      onHand: ws.quantity,
      reserved: ws.reservedQuantity || 0,
      held: 0,
      returnedBuffer: 0,
      reorderThreshold: ws.reorderThreshold || 5,
      updatedAt: now,
    });
  }

  const vendors: PortalVendor[] = [
    {
      id: 'ven-01',
      name: 'KisanKraft Agro Industries',
      code: 'VEN-KK-01',
      contactPerson: 'Ramesh Gowda',
      phone: '9845098450',
      email: 'supply@kisankraft-agro.in',
      gstin: '29AABCK1234F1Z5',
      address: 'Peenya Industrial Area, Bengaluru, Karnataka',
      isActive: true,
      createdAt: now,
    },
    {
      id: 'ven-02',
      name: 'AgriPro Machinery Distributors',
      code: 'VEN-AP-02',
      contactPerson: 'Suresh Patil',
      phone: '9900112233',
      email: 'orders@agripro-dist.in',
      gstin: '29AABCA5678G1Z2',
      address: 'Gokul Road, Hubballi, Karnataka',
      isActive: true,
      createdAt: now,
    },
  ];

  return {
    warehouseMeta,
    franchisees,
    vendors,
    staffUsers,
    carriers,
    stocks,
    stockBatches: [],
    inwardInvoices: [],
    outboundPOs: [],
    salesInvoices: [],
    returnRecords: [],
    paymentEvents: [],
    adjustmentLogs: [],
    transfers: [],
    stockRequests: [],
    orderFulfillments: [],
    exceptions: [],
  };
}

export function readPortalDb(): WarehousePortalDb {
  const activePath = getActiveDbPath();
  const candidatePaths = process.env.VERCEL ? [TMP_DB_PATH, DB_PATH] : [activePath, TMP_DB_PATH];

  for (const p of candidatePaths) {
    try {
      if (fs.existsSync(p)) {
        const raw = fs.readFileSync(p, 'utf-8');
        const parsed = JSON.parse(raw) as WarehousePortalDb;
        if (!Array.isArray(parsed.vendors)) {
          parsed.vendors = [
            {
              id: 'ven-01',
              name: 'KisanKraft Agro Industries',
              code: 'VEN-KK-01',
              contactPerson: 'Ramesh Gowda',
              phone: '9845098450',
              email: 'supply@kisankraft-agro.in',
              gstin: '29AABCK1234F1Z5',
              address: 'Peenya Industrial Area, Bengaluru, Karnataka',
              isActive: true,
              createdAt: new Date().toISOString(),
            },
            {
              id: 'ven-02',
              name: 'AgriPro Machinery Distributors',
              code: 'VEN-AP-02',
              contactPerson: 'Suresh Patil',
              phone: '9900112233',
              email: 'orders@agripro-dist.in',
              gstin: '29AABCA5678G1Z2',
              address: 'Gokul Road, Hubballi, Karnataka',
              isActive: true,
              createdAt: new Date().toISOString(),
            },
          ];
        }
        if (!Array.isArray(parsed.rentalStocks)) parsed.rentalStocks = [];
        if (!Array.isArray(parsed.stockBatches)) parsed.stockBatches = [];
        if (!Array.isArray(parsed.inwardInvoices)) parsed.inwardInvoices = [];
        if (!Array.isArray(parsed.outboundPOs)) parsed.outboundPOs = [];
        if (!Array.isArray(parsed.salesInvoices)) parsed.salesInvoices = [];
        if (!Array.isArray(parsed.returnRecords)) parsed.returnRecords = [];
        if (!Array.isArray(parsed.paymentEvents)) parsed.paymentEvents = [];
        // Ensure Main Warehouse has at least one registered driver with login credentials for Driver Portal
        const hasAnyDriver = (parsed.warehouseMeta || []).some((m) => Array.isArray(m.drivers) && m.drivers.length > 0);
        if (!hasAnyDriver && parsed.warehouseMeta && parsed.warehouseMeta.length > 0) {
          const mainMeta = parsed.warehouseMeta.find((m) => m.tier === 'MAIN') || parsed.warehouseMeta[0];
          mainMeta.drivers = [
            {
              id: 'drv-main-01',
              name: 'Ramesh Naik',
              phone: '9845071234',
              licenseNo: 'KA2520190011223',
              vehicleNo: 'KA-25-AB-4421',
              loginId: 'driver.hubballi@agrimart.in',
              password: 'driver@123',
              isActive: true,
            },
          ];
        }
        globalPortalState.__warehousePortalDb = parsed;
        return parsed;
      }
    } catch {
      // Try next candidate
    }
  }

  if (globalPortalState.__warehousePortalDb) {
    return globalPortalState.__warehousePortalDb;
  }

  const initial = buildInitialPortalDb();
  globalPortalState.__warehousePortalDb = initial;
  safeWriteFile(activePath, JSON.stringify(initial, null, 2));
  return initial;
}

export function writePortalDb(data: WarehousePortalDb) {
  globalPortalState.__warehousePortalDb = data;
  safeWriteFile(getActiveDbPath(), JSON.stringify(data, null, 2));
}

export function getLocationName(db: WarehousePortalDb, locationId: string): string {
  const wh = devDb.getWarehouses().find((w) => w.id === locationId);
  if (wh) return wh.name;
  const fr = db.franchisees.find((f) => f.id === locationId);
  if (fr) return fr.name;
  return locationId;
}

export function getIncomingQtyForVariant(
  db: WarehousePortalDb,
  locationId: string,
  productId: string,
  variantId: string
): number {
  let total = 0;
  for (const t of db.transfers) {
    for (const g of t.groups) {
      if (
        g.destinationId === locationId &&
        (g.status === 'IN_TRANSIT' || g.status === 'PARTIAL_RECEIPT' || g.status === 'PENDING_SIGNED_COPY')
      ) {
        for (const item of g.items) {
          if (item.productId === productId && item.variantId === variantId) {
            const accounted = (item.receivedGoodQty || 0) + (item.receivedDamagedQty || 0);
            total += Math.max(0, item.packedQty - accounted);
          }
        }
      }
    }
  }
  for (const fr of db.factoryRequests || []) {
    if (fr.warehouseId === locationId && fr.status === 'DISPATCHED') {
      for (const item of fr.items || []) {
        if (item.productId === productId && item.variantId === variantId) {
          const accounted = (item.receivedGoodQty || 0) + (item.receivedDamagedQty || 0);
          total += Math.max(0, (item.dispatchedQty || item.requestedQty) - accounted);
        }
      }
    }
  }
  return total;
}

export function getOrCreateStockRow(
  db: WarehousePortalDb,
  locationId: string,
  locationKind: LocationKind,
  productId: string,
  variantId: string
): LocationVariantStock {
  let row = db.stocks.find(
    (s) => s.locationId === locationId && s.productId === productId && s.variantId === variantId
  );
  if (!row) {
    row = {
      id: `lvs-${locationId}-${productId}-${variantId}`,
      locationId,
      locationKind,
      productId,
      variantId,
      onHand: 0,
      reserved: 0,
      held: 0,
      returnedBuffer: 0,
      reorderThreshold: 5,
      updatedAt: new Date().toISOString(),
    };
    db.stocks.push(row);
  }
  return row;
}

function syncCoreWarehouseStock(warehouseId: string, productId: string, variantId: string, onHand: number, reserved: number) {
  const core = readDb();
  if (!core.warehouseStocks) core.warehouseStocks = [];
  const idx = core.warehouseStocks.findIndex(
    (s) => s.warehouseId === warehouseId && s.productId === productId && (!s.variantId || s.variantId === variantId)
  );
  if (idx >= 0) {
    core.warehouseStocks[idx].quantity = onHand;
    core.warehouseStocks[idx].reservedQuantity = reserved;
  } else {
    core.warehouseStocks.push({
      id: `ws-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      warehouseId,
      productId,
      variantId,
      quantity: onHand,
      reservedQuantity: reserved,
      reorderThreshold: 5,
    });
  }
  writeDb(core);
}

export function getFullPortalState() {
  const db = readPortalDb();
  const coreDb = readDb();
  const warehouses = devDb.getWarehouses();
  const products = devDb.getProducts();
  const categories = coreDb.categories || [];
  const variants = coreDb.variants || [];
  const rawOrders = devDb.getOrders();

  // Merge warehouse metadata
  const enrichedWarehouses = warehouses.map((w) => {
    const meta = db.warehouseMeta.find((m) => m.warehouseId === w.id);
    return {
      ...w,
      tier: meta?.tier || 'BRANCH',
      district: meta?.district || w.address.split(',').pop()?.trim() || '',
      operatingContact: meta?.operatingContact || w.contactNumber,
      contactNumber2: meta?.contactNumber2 || '',
      zone: meta?.zone || '',
      city: meta?.city || '',
      state: meta?.state || 'Karnataka',
      stateCode: meta?.stateCode || '29',
      pincode: meta?.pincode || '',
      gstin: meta?.gstin || '',
      pan: meta?.pan || '',
      billingAddress: meta?.billingAddress || w.address,
      shippingAddress: meta?.shippingAddress || w.address,
      sameAsBilling: meta?.sameAsBilling !== undefined ? meta.sameAsBilling : true,
      invoiceAutoGenerate: meta?.invoiceAutoGenerate !== undefined ? meta.invoiceAutoGenerate : true,
      invoicePrefix: meta?.invoicePrefix || `AGM/${w.code || 'WH'}/`,
      invoiceSequence: meta?.invoiceSequence || 0,
      ewayBillAutoGenerate: meta?.ewayBillAutoGenerate !== undefined ? meta.ewayBillAutoGenerate : true,
      defaultSupplyType: meta?.defaultSupplyType || 'B2B',
      bankName: meta?.bankName || 'Union Bank of India',
      bankAccountName: meta?.bankAccountName || `Agri-Mart Logistics — ${w.name}`,
      bankAccountNumber: meta?.bankAccountNumber || '',
      bankIfsc: meta?.bankIfsc || '',
      bankBranch: meta?.bankBranch || '',
      drivers: Array.isArray(meta?.drivers) ? meta.drivers : [],
    };
  });

  // Build product-variant catalog rows with category metadata
  const catalogVariants = products.flatMap((p) => {
    const cat = categories.find((c: any) => c.id === p.categoryId || c.id === p.parentCategoryId);
    const categoryName = cat?.name || 'Uncategorized';
    const pVars = variants.filter((v) => v.productId === p.id);
    if (pVars.length === 0) {
      return [
        {
          productId: p.id,
          variantId: `default-${p.id}`,
          productName: p.name,
          variantName: 'Standard',
          sku: p.sku,
          price: p.price,
          hsnCode: p.hsnCode || '',
          gstRate: p.gstRate || 0,
          unit: p.unit || 'piece',
          categoryId: p.categoryId || '',
          categoryName,
          vendorIds: p.vendorIds || [],
          fulfillmentMode: p.fulfillmentMode || 'IN_HOUSE',
        },
      ];
    }
    return pVars.map((v) => ({
      productId: p.id,
      variantId: v.id,
      productName: p.name,
      variantName: v.variantName || v.title || 'Standard',
      sku: v.sku || p.sku,
      price: v.price || p.price,
      hsnCode: p.hsnCode || '',
      gstRate: p.gstRate || 0,
      unit: p.unit || 'piece',
      categoryId: p.categoryId || '',
      categoryName,
      vendorIds: p.vendorIds || [],
      fulfillmentMode: p.fulfillmentMode || 'IN_HOUSE',
    }));
  });

  // Enrich orders with details and fulfillment record
  const orders = rawOrders.map((ord) => {
    const details = devDb.getOrderWithDetails(ord.id);
    const fulfillment = db.orderFulfillments.find((f) => f.orderId === ord.id);
    return {
      ...details,
      fulfillment: fulfillment || null,
    };
  });

  const superAdminShipping = {
    shippingProviders: coreDb.shippingProviders || [],
    shippingSettings: coreDb.shippingSettings || null,
    pickupPointProviders: coreDb.pickupPointProviders || [],
    pickupLocations: coreDb.pickupLocations || [],
  };

  const profilePopDeliverables = (coreDb.farmerProfiles || []).flatMap((fp: any) =>
    (fp.cropEntries || []).flatMap((ce: any) =>
      (ce.requirements || []).map((req: any, idx: number) => ({
        id: `pop-${fp.id}-${ce.id || idx}-${idx}`,
        farmerName: fp.farmerName || fp.name || 'Farmer',
        farmerPhone: fp.mobile || fp.phone || '',
        village: fp.village || fp.district || '',
        cropName: ce.cropName || 'Crop',
        itemType: req.serviceType ? 'SERVICE' : 'PRODUCT',
        itemName: req.productName || req.serviceType || req.category || 'POP Deliverable',
        quantity: req.quantity || 1,
        scheduledDate: req.recommendedDate || req.appliedDate || ce.sowingDate || '',
        assignedWarehouseId: req.assignedWarehouseId || '',
        assignedWarehouseName: req.assignedWarehouseName || '',
        status: req.warehouseStatus || 'PENDING',
      }))
    )
  );

  const routedPopDeliverables = rawOrders
    .filter((ord: any) => {
      const src = String(ord?.source || '').toUpperCase();
      const notes = String(ord?.notes || '').toLowerCase();
      return (src === 'POP' || notes.includes('package of practice')) && Boolean(ord?.assignedWarehouseId);
    })
    .flatMap((ord: any) => {
      const fulfillment = db.orderFulfillments.find((f) => f.orderId === ord.id);
      const whId = fulfillment?.sourceLocationId || ord.assignedWarehouseId || '';
      const whName = whId ? getLocationName(db, whId) : ord.assignedWarehouseName || '';
      const lineItems =
        Array.isArray(ord.items) && ord.items.length > 0
          ? ord.items
          : (coreDb.orderItems || []).filter((oi: any) => oi.orderId === ord.id);
      return lineItems.map((it: any, idx: number) => ({
        id: `pop-ord-${ord.id}-${idx + 1}`,
        orderId: ord.id,
        orderNumber: ord.orderNumber || ord.id,
        farmerName: ord.shippingAddress?.fullName || ord.customerName || 'Farmer',
        farmerPhone: ord.shippingAddress?.mobile || ord.customerMobile || '',
        village: ord.shippingAddress?.village || ord.shippingAddress?.district || '',
        cropName: it.cropName || ord.crop || 'Package of Practice',
        itemType: String(it.category || '').toLowerCase().includes('service') ? 'SERVICE' : 'PRODUCT',
        itemName: it.productName || it.name || 'POP Product',
        quantity: it.quantity || 1,
        scheduledDate: (ord.createdAt || '').slice(0, 10),
        assignedWarehouseId: whId,
        assignedWarehouseName: whName,
        status: ord.status || 'ASSIGNED_TO_WAREHOUSE',
      }));
    });

  const popDeliverables = [...routedPopDeliverables, ...profilePopDeliverables];

  const enrichedAdjustmentLogs = (db.adjustmentLogs || []).slice(0, 500).map((log) => {
    const cv = catalogVariants.find(
      (c) => c.productId === log.productId && c.variantId === log.variantId
    );
    return {
      ...log,
      locationName: log.locationName || getLocationName(db, log.locationId),
      sku: log.sku || cv?.sku || '',
    };
  });

  return {
    warehouses: enrichedWarehouses,
    franchisees: db.franchisees,
    vendors: db.vendors || [],
    staffUsers: db.staffUsers,
    carriers: db.carriers,
    categories: categories.map((c: any) => ({ id: c.id, name: c.name })),
    catalogVariants,
    stocks: db.stocks,
    rentalStocks: db.rentalStocks || [],
    stockBatches: db.stockBatches || [],
    inwardInvoices: db.inwardInvoices || [],
    outboundPOs: db.outboundPOs || [],
    salesInvoices: db.salesInvoices || [],
    returnRecords: db.returnRecords || [],
    paymentEvents: db.paymentEvents || [],
    adjustmentLogs: enrichedAdjustmentLogs,
    transfers: db.transfers,
    stockRequests: db.stockRequests || [],
    factoryRequests: db.factoryRequests || [],
    vendorOutbounds: db.vendorOutbounds || [],
    orders,
    rentalProducts: coreDb.rentalProducts || [],
    rentalBookings: [
      ...(coreDb.rentalBookings || []),
      ...rawOrders
        .filter((ord: any) => String(ord?.source || '').toUpperCase() === 'POP' && ord?.orderType === 'RENTAL' && ord?.assignedWarehouseId && ord?.status !== 'CANCELLED')
        .map((ord: any) => ({
          id: `pop-rb-${ord.id}`,
          bookingNumber: ord.orderNumber || ord.id,
          productTitle: (ord.items || []).map((i: any) => i.productName || i.name).join(', ') || 'POP Rental Equipment',
          customerName: ord.shippingAddress?.fullName || ord.customerName || 'Farmer',
          customerMobile: ord.shippingAddress?.mobile || ord.customerMobile || '',
          village: ord.shippingAddress?.village || ord.shippingAddress?.district || '',
          address: ord.shippingAddress?.addressLine || '',
          assignedWarehouseId: ord.assignedWarehouseId,
          assignedWarehouseName: ord.assignedWarehouseName || getLocationName(db, ord.assignedWarehouseId),
          status: ord.status || 'ASSIGNED_TO_WAREHOUSE',
          startDate: (ord.createdAt || '').slice(0, 10),
          endDate: (ord.createdAt || '').slice(0, 10),
          totalAmount: ord.totalAmount || 0,
        })),
    ],
    serviceRequests: [
      ...(coreDb.serviceRequests || []),
      ...rawOrders
        .filter((ord: any) => String(ord?.source || '').toUpperCase() === 'POP' && ord?.orderType === 'SERVICE' && ord?.assignedWarehouseId && ord?.status !== 'CANCELLED')
        .map((ord: any) => ({
          id: `pop-sr-${ord.id}`,
          bookingNumber: ord.orderNumber || ord.id,
          serviceName: (ord.items || []).map((i: any) => i.productName || i.name).join(', ') || 'POP Rental Service',
          customerName: ord.shippingAddress?.fullName || ord.customerName || 'Farmer',
          customerMobile: ord.shippingAddress?.mobile || ord.customerMobile || '',
          village: ord.shippingAddress?.village || ord.shippingAddress?.district || '',
          address: ord.shippingAddress?.addressLine || '',
          assignedWarehouseId: ord.assignedWarehouseId,
          assignedWarehouseName: ord.assignedWarehouseName || getLocationName(db, ord.assignedWarehouseId),
          status: ord.status || 'ASSIGNED_TO_WAREHOUSE',
        })),
    ],
    popDeliverables,
    orderFulfillments: db.orderFulfillments,
    exceptions: db.exceptions,
    superAdminShipping,
  };
}

export function getFranchiseePortalState(franchiseeId: string) {
  const full = getFullPortalState();
  const franchisee = full.franchisees.find((f: any) => f.id === franchiseeId) || null;
  const linkedWarehouses = franchisee
    ? full.warehouses.filter((w: any) => (franchisee.linkedWarehouseIds || []).includes(w.id))
    : full.warehouses;

  const incomingTransfers: { transfer: any; group: any }[] = [];
  for (const t of full.transfers || []) {
    for (const g of t.groups || []) {
      if (g.destinationId === franchiseeId && !['DRAFT', 'CANCELLED'].includes(g.status)) {
        incomingTransfers.push({ transfer: t, group: g });
      }
    }
  }

  const supplySources = [
    ...full.warehouses
      .filter((w: any) => w.isActive)
      .map((w: any) => ({
        id: w.id,
        name: w.name,
        code: w.code,
        kind: 'WAREHOUSE' as LocationKind,
        tier: (w.tier === 'MAIN' ? 'MAIN' : 'BRANCH') as 'MAIN' | 'BRANCH',
        distanceKm: franchisee
          ? calculateDistanceKm(franchisee.latitude, franchisee.longitude, w.latitude, w.longitude)
          : 0,
      })),
    ...full.franchisees
      .filter((f: any) => f.isActive && f.id !== franchiseeId)
      .map((f: any) => ({
        id: f.id,
        name: f.name,
        code: f.code,
        kind: 'FRANCHISEE' as LocationKind,
        tier: 'FRANCHISEE' as const,
        distanceKm: franchisee
          ? calculateDistanceKm(franchisee.latitude, franchisee.longitude, f.latitude, f.longitude)
          : 0,
      })),
  ];

  return {
    franchisee,
    warehouses: full.warehouses,
    linkedWarehouses: linkedWarehouses.length > 0 ? linkedWarehouses : full.warehouses,
    supplySources,
    categories: full.categories,
    catalogVariants: full.catalogVariants,
    stocks: (full.stocks || []).filter((s: any) => s.locationId === franchiseeId),
    stockRequests: (full.stockRequests || []).filter((r: any) => r.franchiseeId === franchiseeId),
    incomingRequests: (full.stockRequests || []).filter((r: any) => r.targetWarehouseId === franchiseeId),
    incomingTransfers,
    orders: (full.orders || []).filter((o: any) => o.fulfillment?.franchiseeId === franchiseeId),
  };
}

export function computeOrderRoutePreview(orderId: string) {
  const db = readPortalDb();
  const warehouses = devDb.getWarehouses().filter((w) => w.isActive);
  const order = devDb.getOrderWithDetails(orderId);
  if (!order) return null;

  const addr = order.shippingAddress || {};
  const lat = Number(addr.gpsLatitude) || 15.3647;
  const lon = Number(addr.gpsLongitude) || 75.124;

  const items = (order.items || []).map((it: any) => ({
    productId: it.productId,
    variantId: it.variantId || `default-${it.productId}`,
    productName: it.productName || 'Item',
    variantName: it.variantName || 'Standard',
    qty: Number(it.quantity) || 1,
  }));

  const checkLocationStock = (locationId: string) => {
    const shortages: { productName: string; variantName: string; needed: number; available: number }[] = [];
    const itemStocks: { productName: string; variantName: string; needed: number; available: number; onHand: number; reserved: number }[] = [];
    let canFulfillAll = true;
    for (const item of items) {
      const row = db.stocks.find(
        (s) => s.locationId === locationId && s.productId === item.productId && s.variantId === item.variantId
      );
      const onHand = row ? row.onHand : 0;
      const reserved = row ? row.reserved : 0;
      const available = Math.max(0, onHand - reserved);
      itemStocks.push({
        productName: item.productName,
        variantName: item.variantName,
        needed: item.qty,
        available,
        onHand,
        reserved,
      });
      if (available < item.qty) {
        canFulfillAll = false;
        shortages.push({
          productName: item.productName,
          variantName: item.variantName,
          needed: item.qty,
          available,
        });
      }
    }
    return { canFulfillAll, shortages, itemStocks };
  };

  const warehousePreviews = warehouses
    .map((w) => {
      const meta = db.warehouseMeta.find((m) => m.warehouseId === w.id);
      const distanceKm = calculateDistanceKm(lat, lon, w.latitude, w.longitude);
      const stockCheck = checkLocationStock(w.id);
      return {
        locationId: w.id,
        locationKind: 'WAREHOUSE' as LocationKind,
        tier: meta?.tier || 'BRANCH',
        name: w.name,
        code: w.code,
        distanceKm,
        serviceable: distanceKm <= (w.serviceRadiusKm || 75) * 2,
        ...stockCheck,
      };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);

  const franchiseePreviews = db.franchisees
    .filter((f) => f.isActive)
    .map((f) => {
      const distanceKm = calculateDistanceKm(lat, lon, f.latitude, f.longitude);
      const stockCheck = checkLocationStock(f.id);
      return {
        locationId: f.id,
        locationKind: 'FRANCHISEE' as LocationKind,
        name: f.name,
        code: f.code,
        distanceKm,
        serviceable: distanceKm <= 60,
        linkedWarehouseIds: f.linkedWarehouseIds,
        ...stockCheck,
      };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);

  // Build eligible routes, prioritizing routes that can fulfill every line
  const routes: {
    id: string;
    pattern: RoutePattern;
    label: string;
    canFulfillAll: boolean;
    sourceLocationId: string;
    sourceName: string;
    branchLocationId?: string;
    branchName?: string;
    franchiseeId?: string;
    franchiseeName?: string;
    shortages: any[];
    distanceKm: number;
  }[] = [];

  for (const fr of franchiseePreviews) {
    if (fr.canFulfillAll) {
      routes.push({
        id: `route-fr-${fr.locationId}`,
        pattern: 'FRANCHISEE_DIRECT',
        label: `${fr.name} → Customer`,
        canFulfillAll: true,
        sourceLocationId: fr.locationId,
        sourceName: fr.name,
        franchiseeId: fr.locationId,
        franchiseeName: fr.name,
        shortages: [],
        distanceKm: fr.distanceKm,
      });
    }

    // Linked warehouses -> franchisee -> customer
    for (const whId of fr.linkedWarehouseIds) {
      const wh = warehousePreviews.find((w) => w.locationId === whId);
      if (!wh) continue;
      routes.push({
        id: `route-wh-fr-${wh.locationId}-${fr.locationId}`,
        pattern: 'WAREHOUSE_TO_FRANCHISEE',
        label: `${wh.name} → ${fr.name} → Customer`,
        canFulfillAll: wh.canFulfillAll,
        sourceLocationId: wh.locationId,
        sourceName: wh.name,
        franchiseeId: fr.locationId,
        franchiseeName: fr.name,
        shortages: wh.shortages,
        distanceKm: wh.distanceKm,
      });
    }

    // Branch relay: stocked warehouse -> linked branch -> franchisee -> customer
    const linkedBranches = warehousePreviews.filter(
      (b) => b.tier === 'BRANCH' && fr.linkedWarehouseIds.includes(b.locationId)
    );
    const stockedMains = warehousePreviews.filter((m) => m.tier === 'MAIN' && m.canFulfillAll);
    for (const branch of linkedBranches) {
      for (const main of stockedMains) {
        routes.push({
          id: `route-relay-${main.locationId}-${branch.locationId}-${fr.locationId}`,
          pattern: 'BRANCH_RELAY',
          label: `${main.name} → ${branch.name} → ${fr.name} → Customer`,
          canFulfillAll: true,
          sourceLocationId: main.locationId,
          sourceName: main.name,
          branchLocationId: branch.locationId,
          branchName: branch.name,
          franchiseeId: fr.locationId,
          franchiseeName: fr.name,
          shortages: [],
          distanceKm: branch.distanceKm,
        });
      }
    }
  }

  // Carrier direct routes from warehouses
  for (const wh of warehousePreviews) {
    routes.push({
      id: `route-carrier-${wh.locationId}`,
      pattern: 'CARRIER_DIRECT',
      label: `${wh.name} → Customer (Delivery Channel Partner)`,
      canFulfillAll: wh.canFulfillAll,
      sourceLocationId: wh.locationId,
      sourceName: wh.name,
      shortages: wh.shortages,
      distanceKm: wh.distanceKm,
    });
  }

  // Sort: full fulfillment first, then shortest distance
  routes.sort((a, b) => {
    if (a.canFulfillAll !== b.canFulfillAll) return a.canFulfillAll ? -1 : 1;
    return a.distanceKm - b.distanceKm;
  });

  return {
    orderId,
    orderNumber: order.orderNumber,
    warehousePreviews,
    franchiseePreviews,
    routes,
  };
}

export function findDriverByCredentials(loginId: string, password: string) {
  const db = readPortalDb();
  const core = readDb();
  const lid = String(loginId || '').trim().toLowerCase();
  const pwd = String(password || '').trim();
  if (!lid || !pwd) return null;

  for (const meta of db.warehouseMeta || []) {
    for (const drv of meta.drivers || []) {
      if (drv.isActive === false) continue;
      const matchesId =
        String(drv.loginId || '').toLowerCase() === lid ||
        String(drv.phone || '').replace(/\D/g, '').endsWith(lid.replace(/\D/g, '') || '__nomatch__');
      const expectedPwd = drv.password || 'driver@123';
      if (matchesId && expectedPwd === pwd) {
        const wh = (core.warehouses || []).find((w) => w.id === meta.warehouseId);
        return {
          driver: drv,
          warehouseId: meta.warehouseId,
          warehouseName: wh?.name || getLocationName(db, meta.warehouseId),
        };
      }
    }
  }
  return null;
}

function computeRoadDistance(lat1?: number, lon1?: number, lat2?: number, lon2?: number) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return null;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const straight = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distanceKm = Math.round(straight * 1.25 * 10) / 10;
  const durationMinutes = Math.max(5, Math.round((distanceKm / 45) * 60));
  const mapUrl = `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${lat1}%2C${lon1}%3B${lat2}%2C${lon2}`;
  return { distanceKm, durationMinutes, mapUrl };
}

function approxCoordsForText(text?: string, pincode?: string): { lat: number; lng: number } | null {
  const lower = String(text || '').toLowerCase();
  const pin = String(pincode || '').replace(/\D/g, '');
  const map: Record<string, { lat: number; lng: number }> = {
    hubballi: { lat: 15.3647, lng: 75.124 },
    dharwad: { lat: 15.4589, lng: 75.0078 },
    belagavi: { lat: 15.8497, lng: 74.4977 },
    davanagere: { lat: 14.4644, lng: 75.9218 },
    haveri: { lat: 14.7954, lng: 75.4018 },
    byadgi: { lat: 14.6776, lng: 75.4876 },
    mandya: { lat: 12.5218, lng: 76.8951 },
    mysuru: { lat: 12.2958, lng: 76.6394 },
    bengaluru: { lat: 12.9716, lng: 77.5946 },
    '580': { lat: 15.3647, lng: 75.124 },
    '581': { lat: 14.7954, lng: 75.4018 },
    '590': { lat: 15.8497, lng: 74.4977 },
    '577': { lat: 14.4644, lng: 75.9218 },
    '571': { lat: 12.5218, lng: 76.8951 },
  };
  for (const [k, v] of Object.entries(map)) {
    if (k.length > 3 && lower.includes(k)) return v;
  }
  if (pin.length >= 3 && map[pin.slice(0, 3)]) return map[pin.slice(0, 3)];
  return null;
}

export function getDriverPortalState(driverId: string, warehouseId?: string) {
  const full = getFullPortalState();
  let matchedDriver: any = null;
  let matchedWh: any = null;

  for (const wh of full.warehouses || []) {
    if (warehouseId && wh.id !== warehouseId) continue;
    const found = (wh.drivers || []).find((d: any) => d.id === driverId);
    if (found) {
      matchedDriver = found;
      matchedWh = wh;
      break;
    }
  }

  if (!matchedDriver) return null;
  const driverPhoneNorm = String(matchedDriver.phone || '').replace(/\D/g, '').slice(-10);
  const driverNameLower = String(matchedDriver.name || '').trim().toLowerCase();

  // Job 1: Assigned Warehouse-to-Warehouse / Warehouse-to-Franchisee Stock Transfer Trips
  const assignedTransfers: { transfer: any; group: any }[] = [];
  for (const t of full.transfers || []) {
    for (const g of t.groups || []) {
      if (g.transportMethod !== 'OWN_VEHICLE') continue;
      if (['DRAFT', 'CANCELLED'].includes(g.status)) continue;
      const matchById = g.assignedDriverId === matchedDriver.id;
      const matchByPhone =
        !g.assignedDriverId &&
        driverPhoneNorm &&
        String(g.driverMobile || '').replace(/\D/g, '').slice(-10) === driverPhoneNorm;
      const matchByName =
        !g.assignedDriverId &&
        !driverPhoneNorm &&
        String(g.driverName || '').trim().toLowerCase() === driverNameLower;
      if (matchById || matchByPhone || matchByName) {
        const srcWh = (full.warehouses || []).find((w: any) => w.id === t.sourceWarehouseId);
        const destLoc =
          (full.warehouses || []).find((w: any) => w.id === g.destinationId) ||
          (full.franchisees || []).find((f: any) => f.id === g.destinationId);
        const route = computeRoadDistance(
          Number(srcWh?.latitude),
          Number(srcWh?.longitude),
          Number(destLoc?.latitude),
          Number(destLoc?.longitude)
        );
        assignedTransfers.push({
          transfer: t,
          group: {
            ...g,
            distanceKm: route?.distanceKm ?? null,
            durationMinutes: route?.durationMinutes ?? null,
            mapUrl: route?.mapUrl ?? null,
          },
        });
      }
    }
  }

  // Job 2: Assigned Direct-to-Customer Orders (E-Commerce)
  const assignedOrders = (full.orders || [])
    .filter((o: any) => {
      const f = o.fulfillment;
      if (!f) return false;
      if (['CANCELLED'].includes(String(o.status || '').toUpperCase())) return false;
      const leg = f.legs?.[0];
      const matchById = f.assignedDriverId === matchedDriver.id;
      const matchByPhone =
        !f.assignedDriverId &&
        driverPhoneNorm &&
        String(f.driverMobile || leg?.driverMobile || '').replace(/\D/g, '').slice(-10) === driverPhoneNorm;
      return matchById || matchByPhone;
    })
    .map((o: any) => {
      const f = o.fulfillment;
      const whLoc =
        (full.warehouses || []).find((w: any) => w.id === (f?.sourceLocationId || o.assignedWarehouseId)) ||
        matchedWh;
      const custCoords =
        o.shippingAddress?.gpsLatitude && o.shippingAddress?.gpsLongitude
          ? { lat: Number(o.shippingAddress.gpsLatitude), lng: Number(o.shippingAddress.gpsLongitude) }
          : approxCoordsForText(
              `${o.shippingAddress?.village || ''} ${o.shippingAddress?.taluk || ''} ${o.shippingAddress?.district || ''}`,
              o.shippingAddress?.pincode
            );
      const route = computeRoadDistance(
        Number(whLoc?.latitude),
        Number(whLoc?.longitude),
        custCoords?.lat,
        custCoords?.lng
      );
      return {
        ...o,
        distanceKm: o.shippingAddress?.estimatedDistanceKm ?? route?.distanceKm ?? null,
        durationMinutes: route?.durationMinutes ?? null,
        mapUrl: route?.mapUrl ?? null,
      };
    });

  // Job 2b: Assigned Rental & Service Dispatches
  const assignedRentals = (full.rentalBookings || []).filter(
    (rb: any) => rb.assignedDriverId === matchedDriver.id
  );
  const assignedServices = (full.serviceRequests || []).filter(
    (sr: any) => sr.assignedDriverId === matchedDriver.id
  );

  return {
    driver: {
      id: matchedDriver.id,
      name: matchedDriver.name,
      phone: matchedDriver.phone,
      licenseNo: matchedDriver.licenseNo || '',
      vehicleNo: matchedDriver.vehicleNo || '',
      loginId: matchedDriver.loginId || '',
    },
    warehouse: {
      id: matchedWh.id,
      name: matchedWh.name,
      code: matchedWh.code,
      address: matchedWh.address,
    },
    assignedTransfers,
    assignedOrders,
    assignedRentals,
    assignedServices,
  };
}

export function reconcileWaitingOrdersForLocation(
  db: WarehousePortalDb,
  locationId: string,
  now = new Date().toISOString()
): string[] {
  const unblocked: string[] = [];
  if (!locationId || !Array.isArray(db.orderFulfillments)) return unblocked;

  const isFranchisee = (db.franchisees || []).some((f) => f.id === locationId);
  const waiting = db.orderFulfillments.filter(
    (f) => f.status === 'WAITING_FOR_STOCK' && (f.franchiseeId === locationId || (!f.franchiseeId && f.sourceLocationId === locationId))
  );

  for (const ful of waiting) {
    const order = devDb.getOrderWithDetails(ful.orderId);
    const items = order?.items || [];
    if (items.length === 0) continue;

    let allCovered = true;
    for (const it of items) {
      const varId = it.variantId || `default-${it.productId}`;
      const row = db.stocks.find(
        (s) => s.locationId === locationId && s.productId === it.productId && s.variantId === varId
      );
      const avail = row ? Math.max(0, (row.onHand || 0) - (row.reserved || 0)) : 0;
      if (avail < (it.quantity || 1)) {
        allCovered = false;
        break;
      }
    }

    if (allCovered) {
      const nextStatus = isFranchisee ? 'READY_FOR_DELIVERY' : 'READY_FOR_DISPATCH';
      ful.status = nextStatus;
      ful.updatedAt = now;
      if (ful.legs?.[0]) {
        ful.legs[0].status = nextStatus;
      }
      unblocked.push(ful.orderNumber);
    }
  }
  return unblocked;
}

export { generateOtp, syncCoreWarehouseStock };
