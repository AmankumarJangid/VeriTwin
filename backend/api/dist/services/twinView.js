"use strict";
// src/services/twinView.ts
// Single source of truth for TwinView, LimitedTwinView, TimelineEvent, and allowed_actions.
// Strictly adheres to 00_SHARED_CONTRACT.md §6.4 & §7.5.
Object.defineProperty(exports, "__esModule", { value: true });
exports.computeAllowedActions = computeAllowedActions;
exports.buildTimelineEvent = buildTimelineEvent;
exports.buildTwinView = buildTwinView;
exports.buildLimitedView = buildLimitedView;
function computeAllowedActions(twin, callerRole, callerId) {
    if (callerRole === 'MANUFACTURER') {
        return ['APPEND_EVENT'];
    }
    if (callerRole === 'RETAILER' && twin.current_retailer_id === callerId) {
        if (twin.status === 'IN_TRANSIT')
            return ['RECEIVE'];
        if (twin.status === 'IN_RETAIL')
            return ['INSPECT', 'SELL'];
    }
    if (callerRole === 'CONSUMER' && twin.status === 'SOLD' && twin.current_owner_id === callerId) {
        return ['INITIATE_TRANSFER'];
    }
    return [];
}
function buildTimelineEvent(event, viewerRole) {
    let display = 'System';
    let userId = event.actor_id ?? null;
    if (event.actor_role === 'MANUFACTURER') {
        display = event.actor_org || event.actor_name || 'Manufacturer';
    }
    else if (event.actor_role === 'RETAILER') {
        display = event.actor_org || event.actor_name || 'Retailer';
    }
    else if (event.actor_role === 'CONSUMER') {
        if (viewerRole === 'CONSUMER') {
            display = event.event_type === 'RESOLD' ? 'Previous owner' : 'Owner';
            userId = null; // Masked for consumers
        }
        else {
            display = event.actor_name || 'Consumer';
        }
    }
    const createdAtIso = event.created_at instanceof Date ? event.created_at.toISOString() : new Date(event.created_at).toISOString();
    return {
        event_id: String(event.id),
        event_type: event.event_type,
        from_status: event.from_status,
        to_status: event.to_status,
        actor: {
            user_id: userId,
            display,
            role: event.actor_role,
        },
        notes: event.notes ?? null,
        metadata: event.metadata ?? {},
        created_at: createdAtIso,
        event_hash: event.event_hash,
    };
}
function buildTwinView(twin, events, callerRole, callerId) {
    const isOwner = twin.current_owner_id === callerId;
    const isManufacturer = callerRole === 'MANUFACTURER';
    const view = {
        twin_id: twin.id,
        serial_number: twin.serial_number,
        status: twin.status,
        product: {
            product_id: twin.product?.id ?? twin.product_id,
            sku: twin.product?.sku ?? '',
            name: twin.product?.name ?? '',
            brand: twin.product?.brand ?? '',
            category: twin.product?.category ?? '',
            mrp: Number(twin.product?.mrp ?? 0),
            currency: twin.product?.currency ?? 'INR',
            material: twin.product?.material ?? null,
            specs: twin.product?.specs ?? {},
        },
        batch: {
            batch_id: twin.batch?.id ?? twin.batch_id,
            batch_no: twin.batch?.batch_no ?? '',
            manufactured_on: twin.batch?.manufactured_on instanceof Date
                ? twin.batch.manufactured_on.toISOString().split('T')[0]
                : String(twin.batch?.manufactured_on ?? ''),
            factory_location: twin.batch?.factory_location ?? null,
        },
        current_retailer: callerRole === 'CONSUMER' || !twin.current_retailer_id
            ? null
            : {
                user_id: twin.current_retailer_id,
                organization_name: twin.current_retailer_org ?? 'Retailer',
            },
        owner: (isManufacturer || isOwner) && twin.current_owner_id
            ? {
                user_id: twin.current_owner_id,
                full_name: twin.current_owner_name ?? 'Owner',
            }
            : null,
        claimed_at: twin.claimed_at
            ? twin.claimed_at instanceof Date
                ? twin.claimed_at.toISOString()
                : new Date(twin.claimed_at).toISOString()
            : null,
        timeline: events.map((ev) => buildTimelineEvent(ev, callerRole)),
    };
    if (isManufacturer) {
        view.twin_code = twin.twin_code;
    }
    return view;
}
function buildLimitedView(twin) {
    return {
        serial_number: twin.serial_number,
        status: twin.status,
        claimed_at: twin.claimed_at
            ? twin.claimed_at instanceof Date
                ? twin.claimed_at.toISOString()
                : new Date(twin.claimed_at).toISOString()
            : null,
        product: {
            name: twin.product?.name ?? '',
            brand: twin.product?.brand ?? '',
            sku: twin.product?.sku ?? '',
        },
    };
}
