import { NextRequest, NextResponse } from 'next/server';
import { devDb } from '@/lib/dev-db';
import { assignNearestWarehouse } from '@/lib/warehouse-assignment';
import { readPortalDb, writePortalDb } from '@/lib/warehouse-portal-store';

export interface PopOrderLineItem {
  name: string;
  category: 'Product / Material' | 'Equipment / Rental' | 'Service';
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  cropName?: string;
}

export interface UnifiedPopOrder {
  id: string;
  orderNumber: string;
  sourceType: 'CHECKOUT_ORDER' | 'POP_SUBMISSION';
  popRecordId?: string;
  trackingCode: string;
  customerName: string;
  customerMobile: string;
  customerEmail?: string;
  address: string;
  village: string;
  taluk: string;
  district: string;
  state: string;
  pinCode: string;
  crop: string;
  items: PopOrderLineItem[];
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  routingTarget: 'PENDING' | 'SUPER_ADMIN' | 'WAREHOUSE';
  orderType?: 'PRODUCT' | 'RENTAL' | 'SERVICE';
  assignedWarehouseId?: string;
  assignedWarehouseName?: string;
  linkedOrderId?: string;
  createdAt: string;
}

function isPopOriginOrder(order: any): boolean {
  const notes = String(order?.notes || '').toLowerCase();
  const source = String(order?.source || '').toLowerCase();
  return source === 'pop' || notes.includes('package of practice') || notes.includes('from pop');
}

