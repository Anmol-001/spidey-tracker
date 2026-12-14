import { Document, Model, Types } from 'mongoose';
import {
  ATTACHMENT_KIND,
  ATTACHMENT_TYPES,
  INCIDENT_STATUS,
  INCIDENT_SEVERITY,
  INCIDENT_CATEGORY,
  INCIDENT_HISTORY_ACTION,
  INCIDENT_VERIFICATION,
} from './incident.constants.js';

/**
 * Derived TypeScript union types for Incident enums
 */
export type IncidentStatus = (typeof INCIDENT_STATUS)[keyof typeof INCIDENT_STATUS];
export type IncidentSeverity = (typeof INCIDENT_SEVERITY)[keyof typeof INCIDENT_SEVERITY];
export type IncidentCategory = (typeof INCIDENT_CATEGORY)[keyof typeof INCIDENT_CATEGORY];
export type IncidentVerification =
  (typeof INCIDENT_VERIFICATION)[keyof typeof INCIDENT_VERIFICATION];
export type IncidentHistoryAction =
  (typeof INCIDENT_HISTORY_ACTION)[keyof typeof INCIDENT_HISTORY_ACTION];
export type AttachmentType = keyof typeof ATTACHMENT_TYPES;
export type AttachmentKind = (typeof ATTACHMENT_KIND)[keyof typeof ATTACHMENT_KIND];

/**
 * Audit trail entry recorded atomically with each assignment or status change
 */
export interface IIncidentHistoryEntry {
  action: IncidentHistoryAction;
  actor: Types.ObjectId;
  fromStatus?: IncidentStatus | null;
  toStatus?: IncidentStatus | null;
  assignee?: Types.ObjectId | null;
  /** New value set by a `verification_changed` entry */
  verification?: IncidentVerification | null;
  /** Fields changed by an `updated` entry */
  fields?: string[];
  at: Date;
}

/**
 * Photo stored on disk as `<id><extension>` under UPLOADS_DIR
 */
export interface IIncidentAttachment {
  id: string;
  /** Missing on photos stored before kinds existed; those count as `report` */
  kind?: AttachmentKind;
  contentType: AttachmentType;
  size: number;
  uploadedBy: Types.ObjectId;
  uploadedAt: Date;
}

/**
 * Base Incident Domain Entity Interface
 */
export interface IIncident {
  title: string;
  description: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  status: IncidentStatus;
  verification: IncidentVerification;
  latitude: number;
  longitude: number;
  address?: string | null;
  createdBy: Types.ObjectId;
  assignedTo?: Types.ObjectId | null;
  /** GeoJSON point derived from latitude / longitude, for $geoWithin queries */
  location?: { type: 'Point'; coordinates: [number, number] };
  history: IIncidentHistoryEntry[];
  attachments: IIncidentAttachment[];
  /** Users who backed the report ("me too"); never the reporter */
  supporters: Types.ObjectId[];
  /** Length of `supporters`, stored so lists can sort by it */
  supportCount: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Mongoose Document interface for Incident
 */
export interface IIncidentDocument extends IIncident, Document<Types.ObjectId> {
  _id: Types.ObjectId;
}

/**
 * Mongoose Model interface for Incident
 */
export type IIncidentModel = Model<IIncidentDocument>;
