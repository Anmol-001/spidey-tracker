import React, { useEffect, useState } from 'react';
import { ImagePlus } from 'lucide-react';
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
        className={`flex ${className} items-center justify-center rounded-lg bg-mist text-center text-xs text-ink-faint`}
      >
        Photo unavailable
      </div>
    );
  }
  if (!src) {
    return <div className={`${className} animate-pulse rounded-lg bg-mist`} />;
  }
  return (
    <a href={src} target="_blank" rel="noreferrer" className="block rounded-lg">
      <img
        src={src}
        alt={alt}
        className={`${className} w-full rounded-lg bg-mist object-cover transition-opacity hover:opacity-90`}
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
  /** The group's first photo is already on the page, in the before/after view */
  shownAbove: boolean;
}

/** One kind of photo: its thumbnails, remove buttons and upload control */
const PhotoGroup: React.FC<PhotoGroupProps> = ({ incident, user, kind, mayAdd, shownAbove }) => {
  const upload = useUploadAttachment(incident.id, kind);
  const remove = useDeleteAttachment(incident.id);
  const [prepareError, setPrepareError] = useState<string>();
  const photos = incident.attachments.filter((a) => a.kind === kind);
  const room = MAX_ATTACHMENTS - photos.length;
  const group = GROUPS[kind];
  const headingId = `photos-${kind}-heading`;

  if (photos.length === 0 && !mayAdd) return null;
  // The before/after view already shows a lone photo of a resolved issue
  if (
    shownAbove &&
    photos.length === 1 &&
    !mayAdd &&
    !photos.some((p) => canRemovePhoto(p, incident, user))
  ) {
    return null;
  }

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
      <h2 id={headingId} className="heading-display text-xl">
        {group.heading}
      </h2>
      {prepareError && <Alert>{prepareError}</Alert>}
      {mutationError && <Alert>{getApiErrorMessage(mutationError)}</Alert>}

      {photos.length > 0 ? (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {photos.map((attachment, i) => (
            <li key={attachment.id} className="space-y-1">
              <AttachmentImage
                url={attachmentUrl(incident.id, attachment.id)}
                alt={group.alt(i + 1, incident.title)}
              />
              {canRemovePhoto(attachment, incident, user) && (
                <button
                  type="button"
                  className="text-sm text-ink-muted hover:text-brick disabled:opacity-50"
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
        <p className="text-sm text-ink-muted">{group.empty}</p>
      )}

      {mayAdd && room > 0 && (
        <label
          className={buttonClass(
            kind === 'resolution' ? 'outline' : 'secondary',
            'sm',
            'cursor-pointer focus-within:ring-2 focus-within:ring-brand-600 focus-within:ring-offset-2',
          )}
        >
          {!upload.isPending && <ImagePlus className="h-4 w-4" aria-hidden="true" />}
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
  const beforeAfter = showsBeforeAfter(incident);

  return (
    <>
      <PhotoGroup
        incident={incident}
        user={user}
        kind="report"
        mayAdd={canAddPhotos(incident, user)}
        shownAbove={beforeAfter}
      />
      {showResolution && (
        <PhotoGroup
          incident={incident}
          user={user}
          kind="resolution"
          mayAdd={canAddResolutionPhotos(incident, user)}
          shownAbove={beforeAfter}
        />
      )}
    </>
  );
};

/** Whether a resolved issue has the photo of the fix that the before/after view needs */
const showsBeforeAfter = (incident: IncidentDetail): boolean =>
  incident.status === 'resolved' && incident.attachments.some((a) => a.kind === 'resolution');

/** First photo of the problem beside the first photo of the fix, for resolved issues */
export const BeforeAfter: React.FC<{ incident: IncidentDetail }> = ({ incident }) => {
  const first = (kind: AttachmentKind): IncidentAttachment | undefined =>
    incident.attachments.find((a) => a.kind === kind);
  const before = first('report');
  const after = first('resolution');
  if (!showsBeforeAfter(incident) || !after) return null;

  return (
    <figure>
      <div className={before ? 'grid grid-cols-2 gap-2 sm:gap-3' : 'grid grid-cols-1 gap-3'}>
        {before && (
          <div className="relative">
            <AttachmentImage
              url={attachmentUrl(incident.id, before.id)}
              alt={`Before: ${incident.title}`}
              className="aspect-[4/3]"
            />
            <span className="pointer-events-none absolute left-2 top-2 rounded bg-white px-2 py-0.5 text-[0.8125rem] font-semibold text-ink stretch-semicondensed">
              Before
            </span>
          </div>
        )}
        <div className="relative">
          <AttachmentImage
            url={attachmentUrl(incident.id, after.id)}
            alt={`After: ${incident.title}`}
            className="aspect-[4/3]"
          />
          <span className="pointer-events-none absolute left-2 top-2 rounded bg-brand-600 px-2 py-0.5 text-[0.8125rem] font-semibold text-white stretch-semicondensed">
            After the fix
          </span>
        </div>
      </div>
      <figcaption className="sr-only">Before and after photos of the resolved issue</figcaption>
    </figure>
  );
};