function buildPopOrdersList(): UnifiedPopOrder[] {
  const raw = devDb.getRawData() as any;
  const orders: any[] = Array.isArray(raw.orders) ? raw.orders : [];
  const allOrderItems: any[] = Array.isArray(raw.orderItems) ? raw.orderItems : [];
  const popForms: any[] = Array.isArray(raw.popForms) ? raw.popForms : [];
  const products: any[] = Array.isArray(raw.products) ? raw.products : [];
  const variants: any[] = Array.isArray(raw.variants) ? raw.variants : [];
  const rentalProducts: any[] = Array.isArray(raw.rentalProducts) ? raw.rentalProducts : [];
  const services: any[] = Array.isArray(raw.services) ? raw.services : [];
  const routingMap: Record<string, any> = raw.popOrderRouting || {};

  const lookupProductPrice = (name: string): number => {
    const q = name.trim().toLowerCase();
    if (!q) return 0;
    const found = products.find(
      (p) =>
        String(p.title || p.name || '').toLowerCase() === q ||
        String(p.title || p.name || '').toLowerCase().includes(q)
    );
    if (!found) return 0;
    const directPrice = Number(found.price || found.defaultVariant?.price || 0);
    if (directPrice > 0) return directPrice;
    const defVar = variants.find((v) => v.productId === found.id && v.isDefault) || variants.find((v) => v.productId === found.id);
    return Number(defVar?.price || 0);
  };

  const lookupRentalPrice = (name: string): number => {
    const q = name.trim().toLowerCase();
    if (!q) return 0;
    const found = rentalProducts.find(
      (r) =>
        String(r.title || r.name || '').toLowerCase() === q ||
        String(r.title || r.name || '').toLowerCase().includes(q) ||
        q.includes(String(r.title || r.name || '').toLowerCase())
    );
    return Number(found?.dailyRate || found?.price || 0);
  };

  const lookupServicePrice = (name: string): number => {
    const q = name.trim().toLowerCase();
    if (!q) return 0;
    const found = services.find(
      (s) =>
        String(s.title || s.name || '').toLowerCase() === q ||
        String(s.title || s.name || '').toLowerCase().includes(q) ||
        q.includes(String(s.title || s.name || '').toLowerCase())
    );
    return Number(found?.price || found?.basePrice || found?.ratePerAcre || found?.rate || 0);
  };

  const results: UnifiedPopOrder[] = [];
  const linkedPopIds = new Set<string>();

  // 1. Direct checkout orders placed from Package of Practice
  for (const ord of orders) {
    if (!isPopOriginOrder(ord)) continue;
    if (ord.popRecordId) linkedPopIds.add(String(ord.popRecordId));

    const ship = ord.shippingAddress || ord.billingAddress || {};
    const routeMeta = routingMap[ord.id] || {};
    const rawLineItems =
      Array.isArray(ord.items) && ord.items.length > 0
        ? ord.items
        : allOrderItems.filter((oi: any) => oi.orderId === ord.id);
    const items: PopOrderLineItem[] = rawLineItems
      .map((it: any) => {
        const qty = Math.max(1, Number(it.quantity || 1));
        const unitPrice = Number(it.unitPrice ?? it.price ?? 0);
        const totalPrice = Number(it.totalPrice ?? unitPrice * qty);
        return {
          name: String(it.productName || it.name || it.title || '').trim(),
          category: 'Product / Material' as const,
          quantity: qty,
          unitPrice,
          totalPrice,
        };
      })
      .filter((it: PopOrderLineItem) => Boolean(it.name) && it.unitPrice > 0 && it.totalPrice > 0);

    // Strictly hide any order that has no added products with valid prices
    if (items.length === 0 || Number(ord.totalAmount || 0) <= 0) {
      continue;
    }

    const computedSubtotal = items.reduce((s, i) => s + i.totalPrice, 0);

    results.push({
      id: ord.id,
      orderNumber: ord.orderNumber || ord.id,
      sourceType: 'CHECKOUT_ORDER',
      popRecordId: ord.popRecordId,
      trackingCode: ord.trackingCode || ord.orderNumber || ord.id,
      customerName: ship.fullName || ord.customerName || 'Farmer',
      customerMobile: ship.mobile || ord.customerMobile || '',
      customerEmail: ord.customerEmail || '',
      address: ship.addressLine || '',
      village: ship.village || '',
      taluk: ship.taluk || '',
      district: ship.district || '',
      state: ship.state || 'Karnataka',
      pinCode: ship.pincode || '',
      crop: ord.crop || 'Package of Practice',
      items,
      subtotal: Number(ord.subtotalAmount ?? ord.subtotal ?? computedSubtotal),
      deliveryFee: Number(ord.deliveryFee || 0),
      totalAmount: Number(ord.totalAmount || computedSubtotal),
      paymentMethod: ord.paymentMethod || 'COD',
      paymentStatus: ord.paymentStatus || 'PENDING',
      routingTarget:
        routeMeta.routingTarget ||
        (ord.routedToSuperAdmin ? 'SUPER_ADMIN' : ord.assignedWarehouseId ? 'WAREHOUSE' : 'PENDING'),
      orderType: routeMeta.orderType || ord.orderType || 'PRODUCT',
      assignedWarehouseId: routeMeta.assignedWarehouseId || ord.assignedWarehouseId,
      assignedWarehouseName: routeMeta.assignedWarehouseName || ord.assignedWarehouseName,
      linkedOrderId: ord.id,
      createdAt: ord.createdAt || new Date().toISOString(),
    });
  }

  // 2. POP Form submissions that selected Products/Materials, Equipment, or Services
  for (const pop of popForms) {
    if (linkedPopIds.has(String(pop.id))) continue;

    const items: PopOrderLineItem[] = [];
    const addIfSelected = (
      rawVal: string | undefined,
      category: PopOrderLineItem['category'],
      cropName?: string
    ) => {
      const val = String(rawVal || '').trim();
      if (!val || val.toLowerCase() === 'no' || val.toLowerCase() === 'none') return;
      const unitPrice =
        category === 'Product / Material'
          ? lookupProductPrice(val)
          : category === 'Equipment / Rental'
            ? lookupRentalPrice(val)
            : lookupServicePrice(val);
      if (unitPrice <= 0) return;
      items.push({
        name: val,
        category,
        quantity: 1,
        unitPrice,
        totalPrice: unitPrice,
        cropName,
      });
    };

    addIfSelected(pop.farmMaterial, 'Product / Material', pop.crop || 'Primary Crop');
    addIfSelected(pop.equipment, 'Equipment / Rental', pop.crop || 'Primary Crop');
    addIfSelected(pop.serviceType, 'Service', pop.crop || 'Primary Crop');

    if (Array.isArray(pop.additionalCrops)) {
      for (const extra of pop.additionalCrops) {
        const cName = extra?.crop || 'Additional Crop';
        addIfSelected(extra?.farmMaterial, 'Product / Material', cName);
        addIfSelected(extra?.equipment, 'Equipment / Rental', cName);
        addIfSelected(extra?.serviceType, 'Service', cName);
      }
    }

    if (items.length === 0) continue;

    const routeMeta = routingMap[pop.id] || {};
    const subtotal = items.reduce((s, i) => s + i.totalPrice, 0);

    const inferredOrderType: 'PRODUCT' | 'RENTAL' | 'SERVICE' = items.some((i) => i.category === 'Equipment / Rental')
      ? 'RENTAL'
      : items.some((i) => i.category === 'Service')
        ? 'SERVICE'
        : 'PRODUCT';

    results.push({
      id: pop.id,
      orderNumber: pop.trackingCode || pop.slNo || pop.id,
      sourceType: 'POP_SUBMISSION',
      popRecordId: pop.id,
      trackingCode: pop.trackingCode || pop.slNo || pop.id,
      customerName: pop.name || 'Farmer',
      customerMobile: pop.mobileNumber || '',
      customerEmail: pop.emailId || '',
      address: pop.address || '',
      village: pop.villagePanchayat || '',
      taluk: pop.taluk || '',
      district: pop.district || '',
      state: pop.state || 'Karnataka',
      pinCode: pop.pinCode || '',
      crop: [pop.crop, ...(Array.isArray(pop.additionalCrops) ? pop.additionalCrops.map((c: any) => c.crop) : [])]
        .filter(Boolean)
        .join(', ') || 'Crop',
      items,
      subtotal,
      deliveryFee: 0,
      totalAmount: subtotal,
      paymentMethod: 'POP Order',
      paymentStatus: routeMeta.linkedOrderId ? 'CONFIRMED' : 'PENDING',
      routingTarget: routeMeta.routingTarget || 'PENDING',
      orderType: routeMeta.orderType || inferredOrderType,
      assignedWarehouseId: routeMeta.assignedWarehouseId,
      assignedWarehouseName: routeMeta.assignedWarehouseName,
      linkedOrderId: routeMeta.linkedOrderId,
      createdAt: pop.submittedAt || pop.updatedAt || new Date().toISOString(),
    });
  }

  return results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const raw = devDb.getRawData() as any;
    const popOrders = buildPopOrdersList();
    const warehouses = (Array.isArray(raw.warehouses) ? raw.warehouses : [])
      .filter((w: any) => w.tier === 'MAIN' || w.id === 'wh-hubballi')
      .map((w: any) => ({
        id: w.id,
        name: w.name,
        district: w.district || '',
        type: w.type || 'WAREHOUSE',
        tier: w.tier || 'MAIN',
      }));

    if (id) {
      const found = popOrders.find((o) => o.id === id || o.orderNumber === id || o.linkedOrderId === id);
      if (!found) {
        return NextResponse.json({ success: false, error: 'POP order not found.' }, { status: 404 });
      }
      return NextResponse.json({ success: true, order: found, warehouses });
    }

    return NextResponse.json({
      success: true,
      orders: popOrders,
      warehouses,
      counts: {
        total: popOrders.length,
        pending: popOrders.filter((o) => o.routingTarget === 'PENDING').length,
        superAdmin: popOrders.filter((o) => o.routingTarget === 'SUPER_ADMIN').length,
        warehouse: popOrders.filter((o) => o.routingTarget === 'WAREHOUSE').length,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load POP orders.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const orderId = String(body.id || '').trim();
    const target = String(body.target || '').toUpperCase() as 'SUPER_ADMIN' | 'WAREHOUSE' | 'CANCEL';
    const warehouseId = body.warehouseId ? String(body.warehouseId).trim() : '';
    const rawOrderType = String(body.orderType || '').toUpperCase();
    const resolvedOrderType: 'PRODUCT' | 'RENTAL' | 'SERVICE' | '' =
      rawOrderType === 'RENTAL' || rawOrderType === 'SERVICE' || rawOrderType === 'PRODUCT'
        ? (rawOrderType as 'PRODUCT' | 'RENTAL' | 'SERVICE')
        : '';

    if (!orderId || (target !== 'SUPER_ADMIN' && target !== 'WAREHOUSE' && target !== 'CANCEL')) {
      return NextResponse.json(
        { success: false, error: 'Valid order id and target (SUPER_ADMIN, WAREHOUSE, or CANCEL) are required.' },
        { status: 400 }
      );
    }

    const raw = devDb.getRawData() as any;
    if (!raw.popOrderRouting) raw.popOrderRouting = {};
    if (!Array.isArray(raw.orders)) raw.orders = [];
    if (!Array.isArray(raw.orderItems)) raw.orderItems = [];

    const popOrders = buildPopOrdersList();
    const popOrder = popOrders.find((o) => o.id === orderId);
    if (!popOrder) {
      return NextResponse.json({ success: false, error: 'POP order not found.' }, { status: 404 });
    }

    const warehouses: any[] = Array.isArray(raw.warehouses) ? raw.warehouses : [];

    if (target === 'CANCEL') {
      const now = new Date().toISOString();
      const linkedOrderId = popOrder.linkedOrderId;
      if (linkedOrderId) {
        const existingOrd = raw.orders.find((o: any) => o.id === linkedOrderId);
        if (existingOrd) {
          existingOrd.status = 'CANCELLED';
          existingOrd.assignedWarehouseId = '';
          existingOrd.assignedWarehouseName = '';
          existingOrd.routedToSuperAdmin = false;
          existingOrd.cancellationReason = String(body.reason || 'Cancelled / unassigned by Agronomist');
          existingOrd.cancelledAt = now;
          existingOrd.updatedAt = now;
        }
        const portalDb = readPortalDb();
        if (Array.isArray(portalDb.orderFulfillments)) {
          const idx = portalDb.orderFulfillments.findIndex((f) => f.orderId === linkedOrderId);
          if (idx >= 0) {
            portalDb.orderFulfillments[idx].status = 'CANCELLED';
            portalDb.orderFulfillments[idx].updatedAt = now;
            writePortalDb(portalDb);
          }
        }
      }

      raw.popOrderRouting[orderId] = {
        routingTarget: 'PENDING',
        assignedWarehouseId: '',
        assignedWarehouseName: '',
        linkedOrderId: '',
        cancelledAt: now,
        updatedAt: now,
      };
      devDb.save();

      return NextResponse.json({
        success: true,
        message: `Assignment cancelled for ${popOrder.orderNumber}. You can now reassign it to another warehouse or Super Admin.`,
        routingTarget: 'PENDING',
        assignedWarehouseId: '',
        assignedWarehouseName: '',
        linkedOrderId: '',
      });
    }

    const mainWarehouses = warehouses.filter((w) => w.tier === 'MAIN' || w.id === 'wh-hubballi');
    let chosenWh =
      (warehouseId ? mainWarehouses.find((w) => w.id === warehouseId) : null) ||
      mainWarehouses[0] ||
      warehouses[0] ||
      null;

    const finalOrderType: 'PRODUCT' | 'RENTAL' | 'SERVICE' =
      resolvedOrderType || popOrder.orderType || 'PRODUCT';
    const channelLabel =
      finalOrderType === 'RENTAL'
        ? 'Rental Product'
        : finalOrderType === 'SERVICE'
          ? 'Rental Service'
          : 'Shop Product';

    let linkedOrderId = popOrder.linkedOrderId;
    if (!linkedOrderId) {
      // Create a real order record in shared raw.orders so Super Admin (/admin/orders) & Warehouse (/warehouse/orders) receive it immediately!
      const newOrdId = `ord-pop-${Date.now()}`;
      const newOrdNumber = `POP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const mappedItems = popOrder.items.map((it, idx) => ({
        id: `oi-${newOrdId}-${idx + 1}`,
        orderId: newOrdId,
        productId: `pop-item-${idx + 1}`,
        productName: it.cropName ? `${it.name} (${it.cropName})` : it.name,
        name: it.cropName ? `${it.name} (${it.cropName})` : it.name,
        category: it.category,
        cropName: it.cropName || popOrder.crop,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        price: it.unitPrice,
        totalPrice: it.totalPrice,
      }));
      const newOrderRecord = {
        id: newOrdId,
        orderNumber: newOrdNumber,
        source: 'POP',
        orderType: finalOrderType,
        originLabel: `Package of Practice · ${channelLabel}`,
        popRecordId: popOrder.popRecordId || popOrder.id,
        trackingCode: popOrder.trackingCode,
        userId: `usr-pop-${popOrder.customerMobile || Date.now()}`,
        customerName: popOrder.customerName,
        customerMobile: popOrder.customerMobile,
        customerEmail: popOrder.customerEmail || '',
        items: mappedItems,
        shippingAddress: {
          fullName: popOrder.customerName,
          mobile: popOrder.customerMobile,
          addressLine: popOrder.address || `${popOrder.village}, ${popOrder.taluk}`,
          village: popOrder.village,
          taluk: popOrder.taluk,
          district: popOrder.district || 'Karnataka',
          state: popOrder.state || 'Karnataka',
          pincode: popOrder.pinCode || '581110',
        },
        subtotal: popOrder.subtotal,
        deliveryFee: 0,
        totalAmount: popOrder.totalAmount,
        paymentMethod: popOrder.paymentMethod || 'POP Order',
        paymentStatus: 'PENDING',
        status: target === 'WAREHOUSE' ? 'ASSIGNED_TO_WAREHOUSE' : 'CONFIRMED',
        routedToSuperAdmin: target === 'SUPER_ADMIN',
        assignedWarehouseId: chosenWh?.id || '',
        assignedWarehouseName: chosenWh?.name || '',
        notes: `Ordered from Package of Practice (${popOrder.crop}) · Tracking: ${popOrder.trackingCode}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      raw.orders.unshift(newOrderRecord);
      raw.orderItems.push(...mappedItems);
      linkedOrderId = newOrdId;
    } else {
      const existingOrd = raw.orders.find((o: any) => o.id === linkedOrderId);
      if (existingOrd) {
        existingOrd.source = existingOrd.source || 'POP';
        existingOrd.orderType = finalOrderType;
        existingOrd.originLabel = `Package of Practice · ${channelLabel}`;
        existingOrd.routedToSuperAdmin = target === 'SUPER_ADMIN';
        if (target === 'WAREHOUSE' && chosenWh) {
          existingOrd.assignedWarehouseId = chosenWh.id;
          existingOrd.assignedWarehouseName = chosenWh.name;
          existingOrd.status = 'ASSIGNED_TO_WAREHOUSE';
        } else {
          existingOrd.assignedWarehouseId = '';
          existingOrd.assignedWarehouseName = '';
          existingOrd.status = 'CONFIRMED';
        }
        existingOrd.updatedAt = new Date().toISOString();

        const hasOrderItems = raw.orderItems.some((oi: any) => oi.orderId === existingOrd.id);
        if (!hasOrderItems && Array.isArray(existingOrd.items) && existingOrd.items.length > 0) {
          raw.orderItems.push(
            ...existingOrd.items.map((it: any, idx: number) => ({
              id: it.id || `oi-${existingOrd.id}-${idx + 1}`,
              orderId: existingOrd.id,
              productId: it.productId || `pop-item-${idx + 1}`,
              productName: it.productName || it.name,
              name: it.name || it.productName,
              quantity: it.quantity || 1,
              unitPrice: it.unitPrice ?? it.price ?? 0,
              price: it.price ?? it.unitPrice ?? 0,
              totalPrice: it.totalPrice ?? (it.unitPrice ?? it.price ?? 0) * (it.quantity || 1),
            }))
          );
        }
      }
    }

    raw.popOrderRouting[orderId] = {
      routingTarget: target,
      orderType: finalOrderType,
      assignedWarehouseId: target === 'WAREHOUSE' ? (chosenWh?.id || '') : '',
      assignedWarehouseName: target === 'WAREHOUSE' ? (chosenWh?.name || '') : '',
      linkedOrderId,
      updatedAt: new Date().toISOString(),
    };
    devDb.save();

    const portalDb = readPortalDb();
    if (!Array.isArray(portalDb.orderFulfillments)) portalDb.orderFulfillments = [];
    const existingFulfillmentIdx = portalDb.orderFulfillments.findIndex((f) => f.orderId === linkedOrderId);
    if (target === 'WAREHOUSE' && chosenWh?.id) {
      const fulfillmentRec = {
        orderId: linkedOrderId,
        sourceLocationId: chosenWh.id,
        sourceLocationKind: 'WAREHOUSE' as const,
        status: 'READY_FOR_DISPATCH' as const,
        carrierMode: 'IN_HOUSE' as const,
        legs: [],
        updatedAt: new Date().toISOString(),
        notes: `Routed from Procurement POP (${popOrder.trackingCode})`,
      };
      if (existingFulfillmentIdx >= 0) {
        portalDb.orderFulfillments[existingFulfillmentIdx] = {
          ...portalDb.orderFulfillments[existingFulfillmentIdx],
          ...fulfillmentRec,
        };
      } else {
        portalDb.orderFulfillments.unshift(fulfillmentRec);
      }
      writePortalDb(portalDb);
    } else if (target === 'SUPER_ADMIN' && existingFulfillmentIdx >= 0) {
      portalDb.orderFulfillments.splice(existingFulfillmentIdx, 1);
      writePortalDb(portalDb);
    }

    return NextResponse.json({
      success: true,
      message:
        target === 'SUPER_ADMIN'
          ? `POP Order ${popOrder.orderNumber} routed to Super Admin (/admin/orders).`
          : `POP Order ${popOrder.orderNumber} routed to ${chosenWh?.name || 'Warehouse Portal'} (/warehouse/orders).`,
      routingTarget: target,
      assignedWarehouseId: chosenWh?.id || '',
      assignedWarehouseName: chosenWh?.name || '',
      linkedOrderId,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to route POP order.' },
      { status: 500 }
    );
  }
}
