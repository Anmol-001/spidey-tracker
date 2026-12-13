import React, { useEffect, useState } from 'react';
import { Alert } from '../../../components/ui/Alert';
import { buttonClass } from '../../../components/ui/Button';
import { getApiErrorMessage } from '../../../utils/apiError';
import type { AuthUser } from '../../auth/auth.types';
import { canAddPhotos, canAddResolutionPhotos, canRemovePhoto } from '../incident.permissions';
import {
  MAX_ATTACHMENTS,
  type AttachmentKind,
  type IncidentAttachment,
  type IncidentDetail,
} from '../incident.types';
import { attachmentUrl, fetchAttachment } from '../services/incident.api';
import { useDeleteAttachment, useUploadAttachment } from '../hooks/useIncidents';
import { preparePhoto } from '../photo';

/** Photos need the access token, so they are downloaded and shown through a blob: URL */
const AttachmentImage: React.FC<{ url: string; alt: string; className?: string }> = ({
  url,
  alt,
  className = 'aspect-square',
}) => {
  const [src, setSrc] = useState<string>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let objectUrl: string | undefined;
    let cancelled = false;
    fetchAttachment(url).then(
      (blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      },
      () => {
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url]);

  if (failed) {
    return (
      <div
        className={`flex ${className} items-center justify-center rounded-lg border border-slate-200 text-xs text-slate-500`}
      >
        Photo unavailable
      </div>
    );
  }
  if (!src) {
    return <div className={`${className} animate-pulse rounded-lg bg-slate-100`} />;
  }
  return (
    <a href={src} target="_blank" rel="noreferrer" className="block">
      <img
        src={src}
        alt={alt}
        className={`${className} w-full rounded-lg border border-slate-200 object-cover`}
      />
    </a>
  );
};

const GROUPS: Record<
  AttachmentKind,
  { heading: string; alt: (n: number, title: string) => string; empty: string; add: string }
> = {
  report: {
    heading: 'Photos of the problem',
    alt: (n, title) => `Photo ${n} of ${title}`,
    empty: 'No photos yet.',
    add: 'Add photos',
  },
  resolution: {
    heading: 'After the fix',
    alt: (n, title) => `After photo ${n} of ${title}`,
    empty: 'Add a photo of the finished work. You need one to mark this issue resolved.',
    add: 'Add after photos',
  },
};

interface PhotoGroupProps {
  incident: IncidentDetail;
  user: AuthUser;
  kind: AttachmentKind;
  mayAdd: boolean;
}

/** One kind of photo: its thumbnails, remove buttons and upload control */
const PhotoGroup: React.FC<PhotoGroupProps> = ({ incident, user, kind, mayAdd }) => {
  const upload = useUploadAttachment(incident.id, kind);
  const remove = useDeleteAttachment(incident.id);
  const [prepareError, setPrepareError] = useState<string>();
  const photos = incident.attachments.filter((a) => a.kind === kind);
  const room = MAX_ATTACHMENTS - photos.length;
  const group = GROUPS[kind];
  const headingId = `photos-${kind}-heading`;

  if (photos.length === 0 && !mayAdd) return null;

  const addPhotos = async (files: File[]) => {
    setPrepareError(undefined);
    upload.reset();
    remove.reset();
    for (const file of files.slice(0, room)) {
      let photo: Blob;
      try {
        photo = await preparePhoto(file);
      } catch (error) {
        setPrepareError(error instanceof Error ? error.message : 'Could not process the photo.');
        return;
      }
      // Upload errors surface through upload.error
      if (!(await upload.mutateAsync(photo).catch(() => null))) return;
    }
  };

  const mutationError = upload.error ?? remove.error;

  return (
    <section aria-labelledby={headingId} className="space-y-3">
      <h2 id={headingId} className="font-heading font-semibold text-slate-900">
        {group.heading}
      </h2>
      {prepareError && <Alert>{prepareError}</Alert>}
      {mutationError && <Alert>{getApiErrorMessage(mutationError)}</Alert>}

      {photos.length > 0 ? (
        <ul className="grid grid-cols-3 gap-2">
          {photos.map((attachment, i) => (
            <li key={attachment.id} className="space-y-1">
              <AttachmentImage
                url={attachmentUrl(incident.id, attachment.id)}
                alt={group.alt(i + 1, incident.title)}
              />
              {canRemovePhoto(attachment, incident, user) && (
                <button
                  type="button"
                  className="text-xs text-slate-600 hover:text-red-600 disabled:opacity-50"
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(attachment.id)}
                >
                  Remove<span className="sr-only"> {group.alt(i + 1, incident.title)}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-500">{group.empty}</p>
      )}

      {mayAdd && room > 0 && (
        <label
          className={buttonClass(
            kind === 'resolution' ? 'outline' : 'secondary',
            'sm',
            'cursor-pointer focus-within:ring-2 focus-within:ring-slate-400',
          )}
        >
          {upload.isPending ? 'Uploading…' : `${group.add} (${room} left)`}
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            disabled={upload.isPending}
            onChange={(e) => {
              void addPhotos(Array.from(e.target.files ?? []));
              e.target.value = '';
            }}
          />
        </label>
      )}
    </section>
  );
};

export interface IncidentPhotosProps {
  incident: IncidentDetail;
  user: AuthUser;
}

export const IncidentPhotos: React.FC<IncidentPhotosProps> = ({ incident, user }) => {
  // The "after" group appears once work is under way (or when it already has photos)
  const showResolution =
    incident.status !== 'open' || incident.attachments.some((a) => a.kind === 'resolution');

  return (
    <>
      <PhotoGroup
        incident={incident}
        user={user}
        kind="report"
        mayAdd={canAddPhotos(incident, user)}
      />
      {showResolution && (
        <PhotoGroup
          incident={incident}
          user={user}
          kind="resolution"
          mayAdd={canAddResolutionPhotos(incident, user)}
        />
      )}
    </>
  );
};

/** First photo of the problem beside the first photo of the fix, for resolved issues */
export const BeforeAfter: React.FC<{ incident: IncidentDetail }> = ({ incident }) => {
  const first = (kind: AttachmentKind): IncidentAttachment | undefined =>
    incident.attachments.find((a) => a.kind === kind);
  const before = first('report');
  const after = first('resolution');
  if (incident.status !== 'resolved' || !after) return null;

  return (
    <figure className="space-y-2">
      <div className={before ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-1 gap-3'}>
        {before && (
          <div className="space-y-1">
            <AttachmentImage
              url={attachmentUrl(incident.id, before.id)}
              alt={`Before: ${incident.title}`}
              className="aspect-[4/3]"
            />
            <p className="text-xs font-medium text-slate-500">Before</p>
          </div>
        )}
        <div className="space-y-1">
          <AttachmentImage
            url={attachmentUrl(incident.id, after.id)}
            alt={`After: ${incident.title}`}
            className="aspect-[4/3]"
          />
          <p className="text-xs font-medium text-emerald-700">After the fix</p>
        </div>
      </div>
      <figcaption className="sr-only">Before and after photos of the resolved issue</figcaption>
    </figure>
  );
};
