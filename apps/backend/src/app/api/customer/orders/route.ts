import { NextRequest, NextResponse } from 'next/server';
import { devDb } from '@/lib/dev-db';
import { dataStore } from '@/lib/store';
import { requireAuth } from '@/lib/auth-server';
import { getLocationName, readPortalDb } from '@/lib/warehouse-portal-store';

function attachOrderFulfillment(order: any, portalDb: ReturnType<typeof readPortalDb>) {
  const ful = (portalDb.orderFulfillments || []).find((f) => f.orderId === order.id);
  const leg = ful?.legs?.[0] as any;
  const assignedLocId = ful?.franchiseeId || ful?.sourceLocationId || order.assignedWarehouseId || '';
  const isTerminal = ['DELIVERED', 'COMPLETED', 'CANCELLED', 'RETURNED'].includes(
    String(ful?.status || order.status || '').toUpperCase()
  );
  return {
    ...order,
    status: ful?.status === 'DELIVERED' ? 'DELIVERED' : ful?.status === 'OUT_FOR_DELIVERY' ? 'OUT_FOR_DELIVERY' : ful?.status === 'IN_TRANSIT' ? 'DISPATCHED' : order.status,
    fulfillmentStatus: ful?.status || null,
    assignedWarehouseName: assignedLocId
      ? getLocationName(portalDb, assignedLocId)
      : order.assignedWarehouseName || null,
    customerOtpCode: !isTerminal && ful?.customerOtpCode ? ful.customerOtpCode : null,
    driverName: ful?.driverName || leg?.driverName || null,
    driverMobile: ful?.driverMobile || leg?.driverMobile || null,
    vehicleNumber: ful?.vehicleNumber || leg?.vehicleNumber || null,
    carrierName: ful?.carrierName || null,
    awbNumber: ful?.awbNumber || null,
    trackingUrl: ful?.trackingUrl || null,
    deliveryReceiptNumber: ful?.deliveryReceiptNumber || null,
  };
}

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if ('errorResponse' in auth) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const orderId = searchParams.get('id');
  const currentUserId = auth.user.id;
  const portalDb = readPortalDb();

  if (orderId) {
    const details = devDb.getOrderWithDetails(orderId);
    const storeOrder = dataStore.orders.find((o: any) => o.id === orderId);
    let target: any = details || storeOrder;

    if (!target) {
      const rental: any = ((devDb as any).data?.rentalBookings || []).find(
        (r: any) => r.id === orderId || r.bookingNumber === orderId || r.bookingCode === orderId
      );
      if (rental) {
        const rentAmt = Number(rental.rentAmount || rental.rentalAmount || 0);
        const depositAmt = Number(rental.securityDeposit || 0);
        const totalAmount = Number(rental.totalUpfront || (rentAmt + depositAmt) || 0);
        const basis = String(rental.rentalBasis || rental.pricingTier || 'DAILY').toUpperCase();
        const isHourly = basis === 'HOURLY';
        const qty = isHourly ? Number(rental.totalHours || 1) : Number(rental.totalDays || 1);
        const unitRate = isHourly
          ? Number(rental.hourlyRate || (qty > 0 ? Math.round(rentAmt / qty) : rentAmt))
          : Number(rental.dailyRate || (qty > 0 ? Math.round(rentAmt / qty) : rentAmt));
        const st = String(rental.status || 'PENDING_APPROVAL').toUpperCase();
        target = {
          id: rental.id,
          orderNumber: rental.bookingNumber || rental.bookingCode || rental.id,
          userId: rental.userId,
          orderType: 'RENTAL',
          status: st,
          paymentStatus: st === 'CANCELLED' ? (rental.paymentStatus === 'PAID' ? 'REFUNDED' : 'UNPAID') : (rental.paymentStatus || 'PENDING'),
          paymentMethod: rental.paymentMethod || 'UPI',
          subtotalAmount: totalAmount,
          taxAmount: 0,
          deliveryFee: 0,
          discountAmount: 0,
          totalAmount,
          createdAt: rental.createdAt || new Date().toISOString(),
          refundId: rental.refundId,
          refundStatus: rental.refundStatus,
          refundAmount: rental.refundAmount,
          refundedAt: rental.refundedAt,
          cancellationReason: rental.cancellationReason,
          cancelledAt: rental.cancelledAt,
          invoiceGenerated: Boolean(rental.invoiceGenerated || ['APPROVED', 'ACTIVE', 'COMPLETED', 'CANCELLED'].includes(st)),
          invoiceNumber: rental.invoiceNumber || (['APPROVED', 'ACTIVE', 'COMPLETED', 'CANCELLED'].includes(st) ? `INV-${String(rental.bookingNumber || rental.bookingCode || rental.id).replace(/^(AGM|RNT|SRV)-?/i, '')}` : undefined),
          billHistory: devDb.ensureBillHistory({ ...rental, orderType: 'RENTAL' }),
          shippingAddress: {
            fullName: rental.customerName || 'Customer',
            mobile: rental.customerMobile || '',
            addressLine: rental.deliveryAddress || 'Doorstep Farm Delivery',
            district: rental.district || 'Karnataka',
            pincode: rental.pincode || '',
          },
          warehouse: { name: rental.warehouseName || 'Hubballi Central Dark Warehouse' },
          items: [
            {
              id: rental.rentalProductId || rental.id,
              productName: rental.productTitle || rental.machineTitle || 'Agricultural Equipment Rental',
              variantTitle: `${isHourly ? `${qty} Hr(s)` : `${qty} Day(s)`} • ${rental.startDate || ''} to ${rental.endDate || ''}`,
              sku: rental.rentalProductId || 'RENTAL',
              categoryName: 'Equipment Rental',
              quantity: qty,
              unitPrice: unitRate,
              totalPrice: rentAmt,
              specifications: (() => {
                const rp: any = ((devDb as any).data?.rentalProducts || []).find(
                  (r: any) => r.id === rental.rentalProductId || r.slug === rental.rentalProductId || r.title === rental.productTitle
                );
                const list: { label: string; value: string }[] = [
                  { label: 'Duration', value: `${qty} ${isHourly ? 'Hour(s)' : 'Day(s)'} (${basis})` },
                  ...(rental.startDate || rental.endDate
                    ? [{ label: 'Schedule', value: `${rental.startDate || ''} to ${rental.endDate || ''}` }]
                    : []),
                  ...(rp?.category ? [{ label: 'Category', value: String(rp.category) }] : []),
                  ...(rp?.fuelType ? [{ label: 'Fuel / Power', value: String(rp.fuelType) }] : []),
                  ...(rp?.suitableFor ? [{ label: 'Suitable For', value: String(rp.suitableFor) }] : []),
                  ...(rp?.weightKg ? [{ label: 'Weight', value: `${rp.weightKg} kg` }] : []),
                ];
                if (rp?.specifications && typeof rp.specifications === 'object') {
                  Object.entries(rp.specifications).forEach(([k, v]) => {
                    if (v) list.push({ label: k, value: String(v) });
                  });
                }
                return list;
              })(),
            },
            ...(depositAmt > 0
              ? [
                  {
                    id: `${rental.id}-deposit`,
                    productName: 'Refundable Security Deposit',
                    variantTitle: `Deposit Status: ${rental.depositRefundStatus || 'HELD'}`,
                    sku: 'SEC-DEPOSIT',
                    quantity: 1,
                    unitPrice: depositAmt,
                    totalPrice: depositAmt,
                  },
                ]
              : []),
          ],
        };
      }
    }

    if (!target) {
      const service: any = ((devDb as any).data?.serviceRequests || []).find(
        (s: any) => s.id === orderId || s.requestCode === orderId
      );
      if (service) {
        const totalAmount = Number(service.estimatedCost || service.advancePaid || 0);
        const st = String(service.status || 'REQUESTED').toUpperCase();
        target = {
          id: service.id,
          orderNumber: service.requestCode || service.id,
          userId: service.userId,
          orderType: 'SERVICE',
          status: st,
          paymentStatus: st === 'CANCELLED' ? (service.paymentStatus === 'PAID' ? 'REFUNDED' : 'UNPAID') : (service.paymentStatus || 'PAID'),
          paymentMethod: service.paymentMethod || 'UPI',
          subtotalAmount: totalAmount,
          taxAmount: 0,
          deliveryFee: 0,
          discountAmount: 0,
          totalAmount,
          createdAt: service.createdAt || new Date().toISOString(),
          refundId: service.refundId,
          refundStatus: service.refundStatus,
          refundAmount: service.refundAmount,
          refundedAt: service.refundedAt,
          cancellationReason: service.cancellationReason,
          cancelledAt: service.cancelledAt,
          invoiceGenerated: Boolean(service.invoiceGenerated || ['APPROVED', 'ASSIGNED', 'IN_PROGRESS', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].includes(st)),
          invoiceNumber: service.invoiceNumber || (['APPROVED', 'ASSIGNED', 'IN_PROGRESS', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].includes(st) ? `INV-${String(service.requestCode || service.id).replace(/^(AGM|RNT|SRV)-?/i, '')}` : undefined),
          billHistory: devDb.ensureBillHistory({ ...service, orderType: 'SERVICE' }),
          shippingAddress: {
            fullName: service.customerName || 'Customer',
            mobile: service.customerMobile || '',
            addressLine: service.address || service.village || 'Farm Location',
            district: service.district || 'Karnataka',
            pincode: service.pincode || '',
          },
          warehouse: { name: service.district ? `${service.district} Dispatch Hub` : 'Hubballi Dispatch Hub' },
          items: [
            {
              id: service.serviceId || service.id,
              productName: service.serviceName || service.jobWorkName || 'Farm Service Booking',
              variantTitle: `${service.bookingBasis || 'ACRE'} • ${service.preferredDate || ''}`,
              sku: service.serviceId || 'SERVICE',
              categoryName: service.category || 'Farm Service',
              quantity: 1,
              unitPrice: totalAmount,
              totalPrice: totalAmount,
              specifications: [
                ...(service.category ? [{ label: 'Service Type', value: String(service.category) }] : []),
                { label: 'Booking Basis', value: String(service.bookingBasis || 'ACRE') },
                ...(service.acres || service.area || service.units
                  ? [{ label: 'Area / Units', value: String(service.acres || service.area || service.units) }]
                  : []),
                ...(service.preferredDate ? [{ label: 'Preferred Date', value: String(service.preferredDate) }] : []),
                ...(service.timeSlot ? [{ label: 'Time Slot', value: String(service.timeSlot) }] : []),
                ...(service.cropType ? [{ label: 'Crop', value: String(service.cropType) }] : []),
                ...(service.equipmentName || service.machineType
                  ? [{ label: 'Equipment', value: String(service.equipmentName || service.machineType) }]
                  : []),
                ...(service.notes ? [{ label: 'Instructions', value: String(service.notes) }] : []),
              ],
            },
          ],
        };
      }
    }

    if (!target) {
      return NextResponse.json({ success: false, message: 'Order not found' }, { status: 404 });
    }
    const userRole = String(auth.user.role || '').toUpperCase();
    const isPrivilegedRole = ['ADMIN', 'SUPER_ADMIN', 'WAREHOUSE', 'FRANCHISEE'].includes(userRole);
    if ((target as any).userId !== currentUserId && !isPrivilegedRole) {
      return NextResponse.json({ success: false, message: 'Forbidden: Order belongs to another user' }, { status: 403 });
    }
    return NextResponse.json({ success: true, data: attachOrderFulfillment(target, portalDb) });
  }

  // 1. Shop Product Orders
  const dbOrders = devDb
    .getOrders(currentUserId)
    .map((o) => devDb.getOrderWithDetails(o.id))
    .filter(Boolean)
    .map((o: any) => ({
      ...attachOrderFulfillment(o, portalDb),
      orderType: 'PRODUCT',
      originLabel: 'Shop Product',
    }));

  const seenOrderIds = new Set(dbOrders.map((o: any) => o.id));
  const memOrders = dataStore.orders
    .filter((o: any) => o.userId === currentUserId && !seenOrderIds.has(o.id))
    .map((o: any) => ({
      ...attachOrderFulfillment(o, portalDb),
      orderType: 'PRODUCT',
      originLabel: 'Shop Product',
    }));

  // 2. Equipment Rental Bookings
  const rentalOrders = devDb.getRentalBookings({ userId: currentUserId }).map((r: any) => ({
    id: r.id,
    orderNumber: r.bookingCode || r.id,
    userId: r.userId,
    orderType: 'RENTAL',
    originLabel: 'Rent Equipment',
    status: r.status || 'PENDING_APPROVAL',
    paymentStatus: String(r.status || '').toUpperCase() === 'CANCELLED' ? (r.paymentStatus === 'PAID' ? 'REFUNDED' : 'UNPAID') : (r.paymentStatus || 'PENDING'),
    paymentMethod: r.paymentMethod || 'UPI',
    totalAmount: Number(r.totalUpfront || r.rentalAmount || 0),
    invoiceGenerated: Boolean(r.invoiceGenerated || ['APPROVED', 'ACTIVE', 'COMPLETED', 'CANCELLED'].includes(String(r.status || '').toUpperCase())),
    invoiceNumber: r.invoiceNumber,
    billHistory: devDb.ensureBillHistory({ ...r, orderType: 'RENTAL' }),
    createdAt: r.createdAt,
    assignedWarehouseName: r.warehouseName || 'Regional Hub',
    cancellationReason: r.cancellationReason,
    cancelledAt: r.cancelledAt,
    refundId: r.refundId,
    refundStatus: r.refundStatus,
    refundAmount: r.refundAmount,
    refundedAt: r.refundedAt,
    items: [
      {
        id: r.rentalProductId || r.id,
        productName: r.machineTitle || 'Agricultural Equipment Rental',
        variantTitle: `${r.rentalBasis === 'HOURLY' ? `${r.totalHours || 1} Hr(s)` : `${r.totalDays || 1} Day(s)`} • ${r.startDate || ''}`,
        quantity: 1,
        totalPrice: Number(r.totalUpfront || r.rentalAmount || 0),
        image: r.machineImage || '/images/products/agrimart/product_1646_2.jpg',
      },
    ],
    shippingAddress: {
      fullName: r.customerName,
      mobile: r.customerMobile,
      addressLine: r.deliveryAddress,
      pincode: r.pincode,
    },
  }));

  // 3. Farm Service Bookings
  const serviceOrders = devDb.getServiceRequests({ userId: currentUserId }).map((s: any) => ({
    id: s.id,
    orderNumber: s.requestCode || s.id,
    userId: s.userId,
    orderType: 'SERVICE',
    originLabel: 'Rent Service',
    status: s.status || 'REQUESTED',
    paymentStatus: String(s.status || '').toUpperCase() === 'CANCELLED' ? (s.paymentStatus === 'PAID' ? 'REFUNDED' : 'UNPAID') : (s.paymentStatus || 'PAID'),
    paymentMethod: s.paymentMethod || 'UPI',
    totalAmount: Number(s.estimatedCost || s.advancePaid || 0),
    invoiceGenerated: Boolean(s.invoiceGenerated || ['APPROVED', 'ASSIGNED', 'IN_PROGRESS', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].includes(String(s.status || '').toUpperCase())),
    invoiceNumber: s.invoiceNumber,
    billHistory: devDb.ensureBillHistory({ ...s, orderType: 'SERVICE' }),
    createdAt: s.createdAt,
    assignedWarehouseName: s.district || 'Field Dispatch Hub',
    cancellationReason: s.cancellationReason,
    cancelledAt: s.cancelledAt,
    refundId: s.refundId,
    refundStatus: s.refundStatus,
    refundAmount: s.refundAmount,
    refundedAt: s.refundedAt,
    items: [
      {
        id: s.serviceId || s.id,
        productName: s.serviceName || s.jobWorkName || 'Farm Service Booking',
        variantTitle: `${s.bookingBasis || 'ACRE'} • ${s.preferredDate || ''}`,
        quantity: 1,
        totalPrice: Number(s.estimatedCost || s.advancePaid || 0),
        image: s.photoUrl || '/images/gallery/03-tractor-soil.jpg',
      },
    ],
    shippingAddress: {
      fullName: s.customerName,
      mobile: s.customerMobile,
      addressLine: s.address,
      pincode: s.pincode,
    },
  }));

  const unified = [...memOrders, ...dbOrders, ...rentalOrders, ...serviceOrders].sort(
    (a: any, b: any) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );

  return NextResponse.json({ success: true, count: unified.length, data: unified });
}
