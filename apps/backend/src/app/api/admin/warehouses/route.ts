import { NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/dev-db';
import { readPortalDb, writePortalDb } from '@/lib/warehouse-portal-store';

function isWarehouseManagerFor(u: any, warehouseId: string): boolean {
  const assignments = Array.isArray(u?.assignments) ? u.assignments : [];
  const isCentral =
    Boolean(u?.isCentralAdmin) ||
    assignments.some((a: any) => Array.isArray(a.roles) && a.roles.includes('CENTRAL_ADMIN'));
  if (isCentral) return false;
  return assignments.some(
    (a: any) =>
      a.locationId === warehouseId &&
      a.locationKind === 'WAREHOUSE' &&
      Array.isArray(a.roles) &&
      a.roles.includes('WAREHOUSE_MANAGER')
  );
}

export async function GET() {
  try {
    const db = readDb();
    const portalDb = readPortalDb();
    const warehouses = (db.warehouses || []).map((w: any, idx: number) => {
      const meta = (portalDb.warehouseMeta || []).find((m) => m.warehouseId === w.id);
      const mgr = (portalDb.staffUsers || []).find(
        (u) => u.status === 'ACTIVE' && isWarehouseManagerFor(u, w.id)
      );
      return {
        ...w,
        tier: meta?.tier || (idx === 0 ? 'MAIN' : 'BRANCH'),
        managerStaffId: mgr?.id || '',
        managerLoginId: mgr?.loginId || mgr?.email || '',
        managerPassword: mgr?.password || '',
      };
    });
    return NextResponse.json({ success: true, data: warehouses });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body.name || !body.name.trim()) {
      return NextResponse.json({ success: false, message: 'Warehouse Name is required.' }, { status: 400 });
    }

    const db = readDb();
    const portalDb = readPortalDb();
    if (!db.warehouses) db.warehouses = [];
    const now = new Date().toISOString();

    const code = (body.code || `WH-${body.name.substring(0, 3).toUpperCase()}-01`).toUpperCase().trim();
    const parsedLat = body.latitude !== undefined && body.latitude !== '' ? Number(body.latitude) : NaN;
    const parsedLng = body.longitude !== undefined && body.longitude !== '' ? Number(body.longitude) : NaN;
    const requestedTier: 'MAIN' | 'BRANCH' = body.tier === 'MAIN' ? 'MAIN' : 'BRANCH';
    const rawLoginId = String(body.managerLoginId || '').trim().toLowerCase();
    const rawPassword = String(body.managerPassword || '').trim();

    const existingIndex = db.warehouses.findIndex(
      (w: any) =>
        (body.id && String(w.id) === String(body.id)) ||
        (w.code && w.code.toUpperCase() === code && (!body.id || String(w.id) === String(body.id)))
    );

    const targetWhId = existingIndex >= 0 ? db.warehouses[existingIndex].id : (body.id || `wh-${Date.now()}`);

    // Prevent duplicate login IDs owned by another staff account at a different location (or Central Admin)
    if (rawLoginId) {
      const collision = (portalDb.staffUsers || []).find((u) => {
        if (isWarehouseManagerFor(u, targetWhId)) return false;
        return (
          String(u.loginId || '').toLowerCase() === rawLoginId ||
          String(u.email || '').toLowerCase() === rawLoginId
        );
      });
      if (collision) {
        return NextResponse.json(
          {
            success: false,
            message: `Login ID "${rawLoginId}" is already assigned to another staff account (${collision.name}). Choose a unique Login ID.`,
          },
          { status: 400 }
        );
      }
    }

    let savedWh: any;
    let isUpdate = false;

    if (existingIndex >= 0) {
      isUpdate = true;
      db.warehouses[existingIndex] = {
        ...db.warehouses[existingIndex],
        ...body,
        code,
        address: body.address || body.address1 || body.addressLocation || db.warehouses[existingIndex].address,
        latitude: Number.isFinite(parsedLat) ? parsedLat : db.warehouses[existingIndex].latitude || 15.3647,
        longitude: Number.isFinite(parsedLng) ? parsedLng : db.warehouses[existingIndex].longitude || 75.124,
        updatedAt: now,
      };
      savedWh = db.warehouses[existingIndex];
    } else {
      savedWh = {
        id: targetWhId,
        name: body.name.trim(),
        code,
        firstName: body.firstName || '',
        lastName: body.lastName || '',
        email: body.email || '',
        company: body.company || '',
        country: body.country || 'India',
        stateProvince: body.stateProvince || 'Karnataka',
        county: body.county || '',
        city: body.city || 'Hubballi',
        address: body.address || body.address1 || body.addressLocation || 'KIADB Industrial Area',
        address1: body.address1 || body.address || 'KIADB Industrial Area',
        address2: body.address2 || '',
        zipPostalCode: body.zipPostalCode || '580020',
        phoneNumber: body.phoneNumber || body.contactNumber || '9480188000',
        faxNumber: body.faxNumber || '',
        adminComment: body.adminComment || '',
        managerName: body.managerName || 'Operations Lead',
        contactNumber: body.contactNumber || body.phoneNumber || '9480188000',
        serviceRadiusKm:
          typeof body.serviceRadiusKm === 'number'
            ? body.serviceRadiusKm
            : parseInt(body.serviceRadiusKm, 10) || 75,
        servicedPincodes: body.servicedPincodes || '580020, 580021, 580023, 580024',
        addressLocation: body.addressLocation || body.address || 'Agri Logistics Zone, Karnataka',
        latitude: Number.isFinite(parsedLat) && parsedLat !== 0 ? parsedLat : 15.3647,
        longitude: Number.isFinite(parsedLng) && parsedLng !== 0 ? parsedLng : 75.124,
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
        createdAt: now,
      };
      db.warehouses.push(savedWh);
    }
    writeDb(db);

    // Sync Warehouse Tier & Metadata into warehouse-portal-db.json
    if (!Array.isArray(portalDb.warehouseMeta)) portalDb.warehouseMeta = [];
    const metaIdx = portalDb.warehouseMeta.findIndex((m) => m.warehouseId === savedWh.id);
    if (metaIdx >= 0) {
      portalDb.warehouseMeta[metaIdx] = {
        ...portalDb.warehouseMeta[metaIdx],
        tier: body.tier ? requestedTier : portalDb.warehouseMeta[metaIdx].tier,
        district: savedWh.city || savedWh.stateProvince || portalDb.warehouseMeta[metaIdx].district,
        operatingContact: savedWh.contactNumber || savedWh.phoneNumber || portalDb.warehouseMeta[metaIdx].operatingContact,
        city: savedWh.city || portalDb.warehouseMeta[metaIdx].city,
        state: savedWh.stateProvince || portalDb.warehouseMeta[metaIdx].state,
        pincode: savedWh.zipPostalCode || portalDb.warehouseMeta[metaIdx].pincode,
        email: savedWh.email || portalDb.warehouseMeta[metaIdx].email,
      };
    } else {
      portalDb.warehouseMeta.push({
        warehouseId: savedWh.id,
        tier: requestedTier,
        district: savedWh.city || savedWh.stateProvince || 'Karnataka',
        operatingContact: savedWh.contactNumber || savedWh.phoneNumber || '+91 94800 00000',
        city: savedWh.city || '',
        state: savedWh.stateProvince || 'Karnataka',
        pincode: savedWh.zipPostalCode || '',
        email: savedWh.email || '',
      });
    }

    // Create or update primary Warehouse Manager login credentials in warehouse-portal-db.json
    let managerCredentials: { staffId: string; loginId: string; password: string } | null = null;
    if (rawLoginId) {
      if (!Array.isArray(portalDb.staffUsers)) portalDb.staffUsers = [];
      const existingMgrIdx = portalDb.staffUsers.findIndex((u) => isWarehouseManagerFor(u, savedWh.id));
      const effectivePwd =
        rawPassword ||
        (existingMgrIdx >= 0 ? portalDb.staffUsers[existingMgrIdx].password : '') ||
        'warehouse@123';
      const mgrName =
        String(savedWh.managerName || '').trim() ||
        [savedWh.firstName, savedWh.lastName].filter(Boolean).join(' ').trim() ||
        `${savedWh.name} Manager`;
      const mgrMobile = String(savedWh.contactNumber || savedWh.phoneNumber || '').trim();
      const mgrEmail = rawLoginId.includes('@') ? rawLoginId : (savedWh.email || rawLoginId);

      if (existingMgrIdx >= 0) {
        portalDb.staffUsers[existingMgrIdx] = {
          ...portalDb.staffUsers[existingMgrIdx],
          name: mgrName,
          email: mgrEmail,
          mobile: mgrMobile || portalDb.staffUsers[existingMgrIdx].mobile,
          loginId: rawLoginId,
          password: effectivePwd,
          status: 'ACTIVE',
        };
        managerCredentials = {
          staffId: portalDb.staffUsers[existingMgrIdx].id,
          loginId: rawLoginId,
          password: effectivePwd,
        };
      } else {
        const staffId = `staff-wh-${Date.now()}`;
        portalDb.staffUsers.push({
          id: staffId,
          name: mgrName,
          email: mgrEmail,
          mobile: mgrMobile,
          loginId: rawLoginId,
          password: effectivePwd,
          status: 'ACTIVE',
          isCentralAdmin: false,
          assignments: [
            {
              locationId: savedWh.id,
              locationKind: 'WAREHOUSE',
              roles: ['WAREHOUSE_MANAGER', 'DISPATCH_STAFF', 'RECEIVING_STAFF'],
            },
          ],
          invitedAt: now,
          activatedAt: now,
        });
        managerCredentials = {
          staffId,
          loginId: rawLoginId,
          password: effectivePwd,
        };
      }
    }

    writePortalDb(portalDb);

    return NextResponse.json({
      success: true,
      message: managerCredentials
        ? `${isUpdate ? 'Warehouse updated' : 'Warehouse created'} & /warehouse login active (${managerCredentials.loginId}).`
        : isUpdate
        ? 'The warehouse has been updated successfully.'
        : 'The new warehouse has been added successfully.',
      data: {
        ...savedWh,
        tier: requestedTier,
        managerLoginId: managerCredentials?.loginId || '',
        managerPassword: managerCredentials?.password || '',
      },
      managerCredentials,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    let id = searchParams.get('id');

    if (!id) {
      try {
        const body = await request.json();
        id = body?.id;
      } catch {}
    }

    if (!id) {
      return NextResponse.json({ success: false, message: 'Warehouse ID is required.' }, { status: 400 });
    }

    const db = readDb();
    const warehouses = db.warehouses || [];
    const filtered = warehouses.filter((w: any) => String(w.id) !== String(id));

    if (filtered.length === warehouses.length) {
      return NextResponse.json({ success: false, message: 'Warehouse not found.' }, { status: 404 });
    }

    db.warehouses = filtered;
    writeDb(db);

    const portalDb = readPortalDb();
    portalDb.warehouseMeta = (portalDb.warehouseMeta || []).filter((m) => String(m.warehouseId) !== String(id));
    writePortalDb(portalDb);

    return NextResponse.json({ success: true, message: 'Warehouse deleted successfully.' });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
