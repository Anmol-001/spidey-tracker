import type { CreateIncidentInput } from '../../src/modules/incident/incident.types.js';

let counter = 1;

/**
 * Generates fresh incident creation payload for POST /incidents.
 */
export function buildIncidentPayload(
  overrides: Partial<CreateIncidentInput> = {},
): CreateIncidentInput {
  const id = counter++;
  return {
    title: `Pothole near the bus stop #${id}`,
    description: `Deep pothole in the left lane near bus stop #${id}; two-wheelers keep swerving.`,
    category: 'roads',
    latitude: 18.5204,
    longitude: 73.8567,
    address: `${id} FC Road, Shivajinagar, Pune`,
    ...overrides,
  };
}
