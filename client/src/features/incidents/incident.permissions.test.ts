import { describe, expect, it } from 'vitest';
import { canAssignIncident, getAvailableStatusActions } from './incident.permissions';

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
