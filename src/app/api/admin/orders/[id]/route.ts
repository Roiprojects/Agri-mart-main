import { NextResponse } from 'next/server';
import { devDb } from '@/lib/dev-db';

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const order = devDb.getOrderWithDetails(id);
    if (order) {
      return NextResponse.json({
        success: true,
        data: { ...order, orderType: 'PRODUCT', originLabel: 'Shop Product' },
      });
    }

    const allUsers = (devDb as any).data?.users || [];

    // Check Rental Bookings
    const rental: any = ((devDb as any).data?.rentalBookings || []).find(
      (r: any) => r.id === id || r.bookingNumber === id || r.bookingCode === id
    );
    if (rental) {
      const user = allUsers.find((u: any) => u.id === rental.userId);
      const rentAmt = Number(rental.rentAmount || rental.rentalAmount || 0);
      const depositAmt = Number(rental.securityDeposit || 0);
      const totalAmount = Number(rental.totalUpfront || (rentAmt + depositAmt) || 0);
      const st = String(rental.status || 'PENDING_APPROVAL').toUpperCase();
      const basis = String(rental.rentalBasis || rental.pricingTier || 'DAILY').toUpperCase();
      const isHourly = basis === 'HOURLY';
      const qty = isHourly ? Number(rental.totalHours || 1) : Number(rental.totalDays || 1);
      const unitRate = isHourly
        ? Number(rental.hourlyRate || (qty > 0 ? Math.round(rentAmt / qty) : rentAmt))
        : Number(rental.dailyRate || (qty > 0 ? Math.round(rentAmt / qty) : rentAmt));
      const durationLabel = isHourly
        ? `${qty} Hour(s) @ ₹${unitRate}/hr${rental.preferredTimeSlot ? ` (${rental.preferredTimeSlot})` : ''}`
        : basis === 'WEEKLY'
        ? `${Math.max(1, Math.round(qty / 7))} Week(s) (${qty} Days)`
        : basis === 'MONTHLY'
        ? `${Math.max(1, Math.round(qty / 30))} Month(s) (${qty} Days)`
        : `${qty} Day(s) @ ₹${unitRate}/day`;

      const totalUnits = Number(
        ((devDb as any).data?.rentalProducts || []).find((rp: any) => rp.id === rental.rentalProductId)
          ?.totalFleetUnits ?? 5
      );
      const activeCount = ((devDb as any).data?.rentalBookings || []).filter(
        (b: any) =>
          b.rentalProductId === rental.rentalProductId &&
          b.id !== rental.id &&
          ['PENDING_APPROVAL', 'APPROVED', 'ACTIVE'].includes(String(b.status || '').toUpperCase())
      ).length;
      const availableUnits = Math.max(0, totalUnits - activeCount);

      const billItems: any[] = [
        {
          id: rental.rentalProductId || rental.id,
          productName: rental.productTitle || rental.machineTitle || 'Agricultural Equipment Rental',
          variantTitle: `${durationLabel} • ${rental.startDate || ''} to ${rental.endDate || ''}`,
          quantity: qty,
          unitPrice: unitRate,
          totalPrice: rentAmt,
          availableUnits,
          totalUnits,
        },
      ];
      if (depositAmt > 0) {
        billItems.push({
          id: `${rental.id}-deposit`,
          productName: 'Refundable Security Deposit',
          variantTitle: `Deposit Status: ${rental.depositRefundStatus || 'HELD'}`,
          quantity: 1,
          unitPrice: depositAmt,
          totalPrice: depositAmt,
        });
      }

      return NextResponse.json({
        success: true,
        data: {
          id: rental.id,
          orderNumber: rental.bookingNumber || rental.bookingCode || rental.id,
          userId: rental.userId,
          orderType: 'RENTAL',
          originLabel: 'Rent Equipment',
          status: st,
          paymentStatus:
            st === 'CANCELLED'
              ? rental.paymentStatus === 'PAID'
                ? 'REFUNDED'
                : 'UNPAID'
              : rental.paymentStatus || 'PENDING',
          paymentMethod: rental.paymentMethod || 'UPI',
          subtotalAmount: totalAmount,
          taxAmount: 0,
          deliveryFee: 0,
          discountAmount: 0,
          totalAmount,
          trackingNumber: rental.trackingNumber || '',
          courierName: rental.courierName || '',
          assignedWarehouseName: rental.warehouseName || 'Hubballi Central Dark Warehouse',
          assignmentMode: 'AUTO',
          createdAt: rental.createdAt || new Date().toISOString(),
          refundId: rental.refundId,
          refundStatus: rental.refundStatus,
          refundAmount: rental.refundAmount,
          refundedAt: rental.refundedAt,
          cancellationReason: rental.cancellationReason,
          cancelledAt: rental.cancelledAt,
          stockVerified: Boolean(rental.stockVerified),
          invoiceGenerated: Boolean(rental.invoiceGenerated || ['APPROVED', 'ACTIVE', 'COMPLETED', 'CANCELLED'].includes(st)),
          invoiceNumber: rental.invoiceNumber,
          billHistory: devDb.ensureBillHistory({ ...rental, orderType: 'RENTAL' }),
          availableUnits,
          totalUnits,
          user: {
            name: rental.customerName || user?.name || 'Registered Farmer',
            mobile: rental.customerMobile || user?.mobile || '',
            email: user?.email || '',
          },
          shippingAddress: {
            fullName: rental.customerName || user?.name || 'Customer',
            mobile: rental.customerMobile || user?.mobile || '',
            addressLine: rental.deliveryAddress || 'Farm Gate Delivery',
            district: rental.district || 'Karnataka',
            pincode: rental.pincode || '',
          },
          warehouse: { name: rental.warehouseName || 'Hubballi Central Dark Warehouse' },
          items: billItems,
        },
      });
    }

    // Check Farm Service Requests
    const service: any = ((devDb as any).data?.serviceRequests || []).find(
      (s: any) => s.id === id || s.requestCode === id
    );
    if (service) {
      const user = allUsers.find((u: any) => u.id === service.userId);
      const totalAmount = Number(service.estimatedCost || service.advancePaid || 0);
      const st = String(service.status || 'REQUESTED').toUpperCase();
      return NextResponse.json({
        success: true,
        data: {
          id: service.id,
          orderNumber: service.requestCode || service.id,
          userId: service.userId,
          orderType: 'SERVICE',
          originLabel: 'Rent Service',
          status: st,
          paymentStatus: st === 'CANCELLED' ? 'REFUNDED' : (service.paymentStatus || 'PAID'),
          paymentMethod: service.paymentMethod || 'UPI',
          subtotalAmount: totalAmount,
          taxAmount: 0,
          deliveryFee: 0,
          discountAmount: 0,
          totalAmount,
          trackingNumber: service.trackingNumber || '',
          courierName: service.courierName || '',
          assignedWarehouseName: service.district ? `${service.district} Dispatch Hub` : 'Hubballi Dispatch Hub',
          assignmentMode: 'AUTO',
          createdAt: service.createdAt || new Date().toISOString(),
          refundId: service.refundId,
          refundStatus: service.refundStatus,
          refundAmount: service.refundAmount,
          refundedAt: service.refundedAt,
          cancellationReason: service.cancellationReason,
          cancelledAt: service.cancelledAt,
          stockVerified: Boolean(service.stockVerified),
          invoiceGenerated: Boolean(service.invoiceGenerated || ['APPROVED', 'ASSIGNED', 'IN_PROGRESS', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].includes(st)),
          invoiceNumber: service.invoiceNumber,
          billHistory: devDb.ensureBillHistory({ ...service, orderType: 'SERVICE' }),
          availableUnits: 1,
          totalUnits: 1,
          user: {
            name: service.customerName || user?.name || 'Registered Farmer',
            mobile: service.customerMobile || user?.mobile || '',
            email: user?.email || '',
          },
          shippingAddress: {
            fullName: service.customerName || user?.name || 'Customer',
            mobile: service.customerMobile || user?.mobile || '',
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
              quantity: 1,
              unitPrice: totalAmount,
              totalPrice: totalAmount,
            },
          ],
        },
      });
    }

    return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const orders = (devDb as any).data?.orders || [];
    const rentals = (devDb as any).data?.rentalBookings || [];
    const services = (devDb as any).data?.serviceRequests || [];

    const prodOrder = orders.find((o: any) => o.id === id || o.orderNumber === id);
    const rentalOrder = !prodOrder ? rentals.find((r: any) => r.id === id || r.bookingCode === id) : null;
    const serviceOrder = !prodOrder && !rentalOrder ? services.find((s: any) => s.id === id || s.requestCode === id) : null;

    const order: any = prodOrder || rentalOrder || serviceOrder;
    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    const nowIso = new Date().toISOString();
    const prevStatus = String(order.status || '').toUpperCase();
    const prevPaymentStatus = String(order.paymentStatus || (prodOrder ? 'PENDING' : 'PAID')).toUpperCase();
    let nextStatus = body.status ? String(body.status).toUpperCase() : prevStatus;
    let nextPaymentStatus = body.paymentStatus ? String(body.paymentStatus).toUpperCase() : prevPaymentStatus;
    const orderTotal = Number(order.totalAmount || order.totalUpfront || order.rentalAmount || order.estimatedCost || order.advancePaid || 0);
    const orderNum = order.orderNumber || order.bookingNumber || order.bookingCode || order.requestCode || order.id;

    // Stock availability check for Rentals before approval
    let rentalAvailableUnits = 1;
    if (rentalOrder) {
      const totalUnits = Number(
        ((devDb as any).data?.rentalProducts || []).find((rp: any) => rp.id === rentalOrder.rentalProductId)
          ?.totalFleetUnits ?? 5
      );
      const activeCount = ((devDb as any).data?.rentalBookings || []).filter(
        (b: any) =>
          b.rentalProductId === rentalOrder.rentalProductId &&
          b.id !== rentalOrder.id &&
          ['PENDING_APPROVAL', 'APPROVED', 'ACTIVE'].includes(String(b.status || '').toUpperCase())
      ).length;
      rentalAvailableUnits = Math.max(0, totalUnits - activeCount);
    }

    const isApprovingRentalOrService =
      Boolean(body.approveBooking) ||
      ((rentalOrder || serviceOrder) &&
        prevStatus !== nextStatus &&
        ['APPROVED', 'ACTIVE', 'ASSIGNED', 'IN_PROGRESS', 'CONFIRMED'].includes(nextStatus));

    if (rentalOrder && isApprovingRentalOrService && rentalAvailableUnits <= 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'Insufficient stock (0 units available). Cannot approve booking — please deny/cancel to generate a denial invoice.',
        },
        { status: 400 }
      );
    }

    // Stock Verification & Booking Approval -> Invoice Generation for Rentals / Services
    if (body.approveBooking) {
      if (!body.stockVerified && !order.stockVerified) {
        return NextResponse.json(
          { success: false, error: 'Please check the stock/availability verification checkbox before approving.' },
          { status: 400 }
        );
      }
      order.stockVerified = true;
      order.invoiceGenerated = true;
      order.approvedAt = order.approvedAt || nowIso;
      if (!order.invoiceNumber) {
        order.invoiceNumber = `INV-${String(orderNum).replace(/^(AGM|RNT|SRV)-?/i, '')}`;
      }
      if (rentalOrder && (prevStatus === 'PENDING_APPROVAL' || nextStatus === 'PENDING_APPROVAL')) {
        nextStatus = 'APPROVED';
      } else if (serviceOrder && (prevStatus === 'REQUESTED' || nextStatus === 'REQUESTED')) {
        nextStatus = 'ASSIGNED';
      }
    } else if (body.stockVerified !== undefined) {
      order.stockVerified = Boolean(body.stockVerified);
    }

    if (body.denyBooking) {
      nextStatus = 'CANCELLED';
    }

    if ((rentalOrder || serviceOrder) && ['APPROVED', 'ACTIVE', 'ASSIGNED', 'IN_PROGRESS', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].includes(nextStatus)) {
      order.invoiceGenerated = true;
      if (!order.invoiceNumber) {
        order.invoiceNumber = `INV-${String(orderNum).replace(/^(AGM|RNT|SRV)-?/i, '')}`;
      }
    }

    // Enforce consistent status <-> payment logic across Products, Rentals, and Services
    if (nextStatus === 'CANCELLED' || nextStatus === 'RETURNED') {
      if (nextPaymentStatus === 'PAID') {
        nextPaymentStatus = 'REFUNDED';
      } else if (prevPaymentStatus === 'PAID' && nextPaymentStatus !== 'REFUNDED') {
        nextPaymentStatus = 'REFUNDED';
      } else if (nextPaymentStatus === 'PENDING') {
        nextPaymentStatus = 'UNPAID';
      }

      if (nextPaymentStatus === 'REFUNDED') {
        if (!order.refundId) order.refundId = `REF-${Date.now()}`;
        order.refundStatus = 'REFUNDED';
        order.refundAmount = orderTotal;
        order.refundedAt = order.refundedAt || nowIso;
      }

      if (nextStatus === 'CANCELLED') {
        order.cancelledAt = order.cancelledAt || nowIso;
        const incomingReason = typeof body.cancellationReason === 'string' ? body.cancellationReason.trim() : '';
        order.cancellationReason = incomingReason || order.cancellationReason || 'Cancelled by Super Admin';
        if (prodOrder) {
          try {
            (devDb as any).releaseStock?.(order.id);
          } catch {}
        }
      } else if (nextStatus === 'RETURNED') {
        order.returnedAt = order.returnedAt || nowIso;
      }
    } else {
      if ((nextStatus === 'DELIVERED' || nextStatus === 'COMPLETED') && nextPaymentStatus === 'PENDING') {
        nextPaymentStatus = 'PAID';
      }
      if (body.trackingNumber !== undefined) order.trackingNumber = body.trackingNumber;
      if (body.courierName !== undefined) order.courierName = body.courierName;
    }

    order.status = nextStatus;
    order.paymentStatus = nextPaymentStatus;
    if (body.assignedWarehouseId) order.assignedWarehouseId = body.assignedWarehouseId;
    order.updatedAt = nowIso;

    // Generate a distinct new bill ONLY for:
    // 1) Successful payment (PAID) or Rental/Service Booking Approval
    // 2) Cancellation / Denial & Refund (CANCELLED)
    // 3) Return & Refund (RETURNED)
    // Dispatch / Packed / Out for Delivery / Delivered updates only send customer notifications.
    let generatedBill: any = null;
    const isPaymentJustPaid = nextPaymentStatus === 'PAID' && prevPaymentStatus !== 'PAID';
    const isBookingApproved =
      Boolean(body.approveBooking) ||
      (Boolean(rentalOrder || serviceOrder) &&
        prevStatus !== nextStatus &&
        ['APPROVED', 'ASSIGNED'].includes(nextStatus));
    const isCancelledNow = nextStatus === 'CANCELLED' && prevStatus !== 'CANCELLED';
    const isReturnedNow = nextStatus === 'RETURNED' && prevStatus !== 'RETURNED';

    if (isCancelledNow || isReturnedNow || isPaymentJustPaid || isBookingApproved) {
      generatedBill = devDb.appendBillRevision(order, {
        orderNumber: orderNum,
        status: nextStatus,
        previousStatus: prevStatus,
        paymentStatus: nextPaymentStatus,
        totalAmount: orderTotal,
        refundAmount: nextPaymentStatus === 'REFUNDED' ? orderTotal : undefined,
        refundId: order.refundId,
        reason: isCancelledNow
          ? order.cancellationReason
          : isReturnedNow
          ? order.returnReason || body.returnReason
          : undefined,
        updatedBy: 'Super Admin',
        billType: isCancelledNow
          ? 'CANCELLATION_REFUND'
          : isReturnedNow
          ? 'RETURN_REFUND'
          : isBookingApproved
          ? 'BOOKING_APPROVED'
          : 'PAYMENT_PAID',
        title: isCancelledNow
          ? 'Cancellation & Refund Bill'
          : isReturnedNow
          ? 'Return & Refund Bill'
          : isBookingApproved
          ? 'Booking Approved & Payment Bill'
          : 'Payment Received Bill',
      });
    }

    // Push customer notification when fulfillment or payment status changes
    if ((nextStatus !== prevStatus || nextPaymentStatus !== prevPaymentStatus || body.approveBooking || body.denyBooking) && Array.isArray((devDb as any).data?.notifications)) {
      const billNote = generatedBill ? ` New Bill: ${generatedBill.billNumber} (${generatedBill.title}).` : '';
      const msg =
        nextStatus === 'CANCELLED'
          ? `Order #${orderNum} was cancelled/denied. Reason: ${order.cancellationReason}. Payment status: ${nextPaymentStatus}${order.refundId ? ` (Ref: ${order.refundId})` : ''}.${billNote}`
          : body.approveBooking || (['APPROVED', 'ASSIGNED'].includes(nextStatus) && prevStatus !== nextStatus)
          ? `Order #${orderNum} has been approved! Stock verified. Payment status: ${nextPaymentStatus}.${billNote}`
          : nextStatus === 'RETURNED'
          ? `Return processed for Order #${orderNum}. Payment status: ${nextPaymentStatus}${order.refundId ? ` (Ref: ${order.refundId})` : ''}.${billNote}`
          : `Order #${orderNum} status updated to ${nextStatus.replace(/_/g, ' ')}. Payment status: ${nextPaymentStatus}.${billNote}`;
      (devDb as any).data.notifications.unshift({
        id: `notif-${Date.now()}`,
        userId: order.userId,
        channel: 'SMS',
        recipient: order.shippingAddress?.mobile || order.customerMobile || 'Customer',
        event: `ORDER_${nextStatus}`,
        title: nextStatus === 'CANCELLED' ? `Order Cancelled (${orderNum})` : `Order ${nextStatus.replace(/_/g, ' ')}`,
        message: msg,
        status: 'SENT',
        sentAt: nowIso,
      });
    }

    try {
      (devDb as any).save?.();
    } catch (saveErr) {
      console.warn('Could not call save on devDb', saveErr);
    }

    return NextResponse.json({ success: true, data: order, message: 'Order updated successfully' });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
