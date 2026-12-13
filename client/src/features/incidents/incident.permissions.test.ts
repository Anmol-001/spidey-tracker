import { describe, expect, it } from 'vitest';
import {
  canAddPhotos,
  canAssignIncident,
  canEditReport,
  canRemovePhoto,
  canTriage,
  canVerify,
  getAvailableStatusActions,
} from './incident.permissions';

const admin = { id: 'a1', role: 'admin' as const };
const responder = { id: 'r1', role: 'responder' as const };
const otherResponder = { id: 'r2', role: 'responder' as const };
const citizen = { id: 'c1', role: 'citizen' as const };

describe('getAvailableStatusActions', () => {
  it('lets the assigned responder start and resolve, but not reopen', () => {
    expect(getAvailableStatusActions({ status: 'open', assignedTo: 'r1' }, responder)).toEqual([
      'in_progress',
    ]);
    expect(
      getAvailableStatusActions({ status: 'in_progress', assignedTo: 'r1' }, responder),
    ).toEqual(['resolved']);
    expect(getAvailableStatusActions({ status: 'resolved', assignedTo: 'r1' }, responder)).toEqual(
      [],
    );
  });

  it('gives nothing to citizens or unassigned responders', () => {
    const incident = { status: 'in_progress' as const, assignedTo: 'r1' };
    expect(getAvailableStatusActions(incident, citizen)).toEqual([]);
    expect(getAvailableStatusActions(incident, otherResponder)).toEqual([]);
  });

  it('lets admins reopen, but not start unassigned incidents', () => {
    expect(getAvailableStatusActions({ status: 'resolved', assignedTo: null }, admin)).toEqual([
      'open',
    ]);
    expect(getAvailableStatusActions({ status: 'open', assignedTo: null }, admin)).toEqual([]);
  });
});

describe('canAssignIncident', () => {
  it('allows admins on unresolved incidents only', () => {
    expect(canAssignIncident({ status: 'open', assignedTo: null }, admin)).toBe(true);
    expect(canAssignIncident({ status: 'resolved', assignedTo: 'r1' }, admin)).toBe(false);
    expect(canAssignIncident({ status: 'open', assignedTo: null }, responder)).toBe(false);
  });
});

describe('canEditReport', () => {
  it('lets the reporter edit while open, and admins always', () => {
    const open = { status: 'open' as const, assignedTo: null, createdBy: 'c1' };
    const started = { ...open, status: 'in_progress' as const };
    expect(canEditReport(open, citizen)).toBe(true);
    expect(canEditReport(started, citizen)).toBe(false);
    expect(canEditReport(started, admin)).toBe(true);
    expect(canEditReport(open, responder)).toBe(false);
  });
});

describe('canTriage', () => {
  it('allows admins and the assigned responder only', () => {
    const incident = { status: 'open' as const, assignedTo: 'r1' };
    expect(canTriage(incident, admin)).toBe(true);
    expect(canTriage(incident, responder)).toBe(true);
    expect(canTriage(incident, otherResponder)).toBe(false);
    expect(canTriage(incident, citizen)).toBe(false);
  });
});

describe('photo permissions', () => {
  const incident = { status: 'open' as const, assignedTo: 'r1', createdBy: 'c1' };

  it('lets the reporter, the assignee and admins add photos', () => {
    expect(canAddPhotos(incident, citizen)).toBe(true);
    expect(canAddPhotos(incident, responder)).toBe(true);
    expect(canAddPhotos(incident, admin)).toBe(true);
    expect(canAddPhotos(incident, otherResponder)).toBe(false);
  });

  it('lets the uploader or an admin remove a photo', () => {
    expect(canRemovePhoto({ uploadedBy: 'c1' }, citizen)).toBe(true);
    expect(canRemovePhoto({ uploadedBy: 'c1' }, admin)).toBe(true);
    expect(canRemovePhoto({ uploadedBy: 'c1' }, responder)).toBe(false);
  });
});

describe('canVerify', () => {
  it('lets any responder or admin verify reports, but not citizens', () => {
    expect([admin, responder, citizen].map(canVerify)).toEqual([true, true, false]);
  });
});
